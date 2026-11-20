package com.campus.link.service;
import com.campus.link.entity.Opportunity;
import com.campus.link.repo.OpportunityRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import java.net.URI;
import java.net.http.*;
import java.time.*;
import java.util.*;
import static com.campus.link.controller.ApiErrors.FieldError;
/** A provider-neutral, explicitly configured feed. No scraping or invented provider API. */
@Service public class ActivityFeedService {
 private final CommunityService community; private final com.campus.link.repo.UserRepository users; private final OpportunityRepository repository; private final ObjectMapper json; private final String url,token;
 private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).followRedirects(HttpClient.Redirect.NEVER).build();
 private volatile Map<String,Object> status=Map.of("state","NOT_RUN");
 public ActivityFeedService(CommunityService community,com.campus.link.repo.UserRepository users,OpportunityRepository repository,ObjectMapper json,@Value("${ACTIVITY_FEED_URL:}") String url,@Value("${ACTIVITY_FEED_TOKEN:}") String token){this.community=community;this.users=users;this.repository=repository;this.json=json;this.url=url;this.token=token;}
 public Map<String,Object> status(){return Map.of("configured",!url.isBlank(),"lastRun",status);}
 @Scheduled(fixedDelayString="${ACTIVITY_FEED_INTERVAL_MS:21600000}",initialDelay=60000) public void scheduled(){if(!url.isBlank())try{sync();}catch(Exception ignored){}}
 public synchronized Map<String,Object> sync(){
  if(url.isBlank())throw new FieldError("feed","외부 공고 데이터 공급 주소가 설정되지 않았습니다.",503);
  try{
   URI uri=URI.create(url);if(!"https".equalsIgnoreCase(uri.getScheme()))throw new IllegalArgumentException("HTTPS required");
   var request=HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(20)).header("Accept","application/json");if(!token.isBlank())request.header("Authorization","Bearer "+token);
   var response=http.send(request.GET().build(),HttpResponse.BodyHandlers.ofInputStream());
   byte[] bytes;try(var input=response.body()){bytes=input.readNBytes(2_000_001);}if(response.statusCode()!=200||bytes.length>2_000_000)throw new IllegalArgumentException("Bad feed response");
   var result=importItems(json.readTree(bytes));status=Map.of("state","OK","time",Instant.now().toString(),"result",result);return result;
  }catch(Exception e){status=Map.of("state","ERROR","time",Instant.now().toString());throw new FieldError("feed","공고 수집에 실패했습니다. 공급 주소·인증·응답 형식을 확인해주세요.",502);}
 }
 public synchronized Map<String,Object> importItems(JsonNode root){
  JsonNode list=root.path("items");if(!list.isArray()||list.size()>500)throw new FieldError("items","items 배열은 최대 500개까지 가져올 수 있어요.");int added=0,updated=0,skipped=0;
  for(var n:list){
   if(!"KR".equals(n.path("country").asText())){skipped++;continue;}
   String key=n.path("sourceId").asText(),title=n.path("title").asText(),type=n.path("type").asText(),summary=n.path("summary").asText(),link=n.path("sourceUrl").asText();
   LocalDate deadline;try{deadline=LocalDate.parse(n.path("deadline").asText());}catch(Exception e){skipped++;continue;}
   if(key.isBlank()||key.length()>200||title.isBlank()||title.length()>100||summary.isBlank()||summary.length()>3000||!List.of("공모전","대외활동","이벤트").contains(type)||!link.matches("https://[^\\s]+")||link.length()>255){skipped++;continue;}
   var found=repository.findAll().stream().filter(o->key.equals(o.getSourceKey())).findFirst();var o=found.orElseGet(Opportunity::new);
   o.setSourceKey(key);o.setTitle(title);o.setType(type);o.setSummary(summary);o.setSourceUrl(link);o.setDeadline(deadline);o.setCountry("KR");o.setField(text(n,"field"));o.setSubfield(text(n,"subfield"));o.setHost(text(n,"host"));o.setTarget(text(n,"target"));o.setRegion(text(n,"region"));o.setRelatedDepartment(text(n,"relatedDepartment"));o.setSkills(text(n,"skills"));o.setCollectedAt(LocalDateTime.now());repository.save(o);if(found.isPresent())updated++;else {added++;community.activityNotices(o,users.findByStatus("ACTIVE"));}
  }
  return Map.of("added",added,"updated",updated,"skipped",skipped);
 }
 private String text(JsonNode n,String key){String value=n.path(key).asText("");return value.substring(0,Math.min(value.length(),100));}
}
