package kr.relink;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.web.server.ResponseStatusException;
class AuthTest {
 @Test void saltedHashRejectsWrongPasswordAndLegacyDisabledAccount() {
  String a=Passwords.hash("test-password-123"),b=Passwords.hash("test-password-123");
  assertNotEquals(a,b);assertTrue(Passwords.matches("test-password-123",a));
  assertFalse(Passwords.matches("wrong",a));assertFalse(Passwords.matches("test-password-123","!disabled"));
 }
 @Test void sessionAndCsrfAreRequired() {
  var s=new MockHttpSession();assertThrows(ResponseStatusException.class,()->Auth.user(s));
  String token=Auth.token(s);assertEquals(token,Auth.token(s));assertTrue(token.length()>=40);
  s.setAttribute(Auth.USER,42L);assertEquals(42L,Auth.user(s));
 }
}
