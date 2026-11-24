package com.campus.link.service;
import com.campus.link.entity.*;
import java.util.*;

/**
 * Turns a match's six item scores into readable reasons.
 * Rule-based on purpose: every sentence comes from the stored scores and the two posts' public
 * fields, so it can never claim something the scores do not show. Private features
 * (LostItem.hiddenFeatures) are never used here.
 */
public final class MatchExplainer {
 private MatchExplainer(){}
 public static final int[] DEFAULT_WEIGHTS={25,20,20,15,10,10};
 /** Grade bands: 70 is the default notification threshold, 50 the listing threshold. */
 public static double ranking(MatchResult m){return m.getRankingScore()==null?m.getTotalScore():m.getRankingScore();}
 public static String grade(double total){return total>=80?"HIGH":total>=70?"MEDIUM":"LOW";}
 public static String gradeLabel(double total){return switch(grade(total)){case "HIGH"->"가능성 높음";case "MEDIUM"->"가능성 보통";default->"참고용";};}

 public record Reason(String key,String label,double score,int max,String level,String text,String brief){}
 public record Explanation(String grade,String gradeLabel,String engine,List<Reason> reasons,String summary,String headline){}

 static int[] weights(MatchResult m){
  if(m.getWeights()==null)return DEFAULT_WEIGHTS;
  try{var w=Arrays.stream(m.getWeights().split(",")).mapToInt(s->Integer.parseInt(s.trim())).toArray();return w.length==6?w:DEFAULT_WEIGHTS;}catch(NumberFormatException e){return DEFAULT_WEIGHTS;}
 }
 static double ratio(double score,int max){return max<=0?0:score/max;}
 static String q(String s){return s==null||s.isBlank()?"-":"“"+s.trim()+"”";}
 /** Text similarity bands. AI values are already calibrated (raw cosine floor mapped to 0, see MatchConfig.aiTextFloor). */
 static String textLevel(double r,boolean aiText){return aiText?(r>=.7?"STRONG":r>=.5?"GOOD":r>=.35?"WEAK":"NONE"):(r>=.99?"STRONG":r>=.5?"GOOD":r>=.25?"WEAK":"NONE");}
 static String textWord(String level){return switch(level){case "STRONG"->"매우 높음";case "GOOD"->"높음";case "WEAK"->"보통";default->"낮음";};}
 static String brief(String label,String level){return label+switch(level){case "STRONG"->" 매우 유사";case "GOOD"->" 유사";case "WEAK"->" 조금 유사";default->" 차이";};}

 public static Explanation explain(MatchResult m,LostItem lost,LostItem found){
  var w=weights(m);boolean aiText="AI".equals(m.getScoringEngine());
  String measure=aiText?"의미 유사도":"단어 일치도";
  var reasons=new ArrayList<Reason>();
  double name=ratio(m.getItemScore(),w[0]),place=ratio(m.getLocationScore(),w[1]),cat=ratio(m.getCategoryScore(),w[3]),color=ratio(m.getColorScore(),w[4]),desc=ratio(m.getDescriptionScore(),w[5]);

  String nl=textLevel(name,aiText);
  reasons.add(new Reason("name","물건명",m.getItemScore(),w[0],nl,"물건명 "+q(lost.getTitle())+" ↔ "+q(found.getTitle())+": "+measure+" "+Math.round(name*100)+"/100 · "+textWord(nl)+".",brief("물건명",nl)));

  String pl,pt,pb;
  Double distance=MatchScorer.distanceMeters(lost,found);
  boolean alt=MatchScorer.altBuildings(lost).stream().anyMatch(b->b.equals(found.getBuilding()));
  if(lost.isLocationUncertain()){pl="UNKNOWN";pt="분실 장소를 몰라 추천 점수에서 제외했어요.";pb="장소 미확인";}
  else if(distance!=null){
   int points=MatchScorer.distancePoints(distance);
   pl=points==20?"STRONG":points>0?"GOOD":"NONE";
   pt="두 좌표 간 직선거리 약 "+Math.round(distance)+"m · 거리 점수 "+points+"/20점이에요.";
   pb="거리 약 "+Math.round(distance)+"m";
  }
  else if(place>=.99){pl="STRONG";pt="같은 장소예요 ("+lost.getLocation()+" ↔ "+found.getLocation()+").";pb="같은 장소";}
  else if(place>0&&alt&&!Objects.equals(lost.getBuilding(),found.getBuilding())){pl="GOOD";pt="분실 후보 장소로 적은 "+found.getBuilding()+"에서 습득됐어요.";pb="후보 장소 일치";}
  else if(place>0){pl="GOOD";pt="같은 건물"+(found.getBuilding()==null||found.getBuilding().isBlank()?"":"("+found.getBuilding()+")")+"이지만 층이나 위치가 달라요 ("+lost.getLocation()+" ↔ "+found.getLocation()+").";pb="같은 건물";}
  else{pl="NONE";pt="장소가 달라요 ("+lost.getLocation()+" ↔ "+found.getLocation()+").";pb="다른 장소";}
  reasons.add(new Reason("place","장소",m.getLocationScore(),w[1],pl,pt,pb));

  var d=MatchScorer.days(lost,found,Integer.MAX_VALUE);long days=d.isPresent()?d.getAsLong():-1;
  boolean range=lost.getItemDateFrom()!=null&&lost.getItemDate()!=null&&lost.getItemDateFrom().isBefore(lost.getItemDate());
  String dl=days<0?"NONE":days<=2?"STRONG":days<=7?"GOOD":days<=14?"WEAK":"NONE";
  String when=days<0?"날짜를 비교할 수 없어요":range&&days==0?"분실 추정 기간("+lost.getItemDateFrom()+" ~ "+lost.getItemDate()+") 안에 습득됐어요":days==0?"분실한 날(또는 하루 차이로) 습득됐어요":days==1?"분실 다음 날 습득됐어요":"분실 "+days+"일 후 습득됐어요";
  String dates=range&&days==0?"":" ("+lost.getItemDate()+" → "+found.getItemDate()+")";
  if(lost.isDateUncertain()){dl="UNKNOWN";when="분실 날짜를 몰라 추천 점수에서 제외했어요";dates="";}
  reasons.add(new Reason("date","날짜",m.getDateScore(),w[2],dl,when+dates+".",lost.isDateUncertain()?"날짜 미확인":days<=0?(range?"추정 기간 내 습득":"같은 날 습득"):days==1?"다음 날 습득":days+"일 후 습득"));

  String cl=cat>=.99?"STRONG":"GOOD";
  reasons.add(new Reason("category","분류",m.getCategoryScore(),w[3],cl,cat>=.99?"상세 분류까지 같아요 ("+found.getCategory()+" · "+found.getSubcategory()+").":"대분류("+found.getCategory()+")만 같고 상세 분류가 달라요 ("+lost.getSubcategory()+" ↔ "+found.getSubcategory()+").",cat>=.99?"분류 일치":"대분류만 일치"));

  String col=color>=.99?"STRONG":color>0?"GOOD":"NONE";
  String ct=color>=.99?"같은 색이에요 ("+found.getColor()+").":color>0?"비슷한 색 계열이에요 ("+lost.getColor()+" ↔ "+found.getColor()+").":"색상이 달라요 ("+lost.getColor()+" ↔ "+found.getColor()+"). 조명이나 보는 사람에 따라 다르게 적을 수 있어요.";
  reasons.add(new Reason("color","색상",m.getColorScore(),w[4],col,ct,color>=.99?"같은 색":color>0?"비슷한 색":"다른 색"));

  String del=textLevel(desc,aiText);
  String descriptionMeasure=DescriptionEvidence.sameEssentialDetails(lost.getDescription(),found.getDescription())?"물건 부위·색상 일치도":aiText?"의미 유사도":"단어 일치도";
  reasons.add(new Reason("description","특이사항",m.getDescriptionScore(),w[5],del,"특이사항 설명의 "+descriptionMeasure+" "+Math.round(desc*100)+"/100 · "+textWord(del)+".",brief("특이사항",del)));

  boolean detailed=lost.getLocationDetail()!=null&&!lost.getLocationDetail().isBlank()&&found.getLocationDetail()!=null&&!found.getLocationDetail().isBlank();
  boolean sameDetail=m.getLocationDetailScore()>0;
  reasons.add(new Reason("locationDetail","장소 세부사항",m.getLocationDetailScore(),5,!detailed?"UNKNOWN":sameDetail?"STRONG":"NONE",
    !detailed?"양쪽 모두 장소 세부사항을 입력한 경우에만 비교해요.":sameDetail?"양쪽에 적힌 장소 세부사항이 일치해 5점을 추가했어요.":"장소 세부사항이 서로 달라 추가 점수는 없어요.",
    sameDetail?"장소 세부사항 일치":!detailed?"세부사항 미입력":"세부사항 차이"));

  // Summary: up to three strongest reasons, plus the weakest ones as a caution.
  var strong=reasons.stream().filter(r->r.level.equals("STRONG")).sorted(Comparator.comparingDouble((Reason r)->-r.max)).limit(3).map(Reason::brief).toList();
  var weak=reasons.stream().filter(r->r.level.equals("NONE")).sorted(Comparator.comparingDouble((Reason r)->-r.max)).map(Reason::label).toList();
  var s=new StringBuilder();
  s.append(strong.isEmpty()?"뚜렷하게 일치하는 항목은 없지만 여러 항목이 조금씩 비슷해서":String.join(" · ",strong)+":");
  s.append(lost.isDateUncertain()&&lost.isLocationUncertain()?" 날짜와 장소가 모두 미확인이라 참고 후보로만 제공해요.":switch(grade(ranking(m))){case "HIGH"->" 같은 물건일 가능성이 높아요.";case "MEDIUM"->" 같은 물건일 수 있어요.";default->" 참고로 확인해 보세요.";});
  if(!weak.isEmpty())s.append(" 다만 ").append(String.join("·",weak)).append("은 차이가 있어 직접 확인이 필요해요.");
  if(m.getImageScore()!=null)s.append(" 사진 유사도는 ").append(Math.round(m.getImageScore())).append(m.getRankingScore()==null?"/100이에요. 이전 결과라 재계산이 필요해요.":"/100이며 추천 점수에 25% 반영돼요.");
  if(lost.isDateUncertain()||lost.isLocationUncertain())s.append(" 미확인 항목은 제외하고 확인된 항목으로 추천했어요.");
  if(!aiText)s.append(" (AI 연결 없이 규칙 기반으로 계산)");
  boolean bothUnknown=lost.isDateUncertain()&&lost.isLocationUncertain();
  return new Explanation(bothUnknown?"LOW":grade(ranking(m)),bothUnknown?"정보 미확인":gradeLabel(ranking(m)),aiText?"AI":"RULE",reasons,s.toString(),strong.isEmpty()?"":String.join(" · ",strong));
 }

 /** Notification body (column holds 500 chars). */
 public static String notice(Explanation e){return e.summary().length()>480?e.summary().substring(0,477)+"…":e.summary();}
 public static String title(MatchResult m,Explanation e){
  String t="비슷한 물건이 등록됐어요 · "+Math.round(ranking(m))+"점 ("+e.gradeLabel()+")"+(e.headline().isEmpty()?"":" · "+e.headline());
  return t.length()>250?t.substring(0,249)+"…":t;
 }
}

