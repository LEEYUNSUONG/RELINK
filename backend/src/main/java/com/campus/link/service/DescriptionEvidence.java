package com.campus.link.service;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Conservative Korean description normalization for short, explicit object/color details.
 * It never treats an unrelated extra feature (damage, stickers, markings, etc.) as a match.
 * All other descriptions continue through the regular word-overlap / AI semantic comparison.
 */
public final class DescriptionEvidence {
 private DescriptionEvidence() {}

 private static final Map<String,List<String>> COLORS=Map.ofEntries(
  Map.entry("GRAY",List.of("회색","그레이","쥐색","잿빛","gray","grey")),
  Map.entry("BLACK",List.of("검정","검은색","검은","까만색","까만","블랙","black")),
  Map.entry("WHITE",List.of("흰색","하얀색","하얀","화이트","white")),
  Map.entry("BLUE",List.of("파란색","파랑","파란","블루","blue")),
  Map.entry("NAVY",List.of("남색","네이비","navy")),
  Map.entry("RED",List.of("빨간색","빨강","빨간","레드","red")),
  Map.entry("GREEN",List.of("초록색","초록","녹색","그린","green")),
  Map.entry("YELLOW",List.of("노란색","노랑","노란","옐로우","yellow")),
  Map.entry("PINK",List.of("분홍색","분홍","핑크","pink")),
  Map.entry("BROWN",List.of("갈색","브라운","brown")),
  Map.entry("PURPLE",List.of("보라색","보라","퍼플","purple")),
  Map.entry("SILVER",List.of("은색","실버","silver"))
 );
 private static final Map<String,List<String>> OBJECTS=Map.ofEntries(
  Map.entry("CASE",List.of("케이스","case")),
  Map.entry("POUCH",List.of("파우치","pouch")),
  Map.entry("WALLET",List.of("지갑","wallet")),
  Map.entry("BAG",List.of("가방","bag")),
  Map.entry("UMBRELLA",List.of("우산","umbrella")),
  Map.entry("CAP",List.of("모자","cap")),
  Map.entry("STRAP",List.of("스트랩","strap")),
  Map.entry("COVER",List.of("커버","cover"))
 );
 private static final Map<String,List<String>> FAMILIES=Map.of(
  "BUDS",List.of("갤럭시버즈","버즈","buds"),
  "AIRPODS",List.of("에어팟","airpods"),
  "IPHONE",List.of("아이폰","iphone")
 );
 private static final List<String> BENIGN_WORDS=List.of(
  "삼성","갤럭시","애플","apple","무선","블루투스","이어폰",
  "색깔","색상","컬러","색","깔","빛","입니다","이에요","이예요","예요","에요","이에","이구요","이고","이요"
 );
 private static final List<String> PARTICLES=List.of("으로","에서","까지","입니다","이에요","예요","으로","처럼","은","는","이","가","을","를","에","의","도","로","인","요");

 private record Facts(Set<String> colors,Set<String> objects,Set<String> families,String remainder) {}

 private static String removeRecognized(String source,Map<String,List<String>> aliases,Set<String> seen){
  String value=source;
  for(var entry:aliases.entrySet()){
   for(String alias:entry.getValue()){
    if(value.contains(alias)){
     seen.add(entry.getKey());
     value=value.replace(alias,"");
    }
   }
  }
  return value;
 }

 private static Facts parse(String description){
  String remaining=MatchScorer.norm(description);
  Set<String> colors=new HashSet<>(),objects=new HashSet<>(),families=new HashSet<>();
  remaining=removeRecognized(remaining,COLORS,colors);
  remaining=removeRecognized(remaining,OBJECTS,objects);
  remaining=removeRecognized(remaining,FAMILIES,families);
  for(String word:BENIGN_WORDS)remaining=remaining.replace(word,"");
  // Only empty grammatical residue is allowed. Any unknown detail stays significant.
  boolean changed;
  do{
   changed=false;
   for(String particle:PARTICLES){
    if(remaining.startsWith(particle)){
     remaining=remaining.substring(particle.length());changed=true;
    }
    if(remaining.endsWith(particle)&&!remaining.isEmpty()){
     remaining=remaining.substring(0,remaining.length()-particle.length());changed=true;
    }
   }
  }while(changed&&!remaining.isEmpty());
  return new Facts(colors,objects,families,remaining);
 }

 /** Full evidence only when a simple object and its color agree with no extra qualifiers. */
 public static boolean sameEssentialDetails(String a,String b){
  if(a==null||b==null||a.isBlank()||b.isBlank())return false;
  var left=parse(a);var right=parse(b);
  if(left.colors.size()!=1||!left.colors.equals(right.colors))return false;
  if(left.objects.size()!=1||!left.objects.equals(right.objects))return false;
  if(!left.remainder.isEmpty()||!right.remainder.isEmpty())return false;
  return left.families.isEmpty()||right.families.isEmpty()||!java.util.Collections.disjoint(left.families,right.families);
 }
}
