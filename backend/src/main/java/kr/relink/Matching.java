package kr.relink;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.client.RestClient;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.util.*;
@Service
public class Matching {
 private final JdbcTemplate db; private final RestClient ai; private final ObjectMapper json; private final TransactionTemplate tx;
 Matching(JdbcTemplate db,@Value("${relink.ai-url}") String url,ObjectMapper json,PlatformTransactionManager tm){this.db=db;this.json=json;tx=new TransactionTemplate(tm);var f=new SimpleClientHttpRequestFactory();f.setConnectTimeout(5000);f.setReadTimeout(300000);ai=RestClient.builder().baseUrl(url).requestFactory(f).build();}
 private String table(String kind){return switch(kind){case "lost"->"lost_item";case "found"->"found_item";default->throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Unknown item kind");};}
 public Object codes(String kind){String t=switch(kind){case "categories"->"category_code";case "places"->"place_code";case "colors"->"color_code";default->throw new ResponseStatusException(HttpStatus.BAD_REQUEST);};return db.queryForList("SELECT * FROM "+t);}
 public List<Map<String,Object>> results(String kind,long id){String column=kind.equals("lost")?"lost_id":"found_id";table(kind);return db.queryForList("SELECT * FROM match_result WHERE "+column+"=? ORDER BY score DESC,id",id);}
 /** The item's owner, or null when it does not exist. */
 public Long owner(String kind,long id){var owners=db.queryForList("SELECT owner_id FROM "+table(kind)+" WHERE id=?",Long.class,id);return owners.isEmpty()?null:owners.getFirst();}
 // No transaction or row lock while the model runs: inference can take minutes per item, and two
 // concurrent runs holding row locks deadlock on the match_result foreign keys.
 public Map<String,Object> run(String kind,long id){
  String t=table(kind);boolean isLost=kind.equals("lost");
  var rows=db.queryForList("SELECT * FROM "+t+" WHERE id=?",id);
  if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Item not found");
  var item=rows.getFirst();String column=isLost?"lost_id":"found_id";
  if(!complete(item)||!"ACTIVE".equals(item.get("status"))){db.update("DELETE FROM match_result WHERE "+column+"=?",id);return Map.of("status","INSUFFICIENT_DATA_OR_INACTIVE","results",List.of());}
  var config=db.queryForMap("SELECT * FROM match_config WHERE id=1");int days=((Number)config.get("max_days")).intValue();
  String other=isLost?"found_item":"lost_item";
  String dates=isLost?"c.occurred_on BETWEEN ? AND DATE_ADD(?, INTERVAL ? DAY)":"c.occurred_on BETWEEN DATE_SUB(?, INTERVAL ? DAY) AND ?";
  Object[] args=isLost?new Object[]{item.get("category_code"),item.get("occurred_on"),item.get("occurred_on"),days}:new Object[]{item.get("category_code"),item.get("occurred_on"),days,item.get("occurred_on")};
  var candidates=db.queryForList("SELECT c.* FROM "+other+" c JOIN category_code cc ON cc.code=c.category_code JOIN category_code own ON own.code=? WHERE c.status='ACTIVE' AND cc.group_code=own.group_code AND "+dates,args);
  var scored=new ArrayList<Map<String,Object>>();
  for(var candidate:candidates){if(!complete(candidate))continue;
   var l=isLost?item:candidate;var f=isLost?candidate:item;
   var body=new HashMap<String,Object>();body.put("lost",payload(l));body.put("found",payload(f));body.put("config",config);
   @SuppressWarnings("unchecked") Map<String,Object> result=ai.post().uri("/compare").body(body).retrieve().body(Map.class);
   if(result==null)throw new IllegalStateException("Empty AI response");
   if(!(result.get("score") instanceof Number value))throw new IllegalStateException("Invalid AI score");
   double score=value.doubleValue();if(!Double.isFinite(score)||score<0||score>100)throw new IllegalStateException("Invalid AI score");
   if(score>=((Number)config.get("save_threshold")).doubleValue()){
    var r=new HashMap<>(result);r.put("lost_id",l.get("id"));r.put("found_id",f.get("id"));r.put("lost_owner",l.get("owner_id"));r.put("found_owner",f.get("owner_id"));scored.add(r);
   }
  }
  // Only replace previous results once every inference has succeeded.
  tx.executeWithoutResult(status->{
  var retained=new HashSet<Long>();
  for(var r:scored){String details;try{details=json.writeValueAsString(r.get("components"));}catch(Exception e){throw new IllegalStateException(e);}
   db.update("INSERT INTO match_result(lost_id,found_id,score,image_score,details_json,model_version) VALUES(?,?,?,?,?,?) ON DUPLICATE KEY UPDATE score=VALUES(score),image_score=VALUES(image_score),details_json=VALUES(details_json),model_version=VALUES(model_version)",r.get("lost_id"),r.get("found_id"),r.get("score"),r.get("image_score"),details,r.get("model_version"));
   Long matchId=db.queryForObject("SELECT id FROM match_result WHERE lost_id=? AND found_id=?",Long.class,r.get("lost_id"),r.get("found_id"));retained.add(matchId);
   if(((Number)r.get("score")).doubleValue()>=((Number)config.get("notify_threshold")).doubleValue())for(String owner:List.of("lost_owner","found_owner"))db.update("INSERT IGNORE INTO notification(user_id,match_id) VALUES(?,?)",r.get(owner),matchId);
  }
  for(var old:db.queryForList("SELECT id FROM match_result WHERE "+column+"=?",id)){long oldId=((Number)old.get("id")).longValue();if(!retained.contains(oldId))db.update("DELETE FROM match_result WHERE id=?",oldId);}
  });
  return Map.of("status","COMPLETE","results",results(kind,id));
 }
 private boolean complete(Map<String,Object> i){for(String k:List.of("name","description","category_code","place_code","color_code"))if(i.get(k)==null||i.get(k).toString().isBlank())return false;return true;}
 private Map<String,Object> payload(Map<String,Object> i){var p=new HashMap<String,Object>();for(String k:List.of("name","description","category_code","color_code","image_base64"))p.put(k,i.get(k));p.put("occurred_on",i.get("occurred_on").toString());p.put("place",db.queryForMap("SELECT building,floor_no FROM place_code WHERE code=?",i.get("place_code")));return p;}
}
