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
import static org.mockito.Mockito.*;

class RelinkMatchingTest {
 final LostItemRepository items=mock(LostItemRepository.class);
 final MatchResultRepository results=mock(MatchResultRepository.class);
 final CommunityService community=mock(CommunityService.class);
 final AiGateway ai=mock(AiGateway.class);
 final PlatformTransactionManager transactions=mock(PlatformTransactionManager.class);
 final MatchingService service=new MatchingService(items,results,community,ai,transactions);
 LostItem item(long id,String type){var i=new LostItem();i.setId(id);i.setUserId(id);i.setType(type);i.setTitle("검정 이어폰");i.setDescription("별 스티커가 붙은 케이스");i.setCategory("전자기기");i.setSubcategory("이어폰");i.setLocation("도서관 2층");i.setBuilding("도서관");i.setColor("검정");i.setItemDate(LocalDate.of(2026,11,1));return i;}
 @Test void savesOurSixWeightsAndSeparatePhotoScore(){
  var l=item(1,"LOST");var f=item(2,"FOUND");
  when(ai.enabled()).thenReturn(true);when(items.findAll()).thenReturn(List.of(l,f));
  when(items.findById(1L)).thenReturn(Optional.of(l));when(items.findById(2L)).thenReturn(Optional.of(f));
  when(ai.compare(l,f)).thenAnswer(inv -> Map.of("score",95.,"image_score",88.,"components",Map.of("name",.8,"place",1.,"date",1.,"category",1.,"color",1.,"description",1.),"model_version","BAAI/bge-m3;google/siglip2-base-patch16-224;six-weights-v1"));
  when(transactions.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
  when(results.saveAndFlush(any())).thenAnswer(inv->{MatchResult m=inv.getArgument(0);m.setId(10L);return m;});
  assertEquals("COMPLETE",service.match(l).get("status"));
  var captured=org.mockito.ArgumentCaptor.forClass(MatchResult.class);verify(results).saveAndFlush(captured.capture());var m=captured.getValue();
  assertEquals(20,m.getItemScore());assertEquals(20,m.getLocationScore());assertEquals(20,m.getDateScore());assertEquals(15,m.getCategoryScore());assertEquals(95,m.getTotalScore());assertEquals(88,m.getImageScore());assertEquals("AI",m.getScoringEngine());
  verify(community).notify(eq(1L),eq("LOST_MATCH"),anyString(),anyString());verify(community).notify(eq(2L),eq("LOST_MATCH"),anyString(),anyString());
 }
 @Test void aiFailureDoesNotReplacePreviousResultsOrInventScores(){
  var l=item(1,"LOST");var f=item(2,"FOUND");when(ai.enabled()).thenReturn(true);when(items.findAll()).thenReturn(List.of(l,f));when(ai.compare(l,f)).thenThrow(new IllegalStateException("offline"));
  assertThrows(MatchingService.Unavailable.class,()->service.match(l));verifyNoInteractions(results,transactions,community);
 }
 @Test void wrongCategoryAndDatesNeverReachTheModel(){
  var l=item(1,"LOST");var f=item(2,"FOUND");f.setItemDate(l.getItemDate().plusDays(31));var x=item(3,"FOUND");x.setCategory("의류");
  when(ai.enabled()).thenReturn(true);when(items.findAll()).thenReturn(List.of(l,f,x));when(transactions.getTransaction(any())).thenReturn(new SimpleTransactionStatus());
  assertEquals(0,service.match(l).get("compared"));verify(ai,never()).compare(any(),any());
 }
 @Test void zipLocationAndCategoryAreAdaptedToTheOriginalContract(){
  var gateway=new AiGateway(true,"http://127.0.0.1:8002","uploads",mock(ImageEmbeddingRepository.class),new ObjectMapper());
  var l=item(1,"LOST");var f=item(2,"FOUND");f.setLocation("도서관 3층");
  Map<?,?> p=ReflectionTestUtils.invokeMethod(gateway,"payload",l,f,-9998);
  assertEquals(Map.of("building","도서관","floor_no",2),p.get("place"));assertEquals("전자기기/이어폰",p.get("category_code"));assertEquals(25,AiGateway.CONFIG.get("name_weight"));
 }
}
