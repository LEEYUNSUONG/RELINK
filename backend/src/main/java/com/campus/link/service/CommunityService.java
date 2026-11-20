package com.campus.link.service;
import com.campus.link.entity.*; import com.campus.link.repo.*; import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service; import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.transaction.annotation.Transactional; import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.springframework.security.core.Authentication; import java.util.*; import java.util.concurrent.*; import java.time.*;
import static com.campus.link.controller.ApiErrors.FieldError;
@Service @RequiredArgsConstructor public class CommunityService {
 private final UserRepository users; private final BlockedUserRepository blocks; private final NotificationRepository notices;
 private final BookmarkRepository bookmarks; private final OpportunityRepository activities;
 private final Map<Long,CopyOnWriteArrayList<SseEmitter>> streams=new ConcurrentHashMap<>();
 public User user(Authentication a){if(a==null||"anonymousUser".equals(a.getName()))throw new FieldError("auth","로그인이 필요합니다.",401);var u=users.findById(Long.valueOf(a.getName())).orElseThrow();if(!"ACTIVE".equals(u.getStatus()))throw new FieldError("auth","사용할 수 없는 계정입니다.",401);return u;}
 public void admin(Authentication a){if(!"ADMIN".equals(user(a).getRole()))throw new FieldError("auth","관리자 권한이 필요합니다.",403);}
 public String name(Long id){return users.findById(id).map(User::getName).orElse("알 수 없음");}
 public boolean blocked(Long a,Long b){return blocks.findAll().stream().anyMatch(x->x.getUserId().equals(a)&&x.getBlockedId().equals(b)||x.getUserId().equals(b)&&x.getBlockedId().equals(a));}
 public SseEmitter subscribe(Long id){var e=new SseEmitter(25*60*1000L);streams.computeIfAbsent(id,k->new CopyOnWriteArrayList<>()).add(e);Runnable remove=()->{var s=streams.get(id);if(s!=null)s.remove(e);};e.onCompletion(remove);e.onTimeout(remove);e.onError(x->remove.run());try{e.send(SseEmitter.event().name("ready").data("ok"));}catch(Exception x){remove.run();}return e;}
 public void event(Long id){for(var e:streams.getOrDefault(id,new CopyOnWriteArrayList<>()))try{e.send(SseEmitter.event().name("update").data("refresh"));}catch(Exception x){e.complete();}}
 public void activityNotices(Opportunity o,List<User> users){for(var u:users)if(u.getInterests()!=null&&Arrays.stream(u.getInterests().split("[,，]")).map(String::trim).filter(x->!x.isBlank()).anyMatch(x->(o.getTitle()+" "+o.getSummary()+" "+o.getSkills()+" "+o.getField()).toLowerCase(Locale.ROOT).contains(x.toLowerCase(Locale.ROOT))))notify(u.getId(),"ACTIVITY","관심 분야의 새 활동: "+o.getTitle(),"/opps/"+o.getId());}
 public void notify(Long id,String type,String title,String link){notify(id,type,title,null,link);}
 public void notify(Long id,String type,String title,String body,String link){var u=users.findById(id).orElse(null);if(u==null)return;if(type.equals("CHAT")&&!u.isNotifyChat()||type.equals("LOST_MATCH")&&!u.isNotifyMatch()||type.equals("ACTIVITY")&&!u.isNotifyActivity())return;var n=new Notification();n.setUserId(id);n.setType(type);n.setTitle(title);n.setBody(body);n.setLink(link);notices.save(n);event(id);}
 @Scheduled(fixedDelay=3600000) @Transactional public void deadlineNotices(){var today=LocalDate.now(ZoneId.of("Asia/Seoul"));for(var b:bookmarks.findAll())if(b.getKind().equals("ACTIVITY")&&!b.isDeadlineNotified())activities.findById(b.getTargetId()).filter(o->o.getDeadline()!=null&&!o.getDeadline().isBefore(today)&&!o.getDeadline().isAfter(today.plusDays(3))).ifPresent(o->{notify(b.getUserId(),"ACTIVITY",o.getTitle()+" 마감이 다가와요.","/opps/"+o.getId());b.setDeadlineNotified(true);bookmarks.save(b);});}
}
