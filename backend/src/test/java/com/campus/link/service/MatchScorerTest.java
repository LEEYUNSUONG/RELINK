package com.campus.link.service;
import com.campus.link.entity.LostItem;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;

/** Rule engine = report table 5-7. */
class MatchScorerTest {
 final LocalDate d=LocalDate.of(2026,11,1);
 final Map<String,String> groups=Map.of("네이비","BLUE","파랑","BLUE","검정","BLACK","흰색","WHITE","아이보리","WHITE");
 LostItem item(String type,String title,String sub,String building,String location,String color,LocalDate date,String desc){var i=new LostItem();i.setType(type);i.setTitle(title);i.setCategory("전자기기");i.setSubcategory(sub);i.setBuilding(building);i.setLocation(location);i.setColor(color);i.setItemDate(date);i.setDescription(desc);return i;}
 LostItem lost(){return item("LOST","에어팟 프로","이어폰","학술정보관","학술정보관 2층","흰색",d,"케이스에 고양이 스티커");}

 @Test void identicalIsAllOnes(){var c=MatchScorer.score(lost(),lost(),30,groups).orElseThrow();assertArrayEquals(new double[]{1,1,1,1,1,1},c.values(),1e-9);assertEquals(100,c.total(new int[]{25,20,20,15,10,10}));}
 @Test void nameRules(){assertEquals(1,MatchScorer.name("에어팟 프로","에어팟프로"));assertEquals(.6,MatchScorer.name("에어팟 프로","에어팟"));assertEquals(0,MatchScorer.name("지갑","우산"));}
 @Test void descriptionCountsWordsWithParticles(){assertEquals(1,MatchScorer.overlap("고양이 스티커","고양이가 스티커"));assertTrue(MatchScorer.overlap("케이스에 고양이 스티커","스티커 붙은 케이스")>.5);}
 @Test void koreanShortDescriptionEquivalentAttributes(){
  assertEquals(1,MatchScorer.description("케이스 회색","버즈 케이스 회색깔입니다."));
  assertEquals(1,MatchScorer.description("그레이 케이스","회색 케이스예요"));
  assertTrue(DescriptionEvidence.sameEssentialDetails("케이스는 회색입니다","케이스 회색"));
  assertFalse(DescriptionEvidence.sameEssentialDetails("에어팟 케이스 회색","버즈 케이스 회색"),"known different product families should not be treated as identical");
  assertFalse(DescriptionEvidence.sameEssentialDetails("회색 케이스","파란 케이스"),"different explicit colors must not receive full detail points");
  assertFalse(DescriptionEvidence.sameEssentialDetails("회색 케이스","회색 케이스에 별 스티커"),"extra identifying features remain significant");
  assertFalse(DescriptionEvidence.sameEssentialDetails("회색 케이스","회색 케이스 금간 부분"),"damage should not be ignored");
  assertTrue(MatchScorer.description("케이스 회색","케이스 파란색")<1);
  assertTrue(MatchScorer.description("회색 케이스","회색 케이스 파손")<1);
 }
 @Test void placeLevels(){
  var l=lost();
  assertEquals(1,MatchScorer.place(l,item("FOUND","x","이어폰","학술정보관","학술정보관 2층 205호 앞","흰색",d,"x")));
  assertEquals(.6,MatchScorer.place(l,item("FOUND","x","이어폰","학술정보관","학술정보관 1층","흰색",d,"x")));
  assertEquals(0,MatchScorer.place(l,item("FOUND","x","이어폰","공학1관","공학1관","흰색",d,"x")));
  l.setAltBuildings("공학1관,창조관");assertEquals(.6,MatchScorer.place(l,item("FOUND","x","이어폰","창조관","창조관","흰색",d,"x")));
 }
 @Test void dateBandsAndWindow(){
  var l=lost();
  for(int days:new int[]{0,2,3,7,8,14,15,30}){var f=item("FOUND","x","이어폰","학술정보관","학술정보관","흰색",d.plusDays(days),"x");assertEquals(days<=2?1:days<=7?.7:days<=14?.4:.2,MatchScorer.score(l,f,30,groups).orElseThrow().date());}
  assertTrue(MatchScorer.score(l,item("FOUND","x","이어폰","학술정보관","학술정보관","흰색",d.plusDays(31),"x"),30,groups).isEmpty());
  assertTrue(MatchScorer.score(l,item("FOUND","x","이어폰","학술정보관","학술정보관","흰색",d.minusDays(2),"x"),30,groups).isEmpty());
  assertEquals(0,MatchScorer.days(l,item("FOUND","x","이어폰","학술정보관","학술정보관","흰색",d.minusDays(1),"x"),30).getAsLong(),"one-day slip tolerated");
 }
 @Test void lostDateRange(){
  var l=lost();l.setItemDateFrom(d.minusDays(5));
  assertEquals(0,MatchScorer.days(l,item("FOUND","x","이어폰","b","b","흰색",d.minusDays(3),"x"),30).getAsLong());
  assertEquals(4,MatchScorer.days(l,item("FOUND","x","이어폰","b","b","흰색",d.plusDays(4),"x"),30).getAsLong());
  assertTrue(MatchScorer.days(l,item("FOUND","x","이어폰","b","b","흰색",d.minusDays(7),"x"),30).isEmpty());
 }
 @Test void categoryAndColorGroups(){
  var f=item("FOUND","x","충전기","학술정보관","학술정보관","아이보리",d,"x");var c=MatchScorer.score(lost(),f,30,groups).orElseThrow();
  assertEquals(.5,c.category());assertEquals(.5,c.color());
  assertEquals(.5,MatchScorer.color("네이비","파랑",groups));assertEquals(0,MatchScorer.color("검정","파랑",groups));
  var other=lost();other.setCategory("의류·잡화");assertTrue(MatchScorer.score(lost(),other,30,groups).isEmpty());
 }
 @Test void coordinateDistanceBandsAndBonus(){
  assertEquals(20,MatchScorer.distancePoints(100));
  assertEquals(15,MatchScorer.distancePoints(100.001));
  assertEquals(15,MatchScorer.distancePoints(150));
  assertEquals(10,MatchScorer.distancePoints(150.001));
  assertEquals(10,MatchScorer.distancePoints(200));
  assertEquals(5,MatchScorer.distancePoints(200.001));
  assertEquals(5,MatchScorer.distancePoints(300));
  assertEquals(0,MatchScorer.distancePoints(300.001));
  var l=lost();var f=lost();
  l.setLatitude(37.0);l.setLongitude(127.0);
  f.setLatitude(37.0);f.setLongitude(127.0014);
  assertEquals(15,MatchScorer.place(l,f)*20,0.001);
  f.setLongitude(127.0);
  assertEquals(20,MatchScorer.place(l,f)*20,0.001);
  l.setLocationDetail("정문 옆 벤치");f.setLocationDetail("정문 옆 벤치");
  assertEquals(5,MatchScorer.locationDetailBonus(l,f));
  f.setLocationDetail("후문");assertEquals(0,MatchScorer.locationDetailBonus(l,f));
  f.setLocationDetail(null);assertEquals(0,MatchScorer.locationDetailBonus(l,f));
 }
}

