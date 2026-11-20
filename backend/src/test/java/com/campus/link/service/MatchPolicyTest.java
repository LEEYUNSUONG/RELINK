package com.campus.link.service;
import com.campus.link.entity.LostItem;
import org.junit.jupiter.api.Test;
import java.time.LocalDate;
import java.util.Map;
import static org.junit.jupiter.api.Assertions.*;

class MatchPolicyTest {
 final int[] weights={25,20,20,15,10,10};
 LostItem item(){var i=new LostItem();i.setCategory("전자기기");i.setSubcategory("이어폰");i.setTitle("이어폰");i.setDescription("별 모양 스티커");i.setColor("흰색");i.setLocation("학술정보관 1층");i.setBuilding("학술정보관");i.setItemDate(LocalDate.of(2026,11,1));return i;}
 @Test void noPhotoAndKnownInputsKeepOriginalScore(){var c=new MatchScorer.Components(.8,1,.7,1,1,.6);assertEquals(c.total(weights),MatchPolicy.rank(c,weights,item(),null));}
 @Test void photosCanDistinguishOtherwiseIdenticalCandidates(){var c=new MatchScorer.Components(.8,.6,.7,1,1,.6);var lost=item();double good=MatchPolicy.rank(c,weights,lost,95.0),bad=MatchPolicy.rank(c,weights,lost,55.0);assertTrue(good>bad);assertEquals(20,good-bad,.01);}
 @Test void unknownFieldsGiveNoFalseEvidence(){var l=item();l.setDateUncertain(true);l.setLocationUncertain(true);l.setItemDate(null);l.setLocation(null);l.setBuilding(null);var f=item();var c=MatchScorer.score(l,f,30,Map.of()).orElseThrow();assertEquals(0,c.date());assertEquals(0,c.place());assertEquals(100,MatchPolicy.rank(c,weights,l,null));assertFalse(MatchPolicy.notify(c,l,100.0,100,70));}
 @Test void knownContradictoryDatesStillFilter(){var l=item();var f=item();f.setItemDate(l.getItemDate().minusDays(3));assertTrue(MatchScorer.score(l,f,30,Map.of()).isEmpty());}
 @Test void unknownDateDoesNotFilterButKnownRangeIsHonored(){var l=item();var f=item();f.setItemDate(l.getItemDate().minusDays(10));l.setDateUncertain(true);assertTrue(MatchScorer.score(l,f,30,Map.of()).isPresent());l.setDateUncertain(false);l.setItemDateFrom(l.getItemDate().minusDays(12));assertTrue(MatchScorer.score(l,f,30,Map.of()).isPresent());}
 @Test void categoryFilterNeverRelaxedByUnknownInputs(){var l=item();l.setDateUncertain(true);var f=item();f.setCategory("生活");assertTrue(MatchScorer.score(l,f,30,Map.of()).isEmpty());}
 @Test void weakIdentityDoesNotNotifyForUncertainInputsEvenAtHighRank(){var c=new MatchScorer.Components(.3,1,1,1,1,.1);var l=item();l.setDateUncertain(true);assertFalse(MatchPolicy.notify(c,l,null,90,70));assertFalse(MatchPolicy.notify(c,l,99.0,90,70));}
 @Test void strongVisualAndNameEvidenceCanNotify(){var c=new MatchScorer.Components(.6,1,1,1,1,.2);assertTrue(MatchPolicy.notify(c,item(),90.0,85,70));assertFalse(MatchPolicy.notify(c,item(),90.0,69,70));}
 @Test void missingAndInvalidPhotoDoNotInventEvidence(){var c=new MatchScorer.Components(1,0,0,1,1,1);assertEquals(MatchPolicy.rank(c,weights,item(),null),MatchPolicy.rank(c,weights,item(),Double.NaN));assertTrue(MatchPolicy.rank(c,weights,item(),0.0)<MatchPolicy.rank(c,weights,item(),100.0));}
}
