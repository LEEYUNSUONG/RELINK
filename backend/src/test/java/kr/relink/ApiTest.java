package kr.relink;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.server.ResponseStatusException;
class ApiTest {
 private org.springframework.mock.web.MockHttpSession session(){var s=new org.springframework.mock.web.MockHttpSession();s.setAttribute(Auth.USER,1L);return s;}
 @Test void savesItemAndReportsPendingOnAiOutage(){
  var l=mock(LostRepository.class);var f=mock(FoundRepository.class);var m=mock(Matching.class);
  when(l.saveAndFlush(any())).thenAnswer(call->{LostItem i=call.getArgument(0);i.id=9L;return i;});
  when(m.run("lost",9L)).thenThrow(new ResourceAccessException("unavailable"));
  var result=new Api(l,f,m).create("lost",new Api.Input(1L,"earbuds","sticker","E","P","BLACK",LocalDate.now(),null),session());
  assertEquals(9L,result.get("id"));assertEquals("PENDING",result.get("matchingStatus"));
  verify(l).saveAndFlush(any());verifyNoInteractions(f);
 }
 @Test void invalidKindDoesNotWrite(){
  var l=mock(LostRepository.class);var f=mock(FoundRepository.class);var m=mock(Matching.class);
  assertThrows(ResponseStatusException.class,()->new Api(l,f,m).create("invalid",null,session()));
  verifyNoInteractions(l,f,m);
 }
 @Test void rejectsForgedOwnerBeforeSaving(){
  var l=mock(LostRepository.class);var f=mock(FoundRepository.class);var m=mock(Matching.class);
  var input=new Api.Input(2L,"earbuds","sticker","E","P","BLACK",LocalDate.now(),null);
  var error=assertThrows(ResponseStatusException.class,()->new Api(l,f,m).create("lost",input,session()));
  assertEquals(403,error.getStatusCode().value());verifyNoInteractions(l,f,m);
 }
}
