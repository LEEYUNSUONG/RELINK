package com.campus.link.controller;
import com.campus.link.entity.*; import com.campus.link.repo.*; import com.campus.link.service.*; import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*; import org.springframework.security.core.Authentication; import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.beans.factory.annotation.Value; import jakarta.validation.Valid; import jakarta.validation.constraints.*; import jakarta.servlet.http.HttpServletRequest; import java.util.*;
import static com.campus.link.controller.ApiErrors.FieldError;
@RestController @RequestMapping("/api") @RequiredArgsConstructor public class AccountController {
 private final EmailService emails; private final UserRepository users; private final CommunityService service; private final BCryptPasswordEncoder encoder; private final SocialAuthController social;
 @Value("${app.email.require-verification:false}") boolean verification;
 @Value("${app.email.enabled:false}") boolean mailEnabled;
 @Value("${app.ai.enabled:false}") boolean aiEnabled;
 @Value("${MAPS_EMBED_KEY:}") String mapsKey;
 public record EmailRequest(@NotBlank @Email String email,@Pattern(regexp="VERIFY|RESET|CHANGE|FIND") @NotBlank String purpose){}
 @PostMapping("/auth/email-code") public Object code(@Valid @RequestBody EmailRequest b,Authentication a){if(b.purpose.equals("CHANGE"))service.user(a);emails.send(b.email,b.purpose);return Map.of("message","인증번호를 보냈어요. 10분 안에 입력해주세요.");}
 public record Password(@NotBlank String currentPassword,@Pattern(regexp="[A-Za-z0-9@!#]{7,13}") @NotBlank String password,@NotBlank String passwordConfirm){}
 @PutMapping("/me/password") public void password(@Valid @RequestBody Password b,Authentication a){var u=service.user(a);if(!encoder.matches(b.currentPassword,u.getPassword()))throw new FieldError("currentPassword","현재 비밀번호가 다릅니다.");if(!b.password.equals(b.passwordConfirm))throw new FieldError("passwordConfirm","비밀번호가 일치하지 않습니다.");u.setPassword(encoder.encode(b.password));users.save(u);}
 public record Reset(@Email @NotBlank String email,@NotBlank String code,@NotBlank @Pattern(regexp="[A-Za-z0-9@!#]{7,13}") String password,@NotBlank String passwordConfirm){}
 @PostMapping("/auth/reset-password") public void reset(@Valid @RequestBody Reset b){if(!b.password.equals(b.passwordConfirm))throw new FieldError("passwordConfirm","비밀번호가 일치하지 않습니다.");emails.consume(b.email,"RESET",b.code);var u=users.findByEmail(emails.normalized(b.email)).orElseThrow(()->new FieldError("email","계정을 찾을 수 없습니다."));u.setPassword(encoder.encode(b.password));users.save(u);}
 public record VerifiedEmail(@Email @NotBlank String email,@NotBlank String code){}
 @PutMapping("/me/email") public User email(@Valid @RequestBody VerifiedEmail b,Authentication a){var u=service.user(a);if(users.findByEmail(emails.normalized(b.email)).isPresent())throw new FieldError("email","이미 사용 중인 이메일입니다.");emails.consume(b.email,"CHANGE",b.code);u.setEmail(emails.normalized(b.email));u.setEmailVerified(true);return users.save(u);}
 @PostMapping("/auth/find-id") public Object find(@Valid @RequestBody VerifiedEmail b){emails.consume(b.email,"FIND",b.code);return Map.of("username",users.findByEmail(emails.normalized(b.email)).map(User::getUsername).orElseThrow(()->new FieldError("email","계정을 찾을 수 없습니다.")));}
 public record Withdrawal(String password){}
 @PostMapping("/me/withdraw") public void withdraw(@Valid @RequestBody Withdrawal b,Authentication a,HttpServletRequest q){var u=service.user(a);if(u.getSocialProvider()==null&&(b.password()==null||!encoder.matches(b.password,u.getPassword())))throw new FieldError("password","비밀번호가 다릅니다.");u.setStatus("WITHDRAWN");u.setWithdrawnAt(java.time.LocalDateTime.now());u.setName("탈퇴회원");u.setEmail("withdrawn_"+u.getId()+"@invalid.local");u.setUniversity(null);u.setDepartment(null);u.setInterests(null);u.setPassword(encoder.encode(UUID.randomUUID().toString()));u.setSocialProvider(null);u.setSocialId(null);u.setTermsAcceptedAt(null);u.setPrivacyAcceptedAt(null);users.save(u);if(q.getSession(false)!=null)q.getSession(false).invalidate();}
 @GetMapping("/public-config") public Object config(){return Map.of("emailVerificationRequired",verification,"emailEnabled",mailEnabled,"aiEnabled",aiEnabled,"mapsEmbedKey",mapsKey,"googleLoginEnabled",social.enabled("google"),"kakaoLoginEnabled",social.enabled("kakao"));}
}
