package com.campus.link.service;
import com.campus.link.entity.*;
import com.campus.link.repo.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/** Adapter for the original RELINK /compare engine. Inference runs without DB locks. */
@Service @RequiredArgsConstructor public class MatchingService {
 private final LostItemRepository items;
 private final MatchResultRepository results;
 private final CommunityService community;
 private final AiGateway ai;
 private final PlatformTransactionManager transactions;
 public static class Unavailable extends RuntimeException { public Unavailable(Throwable cause){super("AI matching unavailable",cause);} }
 private boolean complete(LostItem i){return i.getItemDate()!=null&&java.util.stream.Stream.of(i.getTitle(),i.getDescription(),i.getCategory(),i.getLocation(),i.getColor()).allMatch(x->x!=null&&!x.isBlank());}
 private double number(Map<?,?> m,String key){Object value=m.get(key);if(!(value instanceof Number n)||!Double.isFinite(n.doubleValue()))throw new IllegalStateException("Invalid AI response: "+key);return n.doubleValue();}
 public Map<String,Object> match(LostItem current){
  if(!"ACTIVE".equals(current.getStatus())||!complete(current))return Map.of("status","INSUFFICIENT_DATA_OR_INACTIVE","compared",0,"message","필수 항목이 없거나 해결된 게시글입니다.");
  var scored=new ArrayList<MatchResult>();int compared=0;
  try {
   if(!ai.enabled())throw new IllegalStateException("AI disabled");
   for(var other:items.findAll()){
    if(other.getId().equals(current.getId())||!"ACTIVE".equals(other.getStatus())||other.getType().equals(current.getType())||!complete(other)||!Objects.equals(other.getCategory(),current.getCategory()))continue;
    var lost="LOST".equals(current.getType())?current:other;
    var found="FOUND".equals(current.getType())?current:other;
    long days=ChronoUnit.DAYS.between(lost.getItemDate(),found.getItemDate());
    if(days<0||days>30)continue;
    var response=ai.compare(lost,found);compared++;
    double total=number(response,"score");if(total<0||total>100)throw new IllegalStateException("Invalid total score");
    if(total<50)continue;
    if(!(response.get("components") instanceof Map<?,?> c))throw new IllegalStateException("Missing components");
    var m=new MatchResult();m.setLostId(lost.getId());m.setFoundId(found.getId());
    m.setItemScore(25*number(c,"name"));m.setLocationScore(20*number(c,"place"));m.setDateScore(20*number(c,"date"));m.setCategoryScore(15*number(c,"category"));m.setColorScore(10*number(c,"color"));m.setDescriptionScore(10*number(c,"description"));m.setTotalScore(total);
    if(Math.abs(m.getItemScore()+m.getLocationScore()+m.getDateScore()+m.getCategoryScore()+m.getColorScore()+m.getDescriptionScore()-total)>.001)throw new IllegalStateException("Invalid component sum");
    if(response.get("image_score")!=null){double photo=number(response,"image_score");if(photo<0||photo>100)throw new IllegalStateException("Invalid image score");m.setImageScore(photo);}
    m.setScoringEngine("AI");m.setModelVersion(String.valueOf(response.get("model_version")));
    m.setAiMessage("RELINK AI: 물건명 25 · 장소 20 · 날짜 20 · 분류 15 · 색상 10 · 특이사항 10. 사진 점수는 총점과 별도입니다.");scored.add(m);
   }
  }catch(Exception e){throw new Unavailable(e);}
  // Replace prior results only after every inference succeeded. Keep the saved item on AI failure.
  new TransactionTemplate(transactions).executeWithoutResult(tx->{
   var retained=new HashSet<Long>();
   for(var m:scored){
    var previous=results.findByLostIdAndFoundId(m.getLostId(),m.getFoundId());
    previous.ifPresent(p->{m.setId(p.getId());m.setNotified(p.isNotified());m.setCreatedAt(p.getCreatedAt());});
    if(m.getTotalScore()>=70&&!m.isNotified()){
     var l=items.findById(m.getLostId()).orElseThrow();var f=items.findById(m.getFoundId()).orElseThrow();
     for(Long uid:new HashSet<>(List.of(l.getUserId(),f.getUserId())))community.notify(uid,"LOST_MATCH","비슷한 물건이 등록됐어요 · "+m.getTotalScore()+"점","/lost/"+(uid.equals(l.getUserId())?l.getId():f.getId()));
     m.setNotified(true);
    }
    results.saveAndFlush(m);retained.add(m.getId());
   }
   for(var old:results.findByLostIdOrFoundIdOrderByTotalScoreDesc(current.getId(),current.getId()))if(!retained.contains(old.getId()))results.delete(old);
  });
  return Map.of("status","COMPLETE","compared",compared,"message",compared==0?"비교할 반대 유형·같은 대분류·30일 이내 게시글이 아직 없습니다.":"AI 비교 "+compared+"건 완료 · 50점 이상 "+scored.size()+"건");
 }
}
