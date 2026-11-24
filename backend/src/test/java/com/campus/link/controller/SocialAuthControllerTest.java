package com.campus.link.controller;

import com.campus.link.repo.UserRepository;
import com.campus.link.controller.ApiErrors.FieldError;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.mock;

class SocialAuthControllerTest {
 private SocialAuthController controller() {
  var c = new SocialAuthController(mock(UserRepository.class),
    mock(BCryptPasswordEncoder.class), mock(SecurityContextRepository.class));
  ReflectionTestUtils.setField(c, "googleId", "");
  ReflectionTestUtils.setField(c, "googleSecret", "");
  ReflectionTestUtils.setField(c, "kakaoId", "");
  ReflectionTestUtils.setField(c, "kakaoSecret", "");
  ReflectionTestUtils.setField(c, "baseUrl", "http://127.0.0.1:8081");
  return c;
 }

 @Test void hidesProvidersWhenNotConfigured() {
  var c = controller();
  assertFalse(c.enabled("google"));
  assertFalse(c.enabled("kakao"));
  assertFalse(c.enabled("unknown"));
  FieldError exception = assertThrows(FieldError.class, () -> c.start("google", null));
  assertEquals(503, exception.status);
 }

 @Test void requiresGoogleSecretButAllowsKakaoWithoutIt() {
  var c = controller();
  ReflectionTestUtils.setField(c, "googleId", "google-client-id");
  assertFalse(c.enabled("google"));
  ReflectionTestUtils.setField(c, "googleSecret", "google-secret");
  assertTrue(c.enabled("google"));
  ReflectionTestUtils.setField(c, "kakaoId", "kakao-rest-api-key");
  assertTrue(c.enabled("kakao"));
 }
 @Test void rejectsTamperedCallbackStateBeforeExchangingCode() {
  var c = controller();
  ReflectionTestUtils.setField(c, "kakaoId", "kakao-rest-api-key");
  var request = new MockHttpServletRequest();
  var started = c.start("kakao", request);
  assertTrue(started.getHeaders().getLocation().toString().contains("kauth.kakao.com"));
  var failed = c.callback("kakao", "fake-code", "invalid-state", request, new MockHttpServletResponse());
  assertEquals("/?social=error", failed.getHeaders().getLocation().toString());
 }

 @Test void requiresBothConsentsForNewAccount() {
  var c = controller();
  FieldError error = assertThrows(FieldError.class, () ->
    c.complete(new SocialAuthController.Consent(true, false), new MockHttpServletRequest(),
      new MockHttpServletResponse()));
  assertEquals("terms", error.field);
 }
}
