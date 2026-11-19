package com.campus.link.controller;

import com.campus.link.entity.User;
import com.campus.link.repo.UserRepository;
import com.campus.link.controller.ApiErrors.FieldError;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.UriComponentsBuilder;

import java.io.Serializable;
import java.net.URI;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Server-side OAuth authorization-code flow. Provider secrets and access tokens never reach the browser.
 * New accounts are created only after explicit RELINK terms/privacy consent.
 */
@RestController
@RequestMapping("/api/auth/social")
@RequiredArgsConstructor
public class SocialAuthController {
 private static final SecureRandom RANDOM = new SecureRandom();
 private static final long STATE_LIFETIME_MS = 10 * 60_000L;
 private static final long CONSENT_LIFETIME_MS = 20 * 60_000L;
 private static final String STATE_KEY = "relink.social.state";
 private static final String PENDING_KEY = "relink.social.pending";

 private final UserRepository users;
 private final BCryptPasswordEncoder encoder;
 private final SecurityContextRepository contexts;
 private final RestClient http = RestClient.create();

 @Value("${app.social.base-url:http://127.0.0.1:8081}") String baseUrl;
 @Value("${app.social.google.client-id:}") String googleId;
 @Value("${app.social.google.client-secret:}") String googleSecret;
 @Value("${app.social.kakao.client-id:}") String kakaoId;
 @Value("${app.social.kakao.client-secret:}") String kakaoSecret;

 private record State(String provider, String value, long createdAt) implements Serializable {}
 private record Pending(String provider, String subject, String name, String email,
                        boolean emailVerified, long createdAt) implements Serializable {}
 public record Consent(boolean termsAccepted, boolean privacyAccepted) {}

 public boolean enabled(String provider) {
  return switch (provider) {
   case "google" -> !googleId.isBlank() && !googleSecret.isBlank();
   case "kakao" -> !kakaoId.isBlank();
   default -> false;
  };
 }

 private static String randomToken() {
  byte[] bytes = new byte[32];
  RANDOM.nextBytes(bytes);
  return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
 }

 private String callbackUrl(String provider) {
  return baseUrl.replaceAll("/+$", "") + "/api/auth/social/callback/" + provider;
 }

 private static ResponseEntity<Void> redirect(String path) {
  return ResponseEntity.status(HttpStatus.FOUND).location(URI.create(path)).build();
 }

 @GetMapping("/start/{provider}")
 public ResponseEntity<Void> start(@PathVariable String provider, HttpServletRequest request) {
  if (!enabled(provider)) throw new FieldError("provider", "해당 간편 로그인이 아직 설정되지 않았습니다.", 503);
  HttpSession session = request.getSession(true);
  String state = randomToken();
  session.removeAttribute(PENDING_KEY);
  session.setAttribute(STATE_KEY, new State(provider, state, System.currentTimeMillis()));
  String url;
  if ("google".equals(provider)) {
   url = UriComponentsBuilder.fromUriString("https://accounts.google.com/o/oauth2/v2/auth")
     .queryParam("client_id", googleId).queryParam("response_type", "code")
     .queryParam("redirect_uri", callbackUrl(provider))
     .queryParam("scope", "openid email profile").queryParam("state", state).build().encode().toUriString();
  } else {
   url = UriComponentsBuilder.fromUriString("https://kauth.kakao.com/oauth/authorize")
     .queryParam("client_id", kakaoId).queryParam("response_type", "code")
     .queryParam("redirect_uri", callbackUrl(provider))
     .queryParam("state", state).build().encode().toUriString();
  }
  return redirect(url);
 }

 @GetMapping("/callback/{provider}")
 public ResponseEntity<Void> callback(@PathVariable String provider,
    @RequestParam(required = false) String code,
    @RequestParam(required = false) String state,
    HttpServletRequest request, HttpServletResponse response) {
  HttpSession session = request.getSession(false);
  if (session == null) return redirect("/?social=error");
  State issued = (State) session.getAttribute(STATE_KEY);
  session.removeAttribute(STATE_KEY);
  if (issued == null || !issued.provider().equals(provider) || state == null
      || !issued.value().equals(state) || System.currentTimeMillis() - issued.createdAt() > STATE_LIFETIME_MS
      || code == null || code.isBlank() || !enabled(provider)) return redirect("/?social=error");
  try {
   Pending identity = retrieveIdentity(provider, code);
   var linked = users.findBySocialProviderAndSocialId(identity.provider(), identity.subject());
   if (linked.isPresent()) {
    User user = linked.get();
    if (!"ACTIVE".equals(user.getStatus())) return redirect("/?social=error");
    login(user, request, response);
    return redirect("/?social=success");
   }
   session.setAttribute(PENDING_KEY, identity);
   return redirect("/?social=consent");
  } catch (RestClientException | IllegalArgumentException exception) {
   return redirect("/?social=error");
  }
 }

 @GetMapping("/pending")
 public Object pending(HttpServletRequest request) {
  Pending value = pendingSession(request);
  return Map.of("provider", value.provider(), "name", value.name(),
     "email", value.email() == null ? "" : value.email());
 }

 @PostMapping("/cancel")
 public void cancel(HttpServletRequest request) {
  HttpSession session = request.getSession(false);
  if (session != null) session.removeAttribute(PENDING_KEY);
 }

 @Transactional
 @PostMapping("/complete")
 public User complete(@RequestBody Consent consent, HttpServletRequest request, HttpServletResponse response) {
  if (!consent.termsAccepted() || !consent.privacyAccepted())
   throw new FieldError("terms", "서비스 이용약관과 개인정보 수집·이용에 모두 동의해주세요.");
  Pending pending = pendingSession(request);
  User user = users.findBySocialProviderAndSocialId(pending.provider(), pending.subject()).orElseGet(() -> {
   User created = new User();
   created.setSocialProvider(pending.provider());
   created.setSocialId(pending.subject());
   String username;
   do { username = pending.provider() + "_" + UUID.randomUUID().toString().replace("-", "").substring(0, 18); }
   while (users.findByUsername(username).isPresent());
   created.setUsername(username);
   created.setPassword(encoder.encode(randomToken()));
   created.setName(pending.name().isBlank() ? ("kakao".equals(pending.provider()) ? "카카오 회원" : "구글 회원") : pending.name());
   if (pending.emailVerified() && pending.email() != null
       && users.findByEmail(pending.email()).isEmpty()) {
    created.setEmail(pending.email());
    created.setEmailVerified(true);
   }
   created.setTermsAcceptedAt(LocalDateTime.now());
   created.setPrivacyAcceptedAt(LocalDateTime.now());
   return users.saveAndFlush(created);
  });
  if (!"ACTIVE".equals(user.getStatus())) throw new FieldError("auth", "사용할 수 없는 계정입니다.", 403);
  request.getSession().removeAttribute(PENDING_KEY);
  login(user, request, response);
  return user;
 }

 private Pending pendingSession(HttpServletRequest request) {
  HttpSession session = request.getSession(false);
  Pending pending = session == null ? null : (Pending) session.getAttribute(PENDING_KEY);
  if (pending == null || System.currentTimeMillis() - pending.createdAt() > CONSENT_LIFETIME_MS)
   throw new FieldError("auth", "간편 로그인 인증이 만료됐습니다. 다시 시도해주세요.", 401);
  return pending;
 }

 @SuppressWarnings("unchecked")
 private Pending retrieveIdentity(String provider, String code) {
  var form = new LinkedMultiValueMap<String, String>();
  form.add("grant_type", "authorization_code");
  form.add("code", code);
  form.add("redirect_uri", callbackUrl(provider));
  form.add("client_id", "google".equals(provider) ? googleId : kakaoId);
  if ("google".equals(provider)) form.add("client_secret", googleSecret);
  else if (!kakaoSecret.isBlank()) form.add("client_secret", kakaoSecret);
  String tokenUrl = "google".equals(provider) ? "https://oauth2.googleapis.com/token" : "https://kauth.kakao.com/oauth/token";
  Map<String, Object> token = http.post().uri(tokenUrl)
    .contentType(MediaType.APPLICATION_FORM_URLENCODED).body(form).retrieve().body(Map.class);
  if (token == null || !(token.get("access_token") instanceof String accessToken) || accessToken.isBlank())
   throw new IllegalArgumentException("OAuth token missing");
  String identityUrl = "google".equals(provider)
    ? "https://openidconnect.googleapis.com/v1/userinfo" : "https://kapi.kakao.com/v2/user/me";
  Map<String, Object> profile = http.get().uri(identityUrl)
    .header(HttpHeaders.AUTHORIZATION, "Bearer " + accessToken).retrieve().body(Map.class);
  if (profile == null) throw new IllegalArgumentException("OAuth identity missing");
  String subject = String.valueOf(profile.get("google".equals(provider) ? "sub" : "id"));
  if (subject.isBlank() || "null".equals(subject) || subject.length() > 128)
   throw new IllegalArgumentException("OAuth subject missing");
  String email = null;
  boolean verified = false;
  String name = "";
  if ("google".equals(provider)) {
   verified = Boolean.TRUE.equals(profile.get("email_verified"));
   if (verified && profile.get("email") instanceof String e) email = email(e);
   if (profile.get("name") instanceof String n) name = n;
  } else {
   if (profile.get("kakao_account") instanceof Map<?, ?> account) {
    verified = Boolean.TRUE.equals(account.get("is_email_verified"));
    if (verified && account.get("email") instanceof String e) email = email(e);
    if (account.get("profile") instanceof Map<?, ?> p && p.get("nickname") instanceof String n) name = n;
   }
   if (name.isBlank() && profile.get("properties") instanceof Map<?, ?> properties
       && properties.get("nickname") instanceof String n) name = n;
  }
  name = name.strip();
  if (name.length() > 50) name = name.substring(0, 50);
  return new Pending(provider, subject, name, email, verified, System.currentTimeMillis());
 }

 private static String email(String value) {
  String normalized = value.trim().toLowerCase(Locale.ROOT);
  return normalized.isBlank() || normalized.length() > 255 ? null : normalized;
 }

 private void login(User user, HttpServletRequest request, HttpServletResponse response) {
  request.getSession(true);
  request.changeSessionId();
  var context = SecurityContextHolder.createEmptyContext();
  context.setAuthentication(new UsernamePasswordAuthenticationToken(user.getId().toString(), null,
    List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole()))));
  SecurityContextHolder.setContext(context);
  contexts.saveContext(context, request, response);
 }
}
