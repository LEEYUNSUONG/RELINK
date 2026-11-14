package com.campus.link.controller;
import com.campus.link.entity.*; import com.campus.link.repo.*; import com.campus.link.service.*; import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*; import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional; import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import jakarta.persistence.EntityManager; import jakarta.persistence.LockModeType; import jakarta.validation.Valid; import jakarta.validation.constraints.*;
import java.util.*; import java.time.*; import static com.campus.link.controller.ApiErrors.FieldError;
@RestController @RequestMapping("/api") @RequiredArgsConstructor public class CommunityController {
 private final CommunityService service; private final UserRepository users; private final ProductRepository products; private final LostItemRepository lost;
 private final BookmarkRepository bookmarks; private final ChatRoomRepository rooms; private final ChatMessageRepository messages; private final BlockedUserRepository blocks;
 private final InquiryRepository inquiries; private final SupportArticleRepository articles; private final OpportunityRepository activities; private final TeamRepository teams; private final TeamMemberRepository members;
 private final ReportRepository reports; private final ReviewRepository reviews; private final SearchLogRepository searches; private final EntityManager em; private final ClaimService claims; private final ChatRoomPostRepository roomPosts; private final ChatRoomExitRepository roomExits; private final ChatAppointmentRepository appointments;
 Long uid(Authentication a){return service.user(a).getId();}
 void own(Long owner,Authentication a){if(!owner.equals(uid(a)))throw new FieldError("id","작성자만 변경할 수 있습니다.",403);}
 <T> T required(Optional<T> x){return x.orElseThrow(()->new FieldError("id","항목을 찾을 수 없습니다.",404));}
 public record ProductInput(@NotBlank @Size(max=100) String title,@NotBlank @Size(max=100) String category,@NotNull @Min(0) @Max(100000000) Integer price,@Size(max=100) String conditionText,@NotBlank @Size(max=3000) String description,@Pattern(regexp="^$|^/api/uploads/[a-f0-9-]{36}\\.jpg$") String imageUrl,@Size(max=5) List<@NotBlank @Pattern(regexp="^/api/uploads/[a-f0-9-]{36}\\.jpg$") String> imageUrls,@Size(max=50) String sizeText,Boolean shipping,Boolean directTrade,Boolean shippingIncluded,@Min(0) @Max(1000000) Integer shippingFee,@Min(0) @Max(1000000) Integer cuShippingFee,@Min(0) @Max(1000000) Integer gsShippingFee,@Size(max=100) String meetingPlace){}
 @PostMapping("/products") public Product addProduct(@Valid @RequestBody ProductInput b,Authentication a){var p=new Product();p.setSellerId(uid(a));fill(p,b);return products.save(p);}
 @GetMapping("/market-codes") public Object marketCodes(){return MarketCatalog.CATEGORIES;}
 void fill(Product p,ProductInput b){
  boolean shipping=Boolean.TRUE.equals(b.shipping),direct=b.directTrade==null?!shipping:b.directTrade;
  if(!shipping&&!direct)throw new FieldError("tradeMethod","거래 방법을 하나 이상 선택해주세요.");
  boolean included=shipping&&Boolean.TRUE.equals(b.shippingIncluded);
  if(shipping&&!included&&b.shippingFee==null&&b.cuShippingFee==null&&b.gsShippingFee==null)throw new FieldError("shippingFee","가능한 배송 방법의 금액을 하나 이상 입력해주세요.");
  if(Boolean.TRUE.equals(b.directTrade)&&(b.meetingPlace==null||b.meetingPlace.isBlank()))throw new FieldError("meetingPlace","직거래 장소를 입력해주세요.");
  p.setTitle(b.title);p.setCategory(b.category);p.setPrice(b.price);p.setConditionText(b.conditionText);p.setDescription(b.description);p.setImageUrls(new ArrayList<>(b.imageUrls==null?(b.imageUrl==null||b.imageUrl.isBlank()?List.of():List.of(b.imageUrl)):b.imageUrls));p.setImageUrl(p.getImageUrls().isEmpty()?null:p.getImageUrls().get(0));p.setSizeText(b.sizeText);
  boolean legacy=b.shipping==null&&b.directTrade==null;
  p.setShipping(legacy?null:shipping);p.setDirectTrade(legacy?null:direct);p.setShippingIncluded(included);p.setMeetingPlace(direct?b.meetingPlace:null);
  p.setShippingFee(shipping&&!included?b.shippingFee:null);p.setCuShippingFee(shipping&&!included?b.cuShippingFee:null);p.setGsShippingFee(shipping&&!included?b.gsShippingFee:null);
 }

 @PutMapping("/products/{id}") public Product editProduct(@PathVariable Long id,@Valid @RequestBody ProductInput b,Authentication a){var p=required(products.findById(id));own(p.getSellerId(),a);fill(p,b);return products.save(p);}
 @DeleteMapping("/products/{id}") public void deleteProduct(@PathVariable Long id,Authentication a){var p=required(products.findById(id));own(p.getSellerId(),a);p.setStatus("DELETED");products.save(p);}
 @GetMapping("/products/{id}") public Object product(@PathVariable Long id){var p=required(products.findById(id));if("DELETED".equals(p.getStatus()))throw new FieldError("id","삭제된 상품입니다.",404);return Map.of("product",p,"sellerName",service.name(p.getSellerId()),"reviews",reviews.findAll().stream().filter(r->r.getTargetUserId().equals(p.getSellerId())).toList());}
 public record Trade(@NotNull Long buyerId){}
 @PostMapping("/products/{id}/complete") @Transactional public Product complete(@PathVariable Long id,@Valid @RequestBody Trade b,Authentication a){var p=em.find(Product.class,id,LockModeType.PESSIMISTIC_WRITE);if(p==null)throw new FieldError("id","상품을 찾을 수 없습니다.",404);own(p.getSellerId(),a);if(!"SELLING".equals(p.getStatus())&&!"RESERVED".equals(p.getStatus()))throw new FieldError("id","판매 중이거나 예약 중인 상품만 거래 완료할 수 있어요.",409);boolean chatted=rooms.findAll().stream().anyMatch(r->r.getKind().equals("PRODUCT")&&r.getTargetId().equals(id)&&(r.getFirstUser().equals(b.buyerId)||r.getSecondUser().equals(b.buyerId)));if(!chatted||b.buyerId.equals(uid(a)))throw new FieldError("buyerId","채팅한 구매자를 선택해주세요.");p.setBuyerId(b.buyerId);p.setStatus("SOLD");service.notify(b.buyerId,"PRODUCT","거래가 완료됐어요. 후기를 남겨주세요.","/market/"+id);return products.save(p);}
 public record ReviewInput(@Min(1) @Max(5) int rating,@NotBlank @Size(max=1000) String content){}
 public record ProductStatus(@NotBlank @Pattern(regexp="SELLING|RESERVED") String status){}
 /** 판매중 ↔ 예약중 (판매완료 goes through /complete with the buyer). */
 @PutMapping("/products/{id}/status") public Product productStatus(@PathVariable Long id,@Valid @RequestBody ProductStatus b,Authentication a){var p=required(products.findById(id));own(p.getSellerId(),a);if("SOLD".equals(p.getStatus())||"DELETED".equals(p.getStatus()))throw new FieldError("status","판매 완료되었거나 삭제된 상품이에요.",409);p.setStatus(b.status);return products.save(p);}
 @PostMapping("/products/{id}/reviews") public Review review(@PathVariable Long id,@Valid @RequestBody ReviewInput b,Authentication a){var p=required(products.findById(id));if(!"SOLD".equals(p.getStatus())||!uid(a).equals(p.getBuyerId()))throw new FieldError("id","거래 완료된 구매자만 후기를 남길 수 있어요.",403);if(reviews.findAll().stream().anyMatch(x->x.getProductId().equals(id)&&x.getReviewerId().equals(uid(a))))throw new FieldError("id","이미 후기를 작성했어요.",409);var r=new Review();r.setProductId(id);r.setReviewerId(uid(a));r.setTargetUserId(p.getSellerId());r.setRating(b.rating);r.setContent(b.content);return reviews.save(r);}
 public record Save(@Pattern(regexp="PRODUCT|CART|ACTIVITY") @NotBlank String kind,@NotNull Long targetId){}
 @GetMapping("/bookmarks") public Object bookmarks(Authentication a){return bookmarks.findAll().stream().filter(b->b.getUserId().equals(uid(a))).toList();}
 @PostMapping("/bookmarks") public Bookmark bookmark(@Valid @RequestBody Save b,Authentication a){if(b.kind.equals("ACTIVITY"))required(activities.findById(b.targetId));else required(products.findById(b.targetId));var old=bookmarks.findAll().stream().filter(x->x.getUserId().equals(uid(a))&&x.getKind().equals(b.kind)&&x.getTargetId().equals(b.targetId)).findFirst();if(old.isPresent())return old.get();var s=new Bookmark();s.setUserId(uid(a));s.setKind(b.kind);s.setTargetId(b.targetId);return bookmarks.save(s);}
 @DeleteMapping("/bookmarks/{id}") public void removeBookmark(@PathVariable Long id,Authentication a){var b=required(bookmarks.findById(id));own(b.getUserId(),a);bookmarks.delete(b);}
 public record RoomInput(@NotBlank @Pattern(regexp="PRODUCT|LOST") String kind,@NotNull Long targetId){}
 private void linkPost(Long roomId,String kind,Long targetId){if(!roomPosts.existsByRoomIdAndKindAndTargetId(roomId,kind,targetId)){var p=new ChatRoomPost();p.setRoomId(roomId);p.setKind(kind);p.setTargetId(targetId);roomPosts.save(p);}}
 private ChatRoom consolidate(Long first,Long second){
  var pair=rooms.findAll().stream().filter(r->r.getFirstUser().equals(first)&&r.getSecondUser().equals(second)).sorted(Comparator.comparing(ChatRoom::getId)).toList();
  if(pair.isEmpty())return null;
  var canonical=pair.get(0);
  linkPost(canonical.getId(),canonical.getKind(),canonical.getTargetId());
  for(int i=1;i<pair.size();i++){
   var duplicate=pair.get(i);
   linkPost(canonical.getId(),duplicate.getKind(),duplicate.getTargetId());
   for(var p:roomPosts.findAll().stream().filter(x->x.getRoomId().equals(duplicate.getId())).toList()){
    linkPost(canonical.getId(),p.getKind(),p.getTargetId());roomPosts.delete(p);
   }
   for(var m:messages.findAll().stream().filter(x->x.getRoomId().equals(duplicate.getId())).toList()){m.setRoomId(canonical.getId());messages.save(m);}
   for(var ap:appointments.findAll().stream().filter(x->x.getRoomId().equals(duplicate.getId())).toList()){ap.setRoomId(canonical.getId());appointments.save(ap);}
   for(var ex:roomExits.findAll().stream().filter(x->x.getRoomId().equals(duplicate.getId())).toList()){
    var existing=roomExits.findByRoomIdAndUserId(canonical.getId(),ex.getUserId());
    if(existing.isPresent()){if(ex.getHiddenAt()!=null&&(existing.get().getHiddenAt()==null||ex.getHiddenAt().isAfter(existing.get().getHiddenAt())))existing.get().setHiddenAt(ex.getHiddenAt());roomExits.save(existing.get());roomExits.delete(ex);}
    else{ex.setRoomId(canonical.getId());roomExits.save(ex);}
   }
   if(duplicate.getUpdatedAt()!=null&&(canonical.getUpdatedAt()==null||duplicate.getUpdatedAt().isAfter(canonical.getUpdatedAt())))canonical.setUpdatedAt(duplicate.getUpdatedAt());
   rooms.delete(duplicate);
  }
  rooms.save(canonical);return canonical;
 }
 @PostMapping("/rooms") @Transactional public synchronized ChatRoom room(@Valid @RequestBody RoomInput b,Authentication a){Long me=uid(a),other=b.kind.equals("PRODUCT")?required(products.findById(b.targetId)).getSellerId():required(lost.findById(b.targetId)).getUserId();
  // A found item's finder can be contacted only after they approve the ownership check.
  if(b.kind.equals("LOST")&&!me.equals(other)&&"FOUND".equals(required(lost.findById(b.targetId)).getType())&&!claims.approved(b.targetId,me))throw new FieldError("id","소유 확인을 통과해야 습득자와 채팅할 수 있어요.",403);
  if(me.equals(other))throw new FieldError("id","자신과 채팅할 수 없습니다.");required(users.findById(other));if(service.blocked(me,other))throw new FieldError("id","차단된 사용자와 채팅할 수 없습니다.",403);
  Long first=Math.min(me,other),second=Math.max(me,other);var r=consolidate(first,second);
  if(r==null){r=new ChatRoom();r.setFirstUser(first);r.setSecondUser(second);r.setKind(b.kind);r.setTargetId(b.targetId);r=rooms.save(r);}
  linkPost(r.getId(),b.kind,b.targetId);roomExits.findByRoomIdAndUserId(r.getId(),me).ifPresent(roomExits::delete);return r;
 }
 ChatRoom roomFor(Long id,Authentication a){var r=required(rooms.findById(id));if(!r.getFirstUser().equals(uid(a))&&!r.getSecondUser().equals(uid(a)))throw new FieldError("id","참여자만 채팅을 볼 수 있습니다.",403);return r;}
 Long other(ChatRoom r,Long me){return r.getFirstUser().equals(me)?r.getSecondUser():r.getFirstUser();}
 private Map<String,Object> postCard(ChatRoomPost p,Long viewerId){var out=new HashMap<String,Object>();out.put("kind",p.getKind());out.put("targetId",p.getTargetId());
  if("PRODUCT".equals(p.getKind()))products.findById(p.getTargetId()).ifPresent(x->{out.put("title",x.getTitle());out.put("imageUrl",x.getImageUrl());out.put("status",x.getStatus());});
  else lost.findById(p.getTargetId()).ifPresent(raw->{var x=claims.view(raw,viewerId);out.put("title",x.getTitle());out.put("imageUrl",x.visibleImageUrl());out.put("status",x.getStatus());});
  return out;
 }
 @GetMapping("/rooms") @Transactional public Object rooms(Authentication a){Long me=uid(a);var all=rooms.findAll();var pairs=new LinkedHashSet<String>();for(var r:all)if(r.getFirstUser().equals(me)||r.getSecondUser().equals(me))pairs.add(r.getFirstUser()+":"+r.getSecondUser());var result=new ArrayList<Map<String,Object>>();
  for(String key:pairs){var bits=key.split(":");var r=consolidate(Long.valueOf(bits[0]),Long.valueOf(bits[1]));if(r==null)continue;Long recipient=other(r,me);
   var exit=roomExits.findByRoomIdAndUserId(r.getId(),me);if(exit.isPresent()){var hiddenAt=exit.get().getHiddenAt();boolean incoming=messages.findAll().stream().anyMatch(m->m.getRoomId().equals(r.getId())&&m.getSenderId().equals(recipient)&&m.getSentAt()!=null&&(hiddenAt==null||m.getSentAt().isAfter(hiddenAt)));if(!incoming)continue;roomExits.delete(exit.get());}
   long unread=messages.findByRoomIdAndDeletedFalseOrderBySentAtAsc(r.getId()).stream().filter(m->m.getReceiverId().equals(me)&&!m.isReadFlag()).count();var cards=roomPosts.findByRoomIdOrderByLinkedAtDesc(r.getId()).stream().map(p->postCard(p,me)).toList();var row=new HashMap<String,Object>();row.put("room",r);row.put("otherId",recipient);row.put("otherName",service.name(recipient));row.put("unread",unread);row.put("posts",cards);result.add(row);
  }
  result.sort((x,y)->{ChatRoom rx=(ChatRoom)x.get("room"),ry=(ChatRoom)y.get("room");return Comparator.nullsLast(Comparator.<LocalDateTime>reverseOrder()).compare(rx.getUpdatedAt(),ry.getUpdatedAt());});return result;
 }
 @PostMapping("/rooms/{id}/leave") public void leaveRoom(@PathVariable Long id,Authentication a){var r=roomFor(id,a);var ex=roomExits.findByRoomIdAndUserId(id,uid(a)).orElseGet(ChatRoomExit::new);ex.setRoomId(id);ex.setUserId(uid(a));ex.setHiddenAt(LocalDateTime.now());roomExits.save(ex);}
 @GetMapping("/rooms/{id}/messages") @Transactional public Object messages(@PathVariable Long id,Authentication a){roomFor(id,a);var list=messages.findByRoomIdAndDeletedFalseOrderBySentAtAsc(id);Long me=uid(a);var senders=list.stream().filter(m->m.getReceiverId().equals(me)&&!m.isReadFlag()).map(ChatMessage::getSenderId).distinct().toList();list.stream().filter(m->m.getReceiverId().equals(me)).forEach(m->m.setReadFlag(true));senders.forEach(service::event);return list;}
 public record Message(String text,String type,String imageUrl){}
 @PostMapping("/rooms/{id}/messages") public ChatMessage message(@PathVariable Long id,@RequestBody Message b,Authentication a){var r=roomFor(id,a);Long sender=uid(a),recipient=other(r,sender);if(service.blocked(sender,recipient))throw new FieldError("text","차단된 사용자와 채팅할 수 없습니다.",403);
  String type=b.type()==null||b.type().isBlank()?"TEXT":b.type();if(!type.equals("TEXT")&&!type.equals("IMAGE"))throw new FieldError("type","지원하지 않는 메시지 형식입니다.");
  if(type.equals("TEXT")&&(b.text()==null||b.text().isBlank()||b.text().length()>2000))throw new FieldError("text","메시지를 입력해주세요. (최대 2000자)");
  if(type.equals("IMAGE")&&(b.imageUrl()==null||!b.imageUrl().matches("^/api/uploads/[a-f0-9-]{36}\\.jpg$")))throw new FieldError("imageUrl","사진을 다시 선택해주세요.");
  var m=new ChatMessage();m.setRoomId(id);m.setSenderId(sender);m.setReceiverId(recipient);m.setMessage(type.equals("TEXT")?b.text().trim():"");m.setMessageType(type);m.setImageUrl(type.equals("IMAGE")?b.imageUrl():null);messages.save(m);r.setUpdatedAt(LocalDateTime.now());rooms.save(r);
  roomExits.findByRoomIdAndUserId(id,recipient).ifPresent(roomExits::delete);service.notify(recipient,"CHAT",service.name(sender)+"님의 새 메시지","/chat/"+id);service.event(recipient);service.event(sender);return m;
 }
 @DeleteMapping("/messages/{id}") public void deleteMessage(@PathVariable Long id,Authentication a){var m=required(messages.findById(id));own(m.getSenderId(),a);m.setDeleted(true);m.setMessage("삭제된 메시지");m.setImageUrl(null);messages.save(m);service.event(m.getReceiverId());}
 public record AppointmentInput(@NotNull LocalDate date,@NotNull LocalTime time,@Size(max=200) String place){}
 @GetMapping("/rooms/{id}/appointments") public Object roomAppointments(@PathVariable Long id,Authentication a){roomFor(id,a);return appointments.findByRoomIdOrderByCreatedAtAsc(id);}
 @PostMapping("/rooms/{id}/appointments") public ChatAppointment proposeAppointment(@PathVariable Long id,@Valid @RequestBody AppointmentInput b,Authentication a){var r=roomFor(id,a);if(service.blocked(uid(a),other(r,uid(a))))throw new FieldError("id","차단된 사용자와 약속을 만들 수 없습니다.",403);if(!LocalDateTime.of(b.date(),b.time()).isAfter(LocalDateTime.now(ZoneId.of("Asia/Seoul"))))throw new FieldError("date","현재보다 이후의 날짜와 시간을 선택해주세요.");var ap=new ChatAppointment();ap.setRoomId(id);ap.setProposerId(uid(a));ap.setMeetingDate(b.date());ap.setMeetingTime(b.time());ap.setPlace(b.place()==null||b.place().isBlank()?null:b.place().trim());ap.setStatus("PENDING");var saved=appointments.save(ap);r.setUpdatedAt(LocalDateTime.now());rooms.save(r);service.notify(other(r,uid(a)),"CHAT",service.name(uid(a))+"님이 만남 약속을 제안했어요.","/chat/"+id);service.event(other(r,uid(a)));service.event(uid(a));return saved;}
 public record AppointmentDecision(@NotBlank @Pattern(regexp="ACCEPTED|REJECTED") String status){}
 @PutMapping("/appointments/{id}") public ChatAppointment decideAppointment(@PathVariable Long id,@Valid @RequestBody AppointmentDecision b,Authentication a){var ap=required(appointments.findById(id));var r=roomFor(ap.getRoomId(),a);if(ap.getProposerId().equals(uid(a)))throw new FieldError("id","약속을 제안한 사람은 상대방의 응답을 기다려주세요.",403);if(!"PENDING".equals(ap.getStatus()))throw new FieldError("id","이미 응답한 약속입니다.",409);ap.setStatus(b.status());ap.setUpdatedAt(LocalDateTime.now());var saved=appointments.save(ap);service.notify(other(r,uid(a)),"CHAT","만남 약속에 응답했어요.","/chat/"+r.getId());service.event(other(r,uid(a)));service.event(uid(a));return saved;}
 @DeleteMapping("/appointments/{id}") public void cancelAppointment(@PathVariable Long id,Authentication a){var ap=required(appointments.findById(id));var r=roomFor(ap.getRoomId(),a);if(!ap.getProposerId().equals(uid(a)))throw new FieldError("id","약속을 제안한 사람만 취소할 수 있습니다.",403);if(!"PENDING".equals(ap.getStatus()))throw new FieldError("id","대기 중인 약속만 취소할 수 있습니다.",409);ap.setStatus("CANCELLED");ap.setUpdatedAt(LocalDateTime.now());appointments.save(ap);service.event(other(r,uid(a)));service.event(uid(a));}
 @GetMapping(value="/events",produces="text/event-stream") public SseEmitter events(Authentication a){return service.subscribe(uid(a));}
 @GetMapping("/blocks") public Object blocks(Authentication a){return blocks.findAll().stream().filter(x->x.getUserId().equals(uid(a))).map(x->Map.of("id",x.getId(),"userId",x.getBlockedId(),"name",service.name(x.getBlockedId()))).toList();}
 @PostMapping("/blocks/{id}") public void block(@PathVariable Long id,Authentication a){required(users.findById(id));if(id.equals(uid(a)))throw new FieldError("id","본인을 차단할 수 없습니다.");if(blocks.findAll().stream().anyMatch(b->b.getUserId().equals(uid(a))&&b.getBlockedId().equals(id)))return;var b=new BlockedUser();b.setUserId(uid(a));b.setBlockedId(id);blocks.save(b);}
 @DeleteMapping("/blocks/{id}") public void unblock(@PathVariable Long id,Authentication a){var b=required(blocks.findById(id));own(b.getUserId(),a);blocks.delete(b);}
 public record InquiryInput(@NotBlank @Size(max=100) String title,@NotBlank @Size(max=4000) String content){}
 @PostMapping("/inquiries") public Inquiry inquiry(@Valid @RequestBody InquiryInput b,Authentication a){var i=new Inquiry();i.setUserId(uid(a));i.setTitle(b.title);i.setContent(b.content);return inquiries.save(i);}
 @GetMapping("/inquiries") public Object inquiries(Authentication a){return inquiries.findAll().stream().filter(i->i.getUserId().equals(uid(a))).sorted(Comparator.comparing(Inquiry::getCreatedAt).reversed()).toList();}
 @GetMapping("/support") public Object support(){return articles.findAll();}
 @GetMapping("/admin/inquiries") public Object allInquiries(Authentication a){service.admin(a);return inquiries.findAll();}
 public record Answer(@NotBlank @Size(max=4000) String answer){}
 @PutMapping("/admin/inquiries/{id}") public Inquiry answer(@PathVariable Long id,@Valid @RequestBody Answer b,Authentication a){service.admin(a);var i=required(inquiries.findById(id));i.setAnswer(b.answer);i.setStatus("ANSWERED");service.notify(i.getUserId(),"SYSTEM","문의 답변이 등록됐어요.","/inquiries");return inquiries.save(i);}
 public record ArticleInput(@NotBlank @Pattern(regexp="NOTICE|FAQ") String kind,@NotBlank @Size(max=100) String title,@NotBlank @Size(max=6000) String content){}
 @PostMapping("/admin/support") public SupportArticle article(@Valid @RequestBody ArticleInput b,Authentication a){service.admin(a);var x=new SupportArticle();x.setKind(b.kind);x.setTitle(b.title);x.setContent(b.content);return articles.save(x);}
 @DeleteMapping("/admin/support/{id}") public void deleteArticle(@PathVariable Long id,Authentication a){service.admin(a);articles.deleteById(id);}
 public record ReportInput(@NotBlank @Pattern(regexp="PRODUCT|LOST|USER") String targetType,@NotNull Long targetId,@NotBlank @Size(max=1000) String reason){}
 @PostMapping("/reports") public Report report(@Valid @RequestBody ReportInput b,Authentication a){var r=new Report();r.setReporterId(uid(a));r.setTargetType(b.targetType);r.setTargetId(b.targetId);r.setReason(b.reason);return reports.save(r);}
 @GetMapping("/admin/reports") public Object reports(Authentication a){service.admin(a);return reports.findAll();}
 public record Status(@NotBlank @Pattern(regexp="PENDING|RESOLVED|DISMISSED") String status){}
 @PutMapping("/admin/reports/{id}") public Report reportStatus(@PathVariable Long id,@Valid @RequestBody Status b,Authentication a){service.admin(a);var r=required(reports.findById(id));r.setStatus(b.status);return reports.save(r);}
 public record ActivityInput(@NotBlank @Size(max=100) String title,@NotBlank @Pattern(regexp="공모전|대외활동|이벤트") String type,@NotBlank @Size(max=100) String field,@Size(max=100) String subfield,@NotBlank @Size(max=3000) String summary,@NotNull LocalDate deadline,@Size(max=100) String target,@Size(max=100) String relatedDepartment,@Size(max=100) String region,@Size(max=255) String skills,@Size(max=100) String host,@Pattern(regexp="^$|^https://[^\\s]+$") String sourceUrl,@Pattern(regexp="^$|^/api/uploads/[a-f0-9-]{36}\\.jpg$") String imageUrl){}
 @PostMapping("/admin/opportunities") public Opportunity activity(@Valid @RequestBody ActivityInput b,Authentication a){service.admin(a);var o=new Opportunity();o.setTitle(b.title);o.setType(b.type);o.setField(b.field);o.setSubfield(b.subfield);o.setSummary(b.summary);o.setDeadline(b.deadline);o.setTarget(b.target);o.setRelatedDepartment(b.relatedDepartment);o.setRegion(b.region);o.setSkills(b.skills);o.setHost(b.host);o.setSourceUrl(b.sourceUrl);o.setImageUrl(b.imageUrl);o.setCountry("KR");activities.save(o);for(var u:users.findByStatus("ACTIVE"))if(u.getInterests()!=null&&Arrays.stream(u.getInterests().split(",")).anyMatch(s->!s.isBlank()&&(b.summary+" "+b.title+" "+b.skills).contains(s.trim())))service.notify(u.getId(),"ACTIVITY","관심 분야의 새 활동: "+o.getTitle(),"/opps/"+o.getId());return o;}
 @DeleteMapping("/admin/opportunities/{id}") public void deleteActivity(@PathVariable Long id,Authentication a){service.admin(a);activities.deleteById(id);}
 @GetMapping("/teams/{id}/applicants") public Object applicants(@PathVariable Long id,Authentication a){var t=required(teams.findById(id));own(t.getLeaderId(),a);return members.findAll().stream().filter(m->m.getTeamId().equals(id)).map(m->Map.of("application",m,"name",service.name(m.getUserId()))).toList();}
 public record Decision(@NotBlank @Pattern(regexp="ACCEPTED|REJECTED") String status){}
 @PutMapping("/team-members/{id}") @Transactional public TeamMember decide(@PathVariable Long id,@Valid @RequestBody Decision b,Authentication a){var m=required(members.findById(id));var t=em.find(Team.class,m.getTeamId(),LockModeType.PESSIMISTIC_WRITE);own(t.getLeaderId(),a);if(!m.getStatus().equals("PENDING"))throw new FieldError("status","이미 처리된 지원입니다.",409);long accepted=members.findAll().stream().filter(x->x.getTeamId().equals(t.getId())&&x.getStatus().equals("ACCEPTED")).count();if(b.status.equals("ACCEPTED")&&accepted>=t.getRecruitCount())throw new FieldError("status","모집 인원이 찼습니다.",409);m.setStatus(b.status);service.notify(m.getUserId(),"TEAM",t.getTitle()+" 지원 결과: "+(b.status.equals("ACCEPTED")?"승인":"거절"),"/teams/"+t.getId());return members.save(m);}
 @GetMapping("/applications") public Object applications(Authentication a){return members.findAll().stream().filter(m->m.getUserId().equals(uid(a))).toList();}
 @DeleteMapping("/team-members/{id}") public void cancelApplication(@PathVariable Long id,Authentication a){var m=required(members.findById(id));own(m.getUserId(),a);members.delete(m);}
 @PostMapping("/teams/{id}/close") public Team close(@PathVariable Long id,Authentication a){var t=required(teams.findById(id));own(t.getLeaderId(),a);t.setStatus("CLOSED");return teams.save(t);}
 public record Preferences(boolean notifyChat,boolean notifyMatch,boolean notifyActivity){}
 @PutMapping("/preferences") public User preferences(@RequestBody Preferences b,Authentication a){var u=service.user(a);u.setNotifyChat(b.notifyChat);u.setNotifyMatch(b.notifyMatch);u.setNotifyActivity(b.notifyActivity);return users.save(u);}
 public record Keyword(@NotBlank @Size(max=50) String keyword){}
 @PostMapping("/search-log") public void search(@Valid @RequestBody Keyword b){var s=new SearchLog();s.setKeyword(b.keyword.trim().toLowerCase(Locale.ROOT));searches.save(s);}
 @GetMapping("/popular-keywords") public Object keywords(){var counts=new HashMap<String,Long>();searches.findAll().stream().filter(s->s.getSearchDay().equals(LocalDate.now(ZoneId.of("Asia/Seoul")))).forEach(s->counts.merge(s.getKeyword(),1L,Long::sum));return counts.entrySet().stream().sorted(Map.Entry.<String,Long>comparingByValue().reversed()).limit(8).map(e->Map.of("keyword",e.getKey(),"count",e.getValue())).toList();}
}
