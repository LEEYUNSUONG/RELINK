package com.campus.link.service;
import com.campus.link.entity.MatchConfig;
import com.campus.link.repo.MatchConfigRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import java.util.Arrays;

/** Active row of the team's versioned match_config table. Saving inserts a new version and keeps the old ones. */
@Service public class MatchConfigService {
 private final MatchConfigRepository repo; private final double aiTextFloor;
 public MatchConfigService(MatchConfigRepository repo,@Value("${app.match.ai-text-floor:0.3}") double aiTextFloor){this.repo=repo;this.aiTextFloor=aiTextFloor;}
 @Transactional public MatchConfig get(){
  var c=repo.findFirstByActiveTrueOrderByVersionDesc().orElseGet(()->repo.save(new MatchConfig()));
  c.setAiTextFloor(aiTextFloor);return c;
 }
 @Transactional public MatchConfig update(MatchConfig in){
  if(Arrays.stream(in.weights()).anyMatch(w->w<0||w>100)||Arrays.stream(in.weights()).sum()!=100)throw new IllegalArgumentException("가중치는 0 이상이고 합계가 100이어야 합니다.");
  if(in.getMaxDays()<1||in.getMaxDays()>365)throw new IllegalArgumentException("최대 일수는 1~365일입니다.");
  if(in.getSaveThreshold()<0||in.getNotifyThreshold()>100||in.getSaveThreshold()>in.getNotifyThreshold())throw new IllegalArgumentException("저장 기준은 알림 기준 이하이고 0~100 사이여야 합니다.");
  for(var old:repo.findAll())if(old.isActive()){old.setActive(false);repo.save(old);}
  var next=new MatchConfig();
  next.setVersion(repo.findFirstByOrderByVersionDesc().map(c->c.getVersion()+1).orElse(1));
  next.setNameWeight(in.getNameWeight());next.setPlaceWeight(in.getPlaceWeight());next.setDateWeight(in.getDateWeight());next.setCategoryWeight(in.getCategoryWeight());
  next.setColorWeight(in.getColorWeight());next.setDescriptionWeight(in.getDescriptionWeight());next.setMaxDays(in.getMaxDays());
  next.setSaveThreshold(in.getSaveThreshold());next.setNotifyThreshold(in.getNotifyThreshold());next.setActive(true);next.setCreatedAt(LocalDateTime.now());
  var saved=repo.save(next);saved.setAiTextFloor(aiTextFloor);return saved;
 }
}
