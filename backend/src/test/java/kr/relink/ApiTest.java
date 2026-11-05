package kr.relink;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import java.time.LocalDate;
import java.util.Map;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.server.ResponseStatusException;
class ApiTest {
 @Test void savesItemAndReportsPendingOnAiOutage(){
  var l=mock(LostRepository.class);var f=mock(FoundRepository.class);var m=mock(Matching.class);
  when(l.saveAndFlush(any())).thenAnswer(call->{LostItem i=call.getArgument(0);i.id=9L;return i;});
  when(m.run("lost",9L)).thenThrow(new ResourceAccessException("unavailable"));
  var result=new Api(l,f,m).create("lost",new Api.Input(1L,"earbuds","sticker","E","P","BLACK",LocalDate.now(),null));
  assertEquals(9L,result.get("id"));assertEquals("PENDING",result.get("matchingStatus"));
  verify(l).saveAndFlush(any());verifyNoInteractions(f);
 }
 @Test void invalidKindDoesNotWrite(){
  var l=mock(LostRepository.class);var f=mock(FoundRepository.class);var m=mock(Matching.class);
  assertThrows(ResponseStatusException.class,()->new Api(l,f,m).create("invalid",null));
  verifyNoInteractions(l,f,m);
 }
}
