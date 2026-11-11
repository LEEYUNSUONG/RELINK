package com.campus.link.controller;
import com.campus.link.entity.*; import com.campus.link.repo.*; import com.campus.link.service.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import jakarta.persistence.EntityManager; import jakarta.persistence.LockModeType;
import jakarta.validation.Valid; import jakarta.validation.constraints.*;
import java.time.LocalDateTime; import java.util.*;
import static com.campus.link.controller.ApiErrors.FieldError;

/** Ownership check before a found item's photo and chat are opened. */
@RestController @RequestMapping("/api") @RequiredArgsConstructor public class ClaimController {
 private final ClaimRequestRepository claims; private final LostItemRepository items; private final MatchResultRepository matches;
 private final ClaimService service; private final CommunityService community; private final EntityManager em; private final PlatformTransactionManager transactions;

 public record ClaimInput(@NotBlank(message="답변을 입력해주세요.") @Size(max=1000) String answer){}

 Long me(Authentication a){return community.user(a).getId();}
 LostItem found(Long id){var i=items.findById(id).orElseThrow(()->new FieldError("id","게시글을 찾을 수 없습니다.",404));if(!"FOUND".equals(i.getType())||"DELETED".equals(i.getStatus()))throw new FieldError("id","습득물 게시글에만 소유 확인을 요청할 수 있어요.",404);return i;}

 /** Finder: every claim with evidence. Claimant: only their own claims and remaining attempts. */
 @GetMapping("/lost/{id}/claims") public Map<String,Object> list(@PathVariable Long id,Authentication a){
  Long me=me(a);var item=found(id);boolean owner=me.equals(item.getUserId());
  var list=owner?claims.findByLostItemIdOrderByIdDesc(id):claims.findByLostItemIdAndClaimantIdOrderByIdDesc(id,me);
  var out=new ArrayList<Map<String,Object>>();
  for(var c:list){
   var row=new LinkedHashMap<String,Object>();
   row.put("id",c.getId());row.put("status",c.getStatus());row.put("finderConfirmed",c.getFinderConfirmedAt()!=null);row.put("claimantConfirmed",c.getClaimantConfirmedAt()!=null);row.put("createdAt",c.getCreatedAt());row.put("decidedAt",c.getDecidedAt());row.put("answer",c.getAnswer());
   if(owner){
    row.put("claimantId",c.getClaimantId());row.put("claimantName",community.name(c.getClaimantId()));row.put("aiScore",c.getAiScore());
    if(c.getClaimantPostId()!=null)items.findById(c.getClaimantPostId()).ifPresent(p->{
     var post=new LinkedHashMap<String,Object>();post.put("id",p.getId());post.put("title",p.getTitle());post.put("createdAt",p.getCreatedAt());
     // A lost post written before the found item existed could not have copied it: strongest evidence.
     post.put("postedBeforeFound",p.getCreatedAt()!=null&&item.getCreatedAt()!=null&&p.getCreatedAt().isBefore(item.getCreatedAt()));
     matches.findByLostIdAndFoundId(p.getId(),id).ifPresent(m->post.put("matchScore",m.getTotalScore()));
     row.put("claimantPost",post);
    });
   }
   out.add(row);
  }
  long rejected=owner?0:list.stream().filter(c->"REJECTED".equals(c.getStatus())).count();
  var body=new LinkedHashMap<String,Object>();
  body.put("owner",owner);body.put("question",question(item));body.put("claims",out);
  body.put("remainingAttempts",owner?null:Math.max(0,ClaimService.MAX_ATTEMPTS-rejected));
  return body;
 }
 String question(LostItem i){return i.getVerificationQuestion()==null||i.getVerificationQuestion().isBlank()?ClaimService.DEFAULT_QUESTION:i.getVerificationQuestion();}

 @PostMapping("/lost/{id}/claims") public Map<String,Object> claim(@PathVariable Long id,@Valid @RequestBody ClaimInput b,Authentication a){
  Long me=me(a);var item=found(id);
  if(me.equals(item.getUserId()))throw new FieldError("answer","본인이 등록한 습득물입니다.",403);
  if(!"ACTIVE".equals(item.getStatus()))throw new FieldError("answer","이미 주인을 찾은 습득물입니다.",409);
  if(community.blocked(me,item.getUserId()))throw new FieldError("answer","차단된 사용자와는 진행할 수 없어요.",403);
  // AI runs outside the transaction so a slow model never holds the row lock.
  Double score=service.similarity(b.answer,item.getHiddenFeatures());
  var mine=items.findAll().stream().filter(p->me.equals(p.getUserId())&&"LOST".equals(p.getType())&&!"DELETED".equals(p.getStatus())&&Objects.equals(p.getCategory(),item.getCategory()))
   .min(Comparator.comparing((LostItem p)->matches.findByLostIdAndFoundId(p.getId(),id).map(m->-m.getTotalScore()).orElse(0.0)).thenComparing(LostItem::getCreatedAt,Comparator.nullsLast(Comparator.naturalOrder())));
  var saved=new TransactionTemplate(transactions).execute(tx->{
   em.find(LostItem.class,id,LockModeType.PESSIMISTIC_WRITE); // serialize claims on one item
   var previous=claims.findByLostItemIdAndClaimantIdOrderByIdDesc(id,me);
   if(previous.stream().anyMatch(c->"PENDING".equals(c.getStatus())))throw new FieldError("answer","이미 확인을 기다리는 요청이 있어요.",409);
   if(previous.stream().anyMatch(c->"APPROVED".equals(c.getStatus())))throw new FieldError("answer","이미 소유 확인이 승인됐어요.",409);
   if(previous.stream().filter(c->"REJECTED".equals(c.getStatus())).count()>=ClaimService.MAX_ATTEMPTS)throw new FieldError("answer","확인 요청 횟수("+ClaimService.MAX_ATTEMPTS+"회)를 모두 사용했어요.",429);
   var c=new ClaimRequest();c.setLostItemId(id);c.setClaimantId(me);c.setAnswer(b.answer.trim());c.setAiScore(score);mine.ifPresent(p->c.setClaimantPostId(p.getId()));
   return claims.save(c);
  });
  community.notify(item.getUserId(),"CLAIM","내 습득물에 소유 확인 요청이 왔어요 · "+item.getTitle(),"/lost/"+id);
  return Map.of("id",saved.getId(),"status",saved.getStatus());
 }

 /** Both sides press "전달 완료" after meeting; then the item is RETURNED. */
 @PostMapping("/claims/{id}/handover") public Map<String,Object> handover(@PathVariable Long id,Authentication a){
  Long me=me(a);
  var result=new TransactionTemplate(transactions).execute(tx->{
   var claim=claims.findById(id).orElseThrow(()->new FieldError("id","요청을 찾을 수 없습니다.",404));
   var item=em.find(LostItem.class,claim.getLostItemId(),LockModeType.PESSIMISTIC_WRITE);
   if(!"APPROVED".equals(claim.getStatus()))throw new FieldError("id","승인된 소유 확인만 전달 완료할 수 있어요.",409);
   boolean finder=me.equals(item.getUserId()),claimant=me.equals(claim.getClaimantId());
   if(!finder&&!claimant)throw new FieldError("id","거래 당사자만 확인할 수 있어요.",403);
   if(finder&&claim.getFinderConfirmedAt()==null)claim.setFinderConfirmedAt(LocalDateTime.now());
   if(claimant&&claim.getClaimantConfirmedAt()==null)claim.setClaimantConfirmedAt(LocalDateTime.now());
   boolean done=claim.getFinderConfirmedAt()!=null&&claim.getClaimantConfirmedAt()!=null;
   if(done){item.setStatus("RETURNED");if(claim.getClaimantPostId()!=null)items.findById(claim.getClaimantPostId()).filter(p->"MATCHED".equals(p.getStatus())||"ACTIVE".equals(p.getStatus())).ifPresent(p->{p.setStatus("RETURNED");items.save(p);});}
   claims.save(claim);
   return Map.<String,Object>of("claim",claim,"done",done,"other",finder?claim.getClaimantId():item.getUserId(),"itemId",item.getId());
  });
  boolean done=(boolean)result.get("done");
  community.notify((Long)result.get("other"),"CLAIM",done?"물건이 주인에게 돌아갔어요. 반환 완료!":"상대방이 전달 완료를 눌렀어요. 확인해주세요.","/lost/"+result.get("itemId"));
  return Map.of("done",done);
 }

 @PostMapping("/claims/{id}/approve") public Map<String,Object> approve(@PathVariable Long id,Authentication a){return decide(id,a,true);}
 @PostMapping("/claims/{id}/reject") public Map<String,Object> reject(@PathVariable Long id,Authentication a){return decide(id,a,false);}
 Map<String,Object> decide(Long claimId,Authentication a,boolean approve){
  Long me=me(a);
  var c=new TransactionTemplate(transactions).execute(tx->{
   var claim=claims.findById(claimId).orElseThrow(()->new FieldError("id","요청을 찾을 수 없습니다.",404));
   var item=em.find(LostItem.class,claim.getLostItemId(),LockModeType.PESSIMISTIC_WRITE);
   if(item==null||!me.equals(item.getUserId()))throw new FieldError("id","습득물 작성자만 결정할 수 있어요.",403);
   if(!"PENDING".equals(claim.getStatus()))throw new FieldError("id","이미 처리된 요청입니다.",409);
   if(approve&&claims.findByLostItemId(item.getId()).stream().anyMatch(x->"APPROVED".equals(x.getStatus())))throw new FieldError("id","이미 다른 요청을 승인했어요.",409);
   claim.setStatus(approve?"APPROVED":"REJECTED");claim.setDecidedAt(LocalDateTime.now());
   if(approve){
    // 주인 확인됨: both posts leave matching; the pair is recorded as a correct match for accuracy stats.
    item.setStatus("MATCHED");
    if(claim.getClaimantPostId()!=null)items.findById(claim.getClaimantPostId()).filter(p->"ACTIVE".equals(p.getStatus())).ifPresent(p->{p.setStatus("MATCHED");items.save(p);
     matches.findByLostIdAndFoundId(p.getId(),item.getId()).ifPresent(m->{if(m.getFeedback()==null){m.setFeedback("CORRECT");m.setFeedbackAt(LocalDateTime.now());matches.save(m);}});});
   }
   return claims.save(claim);
  });
  community.notify(c.getClaimantId(),"CLAIM",approve?"소유 확인이 승인됐어요. 사진과 채팅이 열렸어요.":"소유 확인이 승인되지 않았어요.","/lost/"+c.getLostItemId());
  return Map.of("id",c.getId(),"status",c.getStatus());
 }
}
