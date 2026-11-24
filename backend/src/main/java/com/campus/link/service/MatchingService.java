package com.campus.link.service;
import com.campus.link.entity.*;
import com.campus.link.repo.*;
import jakarta.annotation.PreDestroy;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.*;

/**
 * Automatic matching (report 3.1).
 * 1) Hard filter: both ACTIVE, opposite type, same top category, found within the date window.
 * 2) Item scores: place/date/category/color from code-table rules; name/description from AI text
 *    embeddings when the AI server answers, otherwise from the rule engine (word overlap).
 * Results at or above the save threshold are stored; at or above the notify threshold both sides are notified.
 */
@Service public class MatchingService {
 private static final Logger log=LoggerFactory.getLogger(MatchingService.class);
 private final LostItemRepository items;
 private final MatchResultRepository results;
 private final CommunityService community;
 private final AiGateway ai;
 private final PlatformTransactionManager transactions;
 private final MatchConfigService configs;
 private final CodeService codes;
 /** One background worker: model inference is serialized anyway, and order stays predictable. */
 private final ExecutorService worker=Executors.newSingleThreadExecutor(r->{var t=new Thread(r,"relink-matching");t.setDaemon(true);return t;});
 private final Set<Long> queued=ConcurrentHashMap.newKeySet();

 @Autowired public MatchingService(LostItemRepository items,MatchResultRepository results,CommunityService community,AiGateway ai,PlatformTransactionManager transactions,MatchConfigService configs,CodeService codes){
  this.items=items;this.results=results;this.community=community;this.ai=ai;this.transactions=transactions;this.configs=configs;this.codes=codes;
 }
 @PreDestroy void stop(){worker.shutdownNow();}

 private boolean complete(LostItem i){return (i.getItemDate()!=null||("LOST".equals(i.getType())&&i.isDateUncertain()))&&(i.getLocation()!=null&&!i.getLocation().isBlank()||i.isLocationUncertain())&&java.util.stream.Stream.of(i.getTitle(),i.getDescription(),i.getCategory(),i.getColor()).allMatch(x->x!=null&&!x.isBlank());}
 private static double number(Map<?,?> m,String key){Object value=m.get(key);if(!(value instanceof Number n)||!Double.isFinite(n.doubleValue())||n.doubleValue()<0||n.doubleValue()>1.0000001)throw new IllegalStateException("Invalid AI response: "+key);return Math.min(1,n.doubleValue());}
 /** The AI server checks the date window itself, so send the lost post with its effective date for this pair. */
 public static LostItem forAi(LostItem lost,LostItem found,long days){
  var c=new LostItem();c.setId(lost.getId());c.setType(lost.getType());c.setTitle(lost.getTitle());c.setDescription(lost.getDescription());c.setCategory(lost.getCategory());c.setSubcategory(lost.getSubcategory());
  c.setColor(lost.getColor());c.setLocation(lost.getLocation());c.setBuilding(lost.getBuilding());c.setImageUrl(lost.getImageUrl());c.setItemDate(found.getItemDate().minusDays(days));return c;
 }
 record Candidate(LostItem lost,LostItem found,long days,MatchScorer.Components rule){}

 /** Queue a background run; the caller returns immediately. Duplicate requests for the same post collapse. */
 public void matchLater(Long id){
  if(!queued.add(id))return;
  items.setMatching(id,"PENDING","비슷한 물건을 찾고 있어요…",null);
  worker.submit(()->{
   try{items.findById(id).ifPresent(this::match);}
   catch(Exception e){log.warn("Matching failed for {}",id,e);items.setMatching(id,"FAILED","매칭 계산 중 오류가 발생했어요. 잠시 후 다시 시도해주세요.",null);}
   finally{queued.remove(id);items.findById(id).ifPresent(i->community.event(i.getUserId()));}
  });
 }

 public synchronized Map<String,Object> match(LostItem current){
  if(!"ACTIVE".equals(current.getStatus())||!complete(current)){
   items.setMatching(current.getId(),"COMPLETE","필수 항목이 없거나 진행 중이 아닌 게시글이라 매칭하지 않았어요.",null);
   return Map.of("status","INSUFFICIENT_DATA_OR_INACTIVE","compared",0,"message","필수 항목이 없거나 해결된 게시글입니다.");
  }
  var config=configs.get();var weights=config.weights();var groups=codes.colorGroups();
  var candidates=new ArrayList<Candidate>();
  for(var other:items.findByStatus("ACTIVE")){
   if(other.getId().equals(current.getId())||other.getType().equals(current.getType())||!complete(other))continue;
   var lost="LOST".equals(current.getType())?current:other;var found="FOUND".equals(current.getType())?current:other;
   var rule=MatchScorer.score(lost,found,config.getMaxDays(),groups);if(rule.isEmpty())continue;
   candidates.add(new Candidate(lost,found,MatchScorer.days(lost,found,config.getMaxDays()).getAsLong(),rule.get()));
  }
  // Try AI for every candidate; if any call fails, score the whole run with rules so results stay comparable.
  String engine="RULE",note=ai.enabled()?null:"AI가 꺼져 있어 규칙 기반 점수로 계산했어요.";
  var aiText=new HashMap<Candidate,double[]>();var photo=new HashMap<Candidate,Double>();String modelVersion="rule-table-5-7";
  if(ai.enabled()&&!candidates.isEmpty()){
   try{
    for(var c:candidates){
     var r=ai.compare(forAi(c.lost,c.found,c.days),c.found,config.toAi());
     if(!(r.get("components") instanceof Map<?,?> comp))throw new IllegalStateException("Missing components");
     aiText.put(c,new double[]{config.calibrate(number(comp,"name")),config.calibrate(number(comp,"description"))});
     if(r.get("image_score") instanceof Number n&&Double.isFinite(n.doubleValue()))photo.put(c,Math.max(0,Math.min(100,n.doubleValue())));
     modelVersion=String.valueOf(r.get("model_version"));
    }
    engine="AI";
   }catch(Exception e){log.warn("AI matching unavailable, using rule engine: {}",e.toString());aiText.clear();photo.clear();modelVersion="rule-table-5-7";note="AI 서버에 연결하지 못해 규칙 기반 점수로 계산했어요. 나중에 AI로 다시 계산돼요.";}
  }else if(ai.enabled())engine="AI";
  var scored=new ArrayList<MatchResult>();
  for(var c:candidates){
   var comp=aiText.containsKey(c)?c.rule.withText(aiText.get(c)[0],aiText.get(c)[1]):c.rule;
   // Embeddings may under-score short equivalent Korean notes due to inflection or a product qualifier.
   // Only override when both short notes have the same explicit object/color and no extra features.
   if(DescriptionEvidence.sameEssentialDetails(c.lost.getDescription(),c.found.getDescription()))
    comp=comp.withText(comp.name(),1);
   double detailBonus=MatchScorer.locationDetailBonus(c.lost,c.found);
   double total=comp.total(weights)+detailBonus;double rank=MatchPolicy.rank(comp,weights,c.lost,photo.get(c),detailBonus);if(rank<config.getSaveThreshold())continue;
   var v=comp.values();var m=new MatchResult();m.setLostId(c.lost.getId());m.setFoundId(c.found.getId());
   m.setItemScore(v[0]*weights[0]);m.setLocationScore(v[1]*weights[1]);m.setDateScore(v[2]*weights[2]);m.setCategoryScore(v[3]*weights[3]);m.setColorScore(v[4]*weights[4]);m.setDescriptionScore(v[5]*weights[5]);
   m.setTotalScore(total);m.setLocationDetailScore(detailBonus);m.setRankingScore(rank);m.setNotificationEligible(MatchPolicy.notify(comp,c.lost,photo.get(c),rank,config.getNotifyThreshold()));m.setDateUncertain(c.lost.isDateUncertain());m.setLocationUncertain(c.lost.isLocationUncertain());m.setImageScore(photo.get(c));m.setScoringEngine(engine);m.setModelVersion(modelVersion);m.setWeights(config.weightsText());
   m.setAiMessage(MatchExplainer.explain(m,c.lost,c.found).summary());scored.add(m);
  }
  final String usedEngine=engine;
  new TransactionTemplate(transactions).executeWithoutResult(tx->{
   var retained=new HashSet<Long>();
   for(var m:scored){
    var previous=results.findByLostIdAndFoundId(m.getLostId(),m.getFoundId());
    previous.ifPresent(p->{m.setId(p.getId());m.setNotified(p.isNotified());m.setCreatedAt(p.getCreatedAt());m.setFeedback(p.getFeedback());m.setFeedbackAt(p.getFeedbackAt());});
    if(m.isNotificationEligible()&&!m.isNotified()&&!"WRONG".equals(m.getFeedback())){
     var l=items.findById(m.getLostId()).orElseThrow();var f=items.findById(m.getFoundId()).orElseThrow();
     var why=MatchExplainer.explain(m,l,f);
     for(Long uid:new HashSet<>(List.of(l.getUserId(),f.getUserId())))community.notify(uid,"LOST_MATCH",MatchExplainer.title(m,why),MatchExplainer.notice(why),"/lost/"+(uid.equals(l.getUserId())?l.getId():f.getId()));
     m.setNotified(true);
    }
    results.saveAndFlush(m);retained.add(m.getId());
   }
   // Drop stale pairs for this post, but keep any the owner already judged (feedback is evaluation data).
   for(var old:results.findByLostIdOrFoundIdOrderByTotalScoreDesc(current.getId(),current.getId()))if(!retained.contains(old.getId())&&old.getFeedback()==null)results.delete(old);
  });
  String message=(candidates.isEmpty()?"비교할 반대 유형·같은 대분류·기간 내 게시글이 아직 없어요.":("RULE".equals(usedEngine)?"규칙":"AI")+" 비교 "+candidates.size()+"건 완료 · "+config.getSaveThreshold()+"점 이상 "+scored.size()+"건")+(note==null?"":" · "+note);
  items.setMatching(current.getId(),"COMPLETE",message,usedEngine);
  return Map.of("status","COMPLETE","compared",candidates.size(),"engine",usedEngine,"message",message);
 }

 /** Re-run posts that were scored by the rule fallback (or got stuck) once the AI server is back. */
 @Scheduled(fixedDelay=600000,initialDelay=180000) public void rematchFallbacks(){
  if(!ai.enabled())return;
  try{ai.health();}catch(Exception e){return;}
  var stale=LocalDateTime.now().minusMinutes(10);
  for(var i:items.findByStatus("ACTIVE"))
   if("RULE".equals(i.getMatchingEngine())||"FAILED".equals(i.getMatchingStatus())||("PENDING".equals(i.getMatchingStatus())&&(i.getMatchedAt()==null||i.getMatchedAt().isBefore(stale))))matchLater(i.getId());
 }
 /** Nightly refresh so every active post is compared with the latest posts and weights (report 12주차 Scheduler). */
 @Scheduled(fixedDelay=600000,initialDelay=10000) public void upgradeLegacyScores(){
  var ids=new HashSet<Long>();
  for(var r:results.findAll())if(r.getRankingScore()==null){ids.add(r.getLostId());ids.add(r.getFoundId());}
  for(Long id:ids)items.findById(id).filter(i->"ACTIVE".equals(i.getStatus())).ifPresent(i->matchLater(id));
 }
 @Scheduled(cron="0 0 4 * * *",zone="Asia/Seoul") public void nightly(){for(var i:items.findByStatus("ACTIVE"))matchLater(i.getId());}
}

