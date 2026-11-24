package com.campus.link.service;
import com.campus.link.entity.*;
import com.campus.link.repo.*;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.SimpleTransactionStatus;
import org.springframework.test.util.ReflectionTestUtils;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.LocalDate;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class RelinkMatchingTest {
 final LostItemRepository items=mock(LostItemRepository.class);
 final MatchResultRepository results=mock(MatchResultRepository.class);
 final CommunityService community=mock(CommunityService.class);
 final AiGateway ai=mock(AiGateway.class);
 final PlatformTransactionManager transactions=mock(PlatformTransactionManager.class);
 final MatchConfigService configs=mock(MatchConfigService.class);
 final CodeService codes=mock(CodeService.class);
 final MatchingService service=new MatchingService(items,results,community,ai,transactions,configs,codes);
 LostItem item(long id,String type){var i=new LostItem();i.setId(id);i.setUserId(id);i.setType(type);i.setTitle("검정 이어폰");i.setDescription("별 스티커가 붙은 케이스");i.setCategory("전자기기");i.setSubcategory("이어폰");i.setLocation("학술정보관 2층");i.setBuilding("학술정보관");i.setColor("검정");i.setItemDate(LocalDate.of(2026,11,1));return i;}
 void setup(LostItem... all){
  when(configs.get()).thenReturn(new MatchConfig());when(codes.colorGroups()).thenReturn(Map.of());
  when(items.findByStatus("ACTIVE")).thenReturn(List.of(all));for(var i:all)when(items.findById(i.getId())).thenReturn(Optional.of(i));
  when(transactions.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
  when(results.saveAndFlush(any())).thenAnswer(inv->{MatchResult m=inv.getArgument(0);m.setId(10L);return m;});
 }
 MatchResult saved(){var c=org.mockito.ArgumentCaptor.forClass(MatchResult.class);verify(results).saveAndFlush(c.capture());return c.getValue();}

 @Test void aiScoresTextAndRulesScoreTheRest(){
  var l=item(1,"LOST");var f=item(2,"FOUND");setup(l,f);when(ai.enabled()).thenReturn(true);
  when(ai.compare(any(),eq(f),anyMap())).thenAnswer(inv->Map.of("score",0.,"image_score",88.,"components",Map.of("name",.8,"description",.9,"place",0.,"date",0.,"category",0.,"color",0.),"model_version","bge-m3"));
  assertEquals("AI",service.match(l).get("engine"));
  var m=saved();
  // Calibrated with the default floor 0.3: cosine .8 → .714, .9 → .857.
  assertEquals(25*.5/.7,m.getItemScore(),1e-9);assertEquals(20,m.getLocationScore());assertEquals(20,m.getDateScore());assertEquals(15,m.getCategoryScore());assertEquals(10*.6/.7,m.getDescriptionScore(),1e-9);
  assertEquals(91.43,m.getTotalScore(),1e-9);assertEquals(88,m.getImageScore());assertEquals("25,20,20,15,10,10",m.getWeights());
  assertEquals(87.57,m.getRankingScore(),.001);assertTrue(m.isNotificationEligible());
  verify(community).notify(eq(1L),eq("LOST_MATCH"),contains("88점 (가능성 높음)"),anyString(),eq("/lost/1"));
  verify(community).notify(eq(2L),eq("LOST_MATCH"),anyString(),anyString(),eq("/lost/2"));
  verify(items).setMatching(eq(1L),eq("COMPLETE"),anyString(),eq("AI"));
 }
 @Test void aiFailureFallsBackToRuleEngine(){
  var l=item(1,"LOST");var f=item(2,"FOUND");setup(l,f);when(ai.enabled()).thenReturn(true);when(ai.compare(any(),any(),anyMap())).thenThrow(new IllegalStateException("offline"));
  var summary=service.match(l);
  assertEquals("RULE",summary.get("engine"));assertTrue(summary.get("message").toString().contains("규칙 기반"));
  var m=saved();assertEquals("RULE",m.getScoringEngine());assertEquals(100,m.getTotalScore());assertNull(m.getImageScore());
  verify(items).setMatching(eq(1L),eq("COMPLETE"),anyString(),eq("RULE"));
 }
 @Test void aiDisabledUsesRulesWithoutCallingAi(){
  var l=item(1,"LOST");var f=item(2,"FOUND");setup(l,f);when(ai.enabled()).thenReturn(false);
  assertEquals("RULE",service.match(l).get("engine"));verify(ai,never()).compare(any(),any(),anyMap());assertEquals("RULE",saved().getScoringEngine());
 }
 @Test void aiShortKoreanNotesUseMatchingExplicitCaseColorEvidence(){
  var l=item(1,"LOST");var f=item(2,"FOUND");
  l.setDescription("케이스 회색");f.setDescription("버즈 케이스 회색깔입니다.");setup(l,f);
  when(ai.enabled()).thenReturn(true);
  // Raw cosine 0.839 would previously calibrate to 7.7/10.
  when(ai.compare(any(),eq(f),anyMap())).thenAnswer(inv -> Map.of("components",Map.of("name",1.,"description",.839),"model_version","bge-m3"));
  assertEquals("AI",service.match(l).get("engine"));
  var m=saved();
  assertEquals(10,m.getDescriptionScore());
  assertEquals(100,m.getTotalScore());
  assertTrue(MatchExplainer.explain(m,l,f).reasons().stream().anyMatch(reason -> reason.key().equals("description") && reason.text().contains("물건 부위·색상 일치도")));
 }
 @Test void identicalCoordinateAndDetailCanScore105(){
  var l=item(1,"LOST");var f=item(2,"FOUND");
  l.setLatitude(37.388);l.setLongitude(126.909);f.setLatitude(37.388);f.setLongitude(126.909);
  l.setLocationDetail("2층 복도 앞");f.setLocationDetail("2층 복도 앞");
  setup(l,f);when(ai.enabled()).thenReturn(false);
  service.match(l);
  var m=saved();
  assertEquals(20,m.getLocationScore());assertEquals(5,m.getLocationDetailScore());
  assertEquals(105,m.getTotalScore());assertEquals(105,m.getRankingScore());
 }
 @Test void wrongFeedbackSuppressesNotification(){
  var l=item(1,"LOST");var f=item(2,"FOUND");setup(l,f);when(ai.enabled()).thenReturn(false);
  var old=new MatchResult();old.setId(10L);old.setFeedback("WRONG");when(results.findByLostIdAndFoundId(1L,2L)).thenReturn(Optional.of(old));
  service.match(l);verify(community,never()).notify(anyLong(),anyString(),anyString(),anyString(),anyString());assertEquals("WRONG",saved().getFeedback());
 }
 @Test void wrongCategoryAndDatesNeverReachTheModel(){
  var l=item(1,"LOST");var f=item(2,"FOUND");f.setItemDate(l.getItemDate().plusDays(31));var x=item(3,"FOUND");x.setCategory("의류·잡화");
  setup(l,f,x);when(ai.enabled()).thenReturn(true);
  assertEquals(0,service.match(l).get("compared"));verify(ai,never()).compare(any(),any(),anyMap());
 }
 @Test void aiSeesTheEffectiveDateForRanges(){
  var l=item(1,"LOST");l.setItemDateFrom(l.getItemDate().minusDays(5));var f=item(2,"FOUND");f.setItemDate(l.getItemDate().minusDays(3));
  var copy=MatchingService.forAi(l,f,0);assertEquals(f.getItemDate(),copy.getItemDate());
 }
 @Test void zipLocationAndCategoryAreAdaptedToTheOriginalContract(){
  var gateway=new AiGateway(true,"http://127.0.0.1:8002","uploads",mock(ImageEmbeddingRepository.class),new ObjectMapper());
  var l=item(1,"LOST");var f=item(2,"FOUND");f.setLocation("학술정보관 3층");
  Map<?,?> p=ReflectionTestUtils.invokeMethod(gateway,"payload",l,f,-9998);
  assertEquals(Map.of("building","학술정보관","floor_no",2),p.get("place"));assertEquals("전자기기/이어폰",p.get("category_code"));assertEquals(25,AiGateway.CONFIG.get("name_weight"));
 }
}

