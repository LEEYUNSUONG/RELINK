package com.campus.link.service;
import java.time.*; import java.time.temporal.ChronoUnit; import java.util.*;
/** Pure scoring function. Scores are weighted similarity points, not probabilities. */
public final class MatchScorer {
 private MatchScorer(){}
 public record Item(String title,String category,String subcategory,String location,String building,String color,LocalDate date,String description){}
 public record Score(double item,double location,double date,double category,double color,double description){public double total(){return Math.round((item+location+date+category+color+description)*100)/100.0;}}
 static String norm(String s){return s==null?"":s.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]", "");}
 static boolean same(String a,String b){return !norm(a).isEmpty()&&norm(a).equals(norm(b));}
 static Set<String> words(String s){var out=new HashSet<String>();if(s!=null)for(String w:s.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+"))if(!w.isBlank())out.add(w);return out;}
 static double overlap(String a,String b){var x=words(a);var y=words(b);if(x.isEmpty()||y.isEmpty())return 0;var union=new HashSet<>(x);union.addAll(y);x.retainAll(y);return (double)x.size()/union.size();}
 static double title(String a,String b){String x=norm(a),y=norm(b);if(x.isEmpty()||y.isEmpty())return 0;if(x.equals(y))return 1;if(x.contains(y)||y.contains(x))return .6;return overlap(a,b);}
 static String colorGroup(String s){return switch(norm(s)){case "검정","검정색","블랙","black"->"black";case "흰색","화이트","white","아이보리"->"white";case "파랑","파란색","블루","blue","네이비"->"blue";case "빨강","빨간색","레드","red","분홍"->"red";default->norm(s);};}
 public static Optional<Score> score(Item lost,Item found){
  if(!same(lost.category,found.category)||lost.date==null||found.date==null)return Optional.empty();
  long days=ChronoUnit.DAYS.between(lost.date,found.date);if(days<0||days>30)return Optional.empty();
  double d=days<=2?1:days<=7?.7:days<=14?.4:.2;
  double c=same(lost.color,found.color)?1:!colorGroup(lost.color).isEmpty()&&colorGroup(lost.color).equals(colorGroup(found.color))?.5:0;
  return Optional.of(new Score(30*title(lost.title,found.title),25*(same(lost.location,found.location)?1:same(lost.building,found.building)?.6:0),15*d,10*(same(lost.subcategory,found.subcategory)?1:.5),10*c,10*overlap(lost.description,found.description)));
 }
}
