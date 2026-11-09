package com.campus.link.service;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import static org.junit.jupiter.api.Assertions.*;
class MatchScorerTest {
 final LocalDate d=LocalDate.of(2026,11,1);
 MatchScorer.Item item(String title,String category,String sub,String place,String building,String color,LocalDate date,String description){return new MatchScorer.Item(title,category,sub,place,building,color,date,description);}
 MatchScorer.Item base(){return item("검정 이어폰","전자기기","이어폰","도서관 2층","도서관","검정",d,"별 스티커");}
 @Test void exactIs100(){assertEquals(100,MatchScorer.score(base(),base()).orElseThrow().total());}
 @Test void dateBoundaries(){for(int days:new int[]{0,2,3,7,8,14,15,30}){var x=base();var y=item(x.title(),x.category(),x.subcategory(),x.location(),x.building(),x.color(),d.plusDays(days),x.description());assertEquals(days<=2?15:days<=7?10.5:days<=14?6:3,MatchScorer.score(x,y).orElseThrow().date());}}
 @Test void outsideDateRange(){var x=base();for(int days:new int[]{-1,31})assertTrue(MatchScorer.score(x,item(x.title(),x.category(),x.subcategory(),x.location(),x.building(),x.color(),d.plusDays(days),x.description())).isEmpty());}
 @Test void differentCategoryExcluded(){assertTrue(MatchScorer.score(base(),item("검정 이어폰","생활용품","기타","도서관 2층","도서관","검정",d,"별 스티커")).isEmpty());}
 @Test void sameBuildingAndColorGroup(){var s=MatchScorer.score(base(),item("이어폰","전자기기","충전기","도서관 3층","도서관","블랙",d.plusDays(3),"별 무늬")).orElseThrow();assertEquals(18,s.item());assertEquals(15,s.location());assertEquals(5,s.category());assertEquals(5,s.color());assertEquals(10.0/3,s.description(),.001);}
 @Test void missingFieldsDoNotMatch(){var x=item("","전자기기","","","","",d,"");var s=MatchScorer.score(x,x).orElseThrow();assertEquals(0,s.item());assertEquals(0,s.location());assertEquals(0,s.color());assertEquals(0,s.description());}
}
