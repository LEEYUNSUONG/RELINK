package com.campus.link.controller;
import com.campus.link.entity.*; import com.campus.link.repo.*; import com.campus.link.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import jakarta.validation.Valid; import jakarta.validation.constraints.*;
import java.time.*; import java.util.*;
import static com.campus.link.controller.ApiErrors.FieldError;

/** Code tables, duplicate-post warning, match feedback, photo autofill and admin matching tools. */
@RestController @RequestMapping("/api") @RequiredArgsConstructor public class MatchingController {
 private final CodeService codes; private final LostItemRepository items; private final MatchResultRepository results;
 private final MatchConfigService configs; private final CommunityService community; private final ClaimService claims; private final AiGateway ai;

 @GetMapping("/codes") public Map<String,Object> codes(){return codes.all();}

 // ---- 3.3 duplicate-post warning (never blocks registration) ----
 public record Draft(@NotBlank @Pattern(regexp="LOST|FOUND") String type,@NotBlank @Size(max=100) String title,@NotBlank @Size(max=100) String category,
  @Size(max=100) String building,LocalDate itemDate,@Size(max=3000) String description){}
 @PostMapping("/lost/similar") public Map<String,Object> similar(@Valid @RequestBody Draft b,Authentication a){
  Long me=community.user(a).getId();
  var pool=items.findByStatus("ACTIVE").stream().filter(i->i.getType().equals(b.type)&&Objects.equals(i.getCategory(),b.category)
   &&(me.equals(i.getUserId())||(b.building!=null&&b.building.equals(i.getBuilding())))).limit(100).toList();
  if(pool.isEmpty())return Map.of("items",List.of(),"engine","NONE");
  String draftText=b.title+". "+Objects.toString(b.description,"");
  Map<Long,Double> aiText=new HashMap<>();String engine="RULE";
  if(ai.enabled())try{
   var body=ai.rank(draftText,pool.stream().map(i->Map.<String,Object>of("id",i.getId(),"text",i.getTitle()+". "+i.getDescription())).toList());
   if(body.get("items") instanceof List<?> list)for(Object o:list)if(o instanceof Map<?,?> m&&m.get("id") instanceof Number id&&m.get("score") instanceof Number s)
    aiText.put(id.longValue(),Math.max(0,Math.min(1,(s.doubleValue()-.5)/.45))); // cos 0.5 → 0, 0.95 → 1
   engine="AI";
  }catch(Exception ignored){aiText.clear();}
  var out=new ArrayList<Map<String,Object>>();
  for(var i:pool){
   double text=aiText.getOrDefault(i.getId(),.6*MatchScorer.name(b.title,i.getTitle())+.4*MatchScorer.overlap(b.description,i.getDescription()));
   double place=b.building!=null&&b.building.equals(i.getBuilding())?1:0;
   long gap=b.itemDate==null||i.getItemDate()==null?99:Math.abs(Duration.between(b.itemDate.atStartOfDay(),i.getItemDate().atStartOfDay()).toDays());
   double date=gap<=3?1:gap<=7?.5:0;
   double sim=.6*text+.2*place+.2*date;
   if(sim<.6)continue;
   var row=new LinkedHashMap<String,Object>();row.put("item",claims.view(i,me));row.put("similarity",Math.round(sim*100));row.put("mine",me.equals(i.getUserId()));out.add(row);
  }
  out.sort((x,y)->Long.compare((long)y.get("similarity"),(long)x.get("similarity")));
  return Map.of("items",out.stream().limit(5).toList(),"engine",engine);
 }

 // ---- "내 물건 맞아요 / 아니에요" feedback (lost post owner only) ----
 public record Feedback(@Pattern(regexp="CORRECT|WRONG") String value){}
 @PostMapping("/matches/{id}/feedback") public MatchResult feedback(@PathVariable Long id,@Valid @RequestBody Feedback b,Authentication a){
  Long me=community.user(a).getId();
  var m=results.findById(id).orElseThrow(()->new FieldError("id","매칭 결과를 찾을 수 없습니다.",404));
  var lost=items.findById(m.getLostId()).orElseThrow();
  if(!me.equals(lost.getUserId()))throw new FieldError("id","분실물 작성자만 평가할 수 있어요.",403);
  m.setFeedback(b.value);m.setFeedbackAt(b.value==null?null:LocalDateTime.now());return results.save(m);
 }

 // ---- admin: weights, accuracy, AI vs rule evaluation ----
 @GetMapping("/admin/match-config") public MatchConfig config(Authentication a){community.admin(a);return configs.get();}
 @PutMapping("/admin/match-config") public MatchConfig updateConfig(@RequestBody MatchConfig b,Authentication a){community.admin(a);try{return configs.update(b);}catch(IllegalArgumentException e){throw new FieldError("weights",e.getMessage());}}

 /** Accuracy from users' feedback: of the matches people judged, how many were really theirs. */
 @GetMapping("/admin/match-stats") public Map<String,Object> stats(Authentication a){
  community.admin(a);var cfg=configs.get();var all=results.findAll();
  var out=new LinkedHashMap<String,Object>();
  out.put("total",all.size());out.put("notified",all.stream().filter(MatchResult::isNotified).count());
  for(String engine:List.of("AI","RULE"))out.put(engine.toLowerCase(Locale.ROOT),summary(all.stream().filter(m->engine.equals(m.getScoringEngine())).toList(),cfg.getNotifyThreshold()));
  out.put("all",summary(all,cfg.getNotifyThreshold()));
  var bands=new ArrayList<Map<String,Object>>();
  for(int lo=50;lo<100;lo+=10){int l=lo;var in=all.stream().filter(m->m.getTotalScore()>=l&&m.getTotalScore()<(l==90?100.01:l+10)).toList();
   bands.add(Map.of("band",l+"~"+(l+10),"count",in.size(),"correct",in.stream().filter(m->"CORRECT".equals(m.getFeedback())).count(),"wrong",in.stream().filter(m->"WRONG".equals(m.getFeedback())).count()));}
  out.put("bands",bands);out.put("notifyThreshold",cfg.getNotifyThreshold());
  return out;
 }
 static Map<String,Object> summary(List<MatchResult> rows,int notify){
  long correct=rows.stream().filter(m->"CORRECT".equals(m.getFeedback())).count(),wrong=rows.stream().filter(m->"WRONG".equals(m.getFeedback())).count();
  var high=rows.stream().filter(m->m.getTotalScore()>=notify).toList();
  long hc=high.stream().filter(m->"CORRECT".equals(m.getFeedback())).count(),hw=high.stream().filter(m->"WRONG".equals(m.getFeedback())).count();
  var m=new LinkedHashMap<String,Object>();m.put("count",rows.size());m.put("correct",correct);m.put("wrong",wrong);
  m.put("precision",correct+wrong==0?null:Math.round(1000.0*correct/(correct+wrong))/10.0);
  m.put("notifyPrecision",hc+hw==0?null:Math.round(1000.0*hc/(hc+hw))/10.0);return m;
 }

 /** Scores labelled pairs with both engines without saving anything (tests/eval_matching.py). */
 public record EvalItem(String title,String category,String subcategory,String building,String location,String color,LocalDate itemDate,LocalDate itemDateFrom,String description,String altBuildings,String imageUrl,Boolean dateUncertain,Boolean locationUncertain,Double latitude,Double longitude,String locationDetail){
  LostItem toItem(String type,long id){var i=new LostItem();i.setImageUrl(imageUrl);i.setDateUncertain(Boolean.TRUE.equals(dateUncertain));i.setLocationUncertain(Boolean.TRUE.equals(locationUncertain));i.setAltBuildings(altBuildings);i.setId(id);i.setType(type);i.setTitle(title);i.setCategory(category);i.setSubcategory(subcategory);i.setBuilding(building);i.setLocation(location);i.setLatitude(latitude);i.setLongitude(longitude);i.setLocationDetail(locationDetail);i.setColor(color);i.setItemDate(itemDate);i.setItemDateFrom(itemDateFrom);i.setDescription(description);return i;}
 }
 public record EvalPair(String id,boolean same,@NotNull EvalItem lost,@NotNull EvalItem found){}
 public record EvalInput(@NotNull @Size(max=200) List<@Valid EvalPair> pairs){}
 @PostMapping("/admin/match-evaluate") public Map<String,Object> evaluate(@Valid @RequestBody EvalInput b,Authentication a){
  community.admin(a);var cfg=configs.get();var w=cfg.weights();var groups=codes.colorGroups();boolean aiOk=ai.enabled();
  var rows=new ArrayList<Map<String,Object>>();
  for(var p:b.pairs){
   var lost=p.lost.toItem("LOST",-1);var found=p.found.toItem("FOUND",-2);
   var rule=MatchScorer.score(lost,found,cfg.getMaxDays(),groups);
   var row=new LinkedHashMap<String,Object>();row.put("id",p.id);row.put("same",p.same);row.put("filtered",rule.isEmpty());
   double bonus=MatchScorer.locationDetailBonus(lost,found);
   row.put("rule",rule.map(c->c.total(w)+bonus).orElse(0.0));
   var legacy=p.lost.toItem("LOST",-1);legacy.setDateUncertain(false);legacy.setLocationUncertain(false);
   // The previous registration/matching pipeline required both date and location.
   var old=legacy.getItemDate()!=null&&legacy.getLocation()!=null&&!legacy.getLocation().isBlank()?MatchScorer.score(legacy,found,cfg.getMaxDays(),groups):Optional.<MatchScorer.Components>empty();
   row.put("legacyRule",old.map(c->c.total(w)).orElse(0.0));
   row.put("ruleRank",rule.map(c->MatchPolicy.rank(c,w,lost,null,bonus)).orElse(0.0));
   row.put("ruleAlert",rule.map(c->MatchPolicy.notify(c,lost,null,MatchPolicy.rank(c,w,lost,null,bonus),cfg.getNotifyThreshold())).orElse(false));
   // Raw parts let the evaluation script sweep the AI calibration floor without re-running the model.
   rule.ifPresent(c->{row.put("ruleBase",c.withText(0,0).total(w));row.put("ruleName",c.name());row.put("ruleDescription",c.description());});
   if(rule.isPresent()&&aiOk)try{
    var r=ai.compare(MatchingService.forAi(lost,found,MatchScorer.days(lost,found,cfg.getMaxDays()).getAsLong()),found,cfg.toAi());
    var comp=(Map<?,?>)r.get("components");double n=((Number)comp.get("name")).doubleValue(),d=((Number)comp.get("description")).doubleValue();
    row.put("aiNameCosine",n);row.put("aiDescriptionCosine",d);
    var components=rule.get().withText(cfg.calibrate(n),cfg.calibrate(d));
    Double image=r.get("image_score") instanceof Number imageValue?imageValue.doubleValue():null;
    if(image!=null&&!Double.isFinite(image))image=null;
    double rank=MatchPolicy.rank(components,w,lost,image,bonus);
    row.put("ai",components.total(w)+bonus);row.put("aiRank",rank);row.put("aiAlert",MatchPolicy.notify(components,lost,image,rank,cfg.getNotifyThreshold()));
    row.put("legacyAI",old.isEmpty()?0.0:old.get().withText(cfg.calibrate(n),cfg.calibrate(d)).total(w));
    if(image!=null)row.put("imageScore",image);
   }catch(Exception e){aiOk=false;}
   if(rule.isEmpty()){row.put("ai",0.0);row.put("aiRank",0.0);row.put("legacyAI",0.0);row.put("aiAlert",false);}
   rows.add(row);
  }
  return Map.of("aiAvailable",aiOk,"aiTextFloor",cfg.floor(),"weights",cfg.weightsText(),"notifyThreshold",cfg.getNotifyThreshold(),"saveThreshold",cfg.getSaveThreshold(),"rows",rows);
 }
}

