package com.campus.link.service;
import com.campus.link.entity.LostItem;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.regex.Pattern;

/**
 * Rule-based similarity per item (report table 5-7), each 0..1.
 * Place, date, category and color always come from these rules (code tables).
 * Name and description come from these rules in the RULE engine and from text embeddings in the AI engine.
 */
public final class MatchScorer {
 private MatchScorer(){}
 public record Components(double name,double place,double date,double category,double color,double description){
  public double[] values(){return new double[]{name,place,date,category,color,description};}
  public Components withText(double n,double d){return new Components(n,place,date,category,color,d);}
  public double total(int[] weights){var v=values();double s=0;for(int i=0;i<6;i++)s+=v[i]*weights[i];return Math.round(s*100)/100.0;}
 }

 static String norm(String s){return s==null?"":s.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]","");}
 static List<String> words(String s){var out=new ArrayList<String>();if(s!=null)for(String w:s.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+"))if(!w.isBlank())out.add(w);return out;}
 /** Two words match when equal, or when one (2+ chars) contains the other: "스티커" ~ "스티커가". */
 static boolean wordMatch(String a,String b){return a.equals(b)||(Math.min(a.length(),b.length())>=2&&(a.contains(b)||b.contains(a)));}
 /** Share of words found on the other side (symmetric). */
 public static double overlap(String a,String b){
  var x=words(a);var y=words(b);if(x.isEmpty()||y.isEmpty())return 0;
  long hx=x.stream().filter(w->y.stream().anyMatch(v->wordMatch(w,v))).count(),hy=y.stream().filter(w->x.stream().anyMatch(v->wordMatch(w,v))).count();
  return (double)(hx+hy)/(x.size()+y.size());
 }
 /** Short descriptions with independently matching object and color are not penalized for polite wording or product-family qualifiers. */
 public static double description(String a,String b){return DescriptionEvidence.sameEssentialDetails(a,b)?1:overlap(a,b);}
 /** Same name 1.0, one contains the other 0.6, otherwise common-word ratio. */
 public static double name(String a,String b){String x=norm(a),y=norm(b);if(x.isEmpty()||y.isEmpty())return 0;if(x.equals(y))return 1;if(x.contains(y)||y.contains(x))return .6;return Math.min(.6,overlap(a,b));}

 static final Pattern FLOOR=Pattern.compile("(지하|b)?\\s*(\\d+)\\s*층",Pattern.CASE_INSENSITIVE);
 public static Integer floor(String location){if(location==null)return null;var m=FLOOR.matcher(location);if(!m.find())return null;int f=Integer.parseInt(m.group(2));return m.group(1)==null?f:-f;}
 static String building(LostItem i){if(i.getBuilding()!=null&&!i.getBuilding().isBlank())return i.getBuilding().trim();String l=i.getLocation()==null?"":i.getLocation().trim();int sp=l.indexOf(' ');return sp<0?l:l.substring(0,sp);}
 /** Great-circle distance in meters. Used only when both posts have a map pin. */
 public static Double distanceMeters(LostItem a,LostItem b){
  if(a.getLatitude()==null||a.getLongitude()==null||b.getLatitude()==null||b.getLongitude()==null)return null;
  double la=Math.toRadians(a.getLatitude()),lb=Math.toRadians(b.getLatitude());
  double dlat=lb-la,dlon=Math.toRadians(b.getLongitude()-a.getLongitude());
  double h=Math.pow(Math.sin(dlat/2),2)+Math.cos(la)*Math.cos(lb)*Math.pow(Math.sin(dlon/2),2);
  return 6371000*2*Math.asin(Math.min(1,Math.sqrt(Math.max(0,h))));
 }
 /** Score bands: <=100m:20; <=150m:15; <=200m:10; <=300m:5; >300m:0. */
 public static int distancePoints(double meters){return meters<=100?20:meters<=150?15:meters<=200?10:meters<=300?5:0;}
 /** Additional 5 points only if both people typed the same nonempty location detail. */
 public static double locationDetailBonus(LostItem a,LostItem b){
  if(a.isLocationUncertain()||b.isLocationUncertain())return 0;
  String x=norm(a.getLocationDetail()),y=norm(b.getLocationDetail());
  return !x.isEmpty()&&x.equals(y)?5:0;
 }
 public static List<String> altBuildings(LostItem i){if(i.getAltBuildings()==null||i.getAltBuildings().isBlank())return List.of();return Arrays.stream(i.getAltBuildings().split(",")).map(String::trim).filter(s->!s.isBlank()).toList();}
 /** Same place (same building and floor, or same address) 1.0, same building 0.6, a lost post's alternative building 0.6, else 0. */
 public static double place(LostItem lost,LostItem found){
  if(lost.isLocationUncertain())return 0;
  Double distance=distanceMeters(lost,found);
  if(distance!=null)return distancePoints(distance)/20.0;
  // Never equate two placeholder labels ("지도에서 선택한 위치") if a map pin is missing.
  if((lost.getLatitude()!=null||found.getLatitude()!=null)&&
     (lost.getBuilding()==null||lost.getBuilding().isBlank()||found.getBuilding()==null||found.getBuilding().isBlank()))return 0;
  String lb=building(lost),fb=building(found);
  if(!lb.isBlank()&&norm(lb).equals(norm(fb))){
   if(norm(lost.getLocation()).equals(norm(found.getLocation())))return 1;
   Integer a=floor(lost.getLocation()),b=floor(found.getLocation());
   return a!=null&&a.equals(b)?1:.6;
  }
  return altBuildings(lost).stream().anyMatch(x->norm(x).equals(norm(fb)))?.6:0;
 }
 /**
  * Days from loss to find. A lost post may give a range (itemDateFrom..itemDate); a find inside it counts as 0 days.
  * A find dated one day before the loss is tolerated as 0 (users often misremember). Empty = outside the window.
  */
 public static OptionalLong days(LostItem lost,LostItem found,int maxDays){
  if(found.getItemDate()==null)return OptionalLong.empty();
  if(lost.isDateUncertain())return OptionalLong.of(0);
  if(lost.getItemDate()==null)return OptionalLong.empty();
  LocalDate to=lost.getItemDate(),from=lost.getItemDateFrom()!=null&&lost.getItemDateFrom().isBefore(to)?lost.getItemDateFrom():to,f=found.getItemDate();
  long d=f.isBefore(from)?ChronoUnit.DAYS.between(from,f):f.isAfter(to)?ChronoUnit.DAYS.between(to,f):0;
  if(d==-1)d=0;
  return d<0||d>maxDays?OptionalLong.empty():OptionalLong.of(d);
 }
 /** 0–2 days 1.0, 3–7 days 0.7, 8–14 days 0.4, beyond 0.2 (within the window). */
 public static double date(long days){return days<=2?1:days<=7?.7:days<=14?.4:.2;}
 /** Same sub-category 1.0, same top category 0.5 (top category must match to be compared at all). */
 public static double category(LostItem a,LostItem b){if(!norm(a.getCategory()).equals(norm(b.getCategory()))||norm(a.getCategory()).isEmpty())return 0;return !norm(a.getSubcategory()).isEmpty()&&norm(a.getSubcategory()).equals(norm(b.getSubcategory()))?1:.5;}
 /** Same color 1.0, same color group 0.5 (e.g. 네이비 ~ 파랑), else 0. */
 public static double color(String a,String b,Map<String,String> groups){if(norm(a).isEmpty())return 0;if(norm(a).equals(norm(b)))return 1;String ga=groups.get(a),gb=groups.get(b);return ga!=null&&ga.equals(gb)?.5:0;}

 /** Hard filter + rule scores. Empty when the pair is not a candidate (different category or outside the date window). */
 public static Optional<Components> score(LostItem lost,LostItem found,int maxDays,Map<String,String> colorGroups){
  if(norm(lost.getCategory()).isEmpty()||!norm(lost.getCategory()).equals(norm(found.getCategory())))return Optional.empty();
  var d=days(lost,found,maxDays);if(d.isEmpty())return Optional.empty();
  return Optional.of(new Components(name(lost.getTitle(),found.getTitle()),place(lost,found),lost.isDateUncertain()?0:date(d.getAsLong()),category(lost,found),color(lost.getColor(),found.getColor(),colorGroups),description(lost.getDescription(),found.getDescription())));
 }
}

