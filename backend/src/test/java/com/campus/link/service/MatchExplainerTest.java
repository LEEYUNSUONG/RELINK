package com.campus.link.service;
import com.campus.link.entity.*;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import static org.junit.jupiter.api.Assertions.*;

class MatchExplainerTest {
 LostItem item(String type,String title,String loc,String building,String color,String sub,LocalDate d){var i=new LostItem();i.setType(type);i.setTitle(title);i.setCategory("전자기기");i.setSubcategory(sub);i.setLocation(loc);i.setBuilding(building);i.setColor(color);i.setItemDate(d);i.setHiddenFeatures("비밀 고양이 스티커");return i;}
 MatchResult m(double name,double place,double date,double cat,double color,double desc){var m=new MatchResult();m.setItemScore(25*name);m.setLocationScore(20*place);m.setDateScore(20*date);m.setCategoryScore(15*cat);m.setColorScore(10*color);m.setDescriptionScore(10*desc);m.setScoringEngine("AI");m.setTotalScore(m.getItemScore()+m.getLocationScore()+m.getDateScore()+m.getCategoryScore()+m.getColorScore()+m.getDescriptionScore());return m;}
 final LocalDate d=LocalDate.of(2026,11,1);

 @Test void strongMatchExplainsEachItemAndCautionsOnColor(){
  var l=item("LOST","에어팟 프로","학술정보관 2층","학술정보관","흰색","이어폰",d);
  var f=item("FOUND","무선 이어폰","학술정보관 1층","학술정보관","아이보리","이어폰",d.plusDays(1));
  var e=MatchExplainer.explain(m(.9,.7,1-1/30.,1,0,.8),l,f);
  assertEquals("MEDIUM",e.grade());assertEquals(7,e.reasons().size());
  var place=e.reasons().get(1);assertEquals("GOOD",place.level());assertTrue(place.text().contains("같은 건물(학술정보관)"),place.text());
  assertTrue(e.reasons().get(2).text().startsWith("분실 다음 날 습득"));
  assertTrue(e.reasons().get(4).text().contains("흰색 ↔ 아이보리"));
  assertTrue(e.summary().startsWith("물건명 매우 유사 · 다음 날 습득 · 분류 일치:"),e.summary());
  assertTrue(e.summary().contains("다만 색상은 차이가 있어"),e.summary());
 }
 @Test void neverMentionsPrivateFeatures(){
  var l=item("LOST","지갑","공학1관","공학1관","검정","지갑",d);var f=item("FOUND","지갑","공학1관","공학1관","검정","지갑",d);
  var e=MatchExplainer.explain(m(1,1,1,1,1,1),l,f);
  assertFalse(e.toString().contains("고양이"));
 }
 @Test void gradeBandsFollowThresholds(){
  assertEquals("HIGH",MatchExplainer.grade(80));assertEquals("MEDIUM",MatchExplainer.grade(70));assertEquals("LOW",MatchExplainer.grade(69.9));
  var l=item("LOST","우산","운동장","운동장","파랑","우산",d);var f=item("FOUND","양산","농구장","농구장","파랑","우산",d.plusDays(10));
  var e=MatchExplainer.explain(m(.7,0,1-10/30.,1,1,.5),l,f);
  assertEquals("LOW",e.grade());assertTrue(e.summary().contains("참고로 확인해 보세요"),e.summary());
  assertTrue(MatchExplainer.title(m(.7,0,1-10/30.,1,1,.5),e).contains("(참고용)"));
 }
 @Test void ruleEngineRangeAndAlternatePlaceWording(){
  var l=item("LOST","지갑","공학1관","공학1관","검정","지갑",d);l.setItemDateFrom(d.minusDays(4));l.setAltBuildings("창조관");
  var f=item("FOUND","반지갑","창조관 1층","창조관","네이비","지갑",d.minusDays(2));
  var m=m(.6,.6,1,1,.5,.5);m.setScoringEngine("RULE");m.setWeights("25,20,20,15,10,10");
  var e=MatchExplainer.explain(m,l,f);
  assertEquals("RULE",e.engine());
  assertTrue(e.reasons().get(1).text().contains("분실 후보 장소로 적은 창조관"),e.reasons().get(1).text());
  assertTrue(e.reasons().get(2).text().contains("분실 추정 기간"),e.reasons().get(2).text());
  assertTrue(e.reasons().get(4).text().contains("비슷한 색 계열"));
  assertTrue(e.reasons().get(0).text().contains("단어 일치도"));
  assertTrue(e.summary().endsWith("(AI 연결 없이 규칙 기반으로 계산)"));
 }
}

