package kr.relink;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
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
 @Test void savedItemIsReportedPendingOnDatabaseFailureDuringMatching(){
  var l=mock(LostRepository.class);var f=mock(FoundRepository.class);var m=mock(Matching.class);
  when(l.saveAndFlush(any())).thenAnswer(call->{LostItem i=call.getArgument(0);i.id=9L;return i;});
  when(m.run("lost",9L)).thenThrow(new org.springframework.dao.CannotAcquireLockException("lock"));
  var result=new Api(l,f,m).create("lost",new Api.Input(1L,"earbuds","sticker","E","P","BLACK",LocalDate.now(),null),session());
  assertEquals(9L,result.get("id"));assertEquals("PENDING",result.get("matchingStatus"));
 }
 @Test void matchesOfAnotherOwnerAreDeniedForEveryUrlForm() throws Exception{
  var m=mock(Matching.class);when(m.owner("lost",5L)).thenReturn(2L);
  var mvc=org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup(new Api(mock(LostRepository.class),mock(FoundRepository.class),m)).build();
  for(String url:java.util.List.of("/api/items/lost/5/matches","/api/items/lost/5/matches;x=1","/api/items/lost/5/%6Datches")){
   mvc.perform(get(java.net.URI.create(url)).session(session())).andExpect(status().isForbidden());
   mvc.perform(post(java.net.URI.create(url)).session(session())).andExpect(status().isForbidden());
   mvc.perform(get(java.net.URI.create(url))).andExpect(status().isUnauthorized());
  }
  verify(m,never()).results(any(),anyLong());verify(m,never()).run(any(),anyLong());
 }
 @Test void ownerCanReadOwnMatchesAndMissingItemIsNotFound() throws Exception{
  var m=mock(Matching.class);when(m.owner("lost",5L)).thenReturn(1L);when(m.owner("lost",6L)).thenReturn(null);when(m.results("lost",5L)).thenReturn(java.util.List.of());
  var mvc=org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup(new Api(mock(LostRepository.class),mock(FoundRepository.class),m)).build();
  mvc.perform(get("/api/items/lost/5/matches").session(session())).andExpect(status().isOk());
  mvc.perform(get("/api/items/lost/6/matches").session(session())).andExpect(status().isNotFound());
 }
 @Test void retryDuringAiOutageIsServiceUnavailable() throws Exception{
  var m=mock(Matching.class);when(m.owner("lost",5L)).thenReturn(1L);when(m.run("lost",5L)).thenThrow(new ResourceAccessException("unavailable"));
  var mvc=org.springframework.test.web.servlet.setup.MockMvcBuilders.standaloneSetup(new Api(mock(LostRepository.class),mock(FoundRepository.class),m)).build();
  mvc.perform(post("/api/items/lost/5/matches").session(session())).andExpect(status().isServiceUnavailable());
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
