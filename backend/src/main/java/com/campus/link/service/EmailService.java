package com.campus.link.service;
import com.campus.link.entity.*; import com.campus.link.repo.*; import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service; import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender; import org.springframework.mail.SimpleMailMessage;
import org.springframework.transaction.annotation.Transactional; import java.time.*; import java.util.*; import java.security.*; import java.nio.charset.StandardCharsets;
import static com.campus.link.controller.ApiErrors.FieldError;
@Service @RequiredArgsConstructor public class EmailService {
 private final EmailChallengeRepository challenges; private final JavaMailSender sender;
 @Value("${app.email.enabled:false}") boolean enabled;
 @Value("${app.email.from:noreply@localhost}") String from;
 public String digest(String value){try{return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));}catch(Exception e){throw new IllegalStateException(e);}}
 public String normalized(String s){return s.trim().toLowerCase(Locale.ROOT);}
 public synchronized void send(String email,String purpose){
  if(!enabled)throw new FieldError("email","메일 발송 서버가 설정되지 않았습니다.",503);
  email=normalized(email);final String address=email;
  if(challenges.findAll().stream().anyMatch(c->c.getEmail().equals(address)&&c.getCreatedAt().isAfter(LocalDateTime.now().minusMinutes(1))))throw new FieldError("email","인증번호는 1분 뒤에 다시 요청해주세요.",429);
  String code=String.format("%06d",new SecureRandom().nextInt(1000000));var c=new EmailChallenge();c.setEmail(email);c.setPurpose(purpose);c.setExpiresAt(LocalDateTime.now().plusMinutes(10));c.setDigest(digest(email+purpose+code));
  var mail=new SimpleMailMessage();mail.setFrom(from);mail.setTo(email);mail.setSubject("Campus Link 인증번호");mail.setText("인증번호: "+code+"\n10분 안에 입력해주세요. 요청하지 않았다면 무시해주세요.");
  try{sender.send(mail);challenges.save(c);}catch(Exception e){throw new FieldError("email","메일을 보내지 못했습니다. 발송 설정을 확인해주세요.",503);}
 }
 public synchronized void consume(String email,String purpose,String code){
  String address=normalized(email);var c=challenges.findAll().stream().filter(x->x.getEmail().equals(address)&&x.getPurpose().equals(purpose)).max(Comparator.comparing(EmailChallenge::getCreatedAt)).orElseThrow(()->new FieldError("code","인증번호를 먼저 요청해주세요."));
  if(c.isUsed()||c.getAttempts()>=5||c.getExpiresAt().isBefore(LocalDateTime.now()))throw new FieldError("code","인증번호가 만료됐습니다. 다시 요청해주세요.");
  c.setAttempts(c.getAttempts()+1);challenges.saveAndFlush(c);
  if(code==null||!MessageDigest.isEqual(c.getDigest().getBytes(StandardCharsets.UTF_8),digest(address+purpose+code).getBytes(StandardCharsets.UTF_8)))throw new FieldError("code","인증번호가 일치하지 않습니다.");
  c.setUsed(true);challenges.saveAndFlush(c);
 }
}
