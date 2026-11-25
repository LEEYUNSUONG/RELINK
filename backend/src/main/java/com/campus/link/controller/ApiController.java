package com.campus.link.controller;
import com.campus.link.entity.*; import com.campus.link.repo.*; import com.campus.link.service.*;
import static com.campus.link.controller.ApiErrors.FieldError;
import lombok.RequiredArgsConstructor; import org.springframework.web.bind.annotation.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.core.*; import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository; import org.springframework.security.web.csrf.CsrfToken;
import jakarta.servlet.http.*; import jakarta.validation.Valid; import jakarta.validation.constraints.*;
import org.springframework.transaction.annotation.Transactional;
import java.time.*; import java.util.*;
@RestController @RequestMapping("/api") @RequiredArgsConstructor public class ApiController {
 private final UserRepository users; private final LostItemRepository lost; private final MatchResultRepository matches;
 private final NotificationRepository notices; private final MatchingService matching; private final ClaimService claims; private final CodeService codes;
 private final EmailService emailService; @org.springframework.beans.factory.annotation.Value("${app.email.require-verification:false}") boolean requireEmail; @org.springframework.beans.factory.annotation.Value("${app.email.allowed-domains:}") String allowedDomains; private final BCryptPasswordEncoder encoder; private final SecurityContextRepository contexts;
 private final ProductRepository products; private final OpportunityRepository opps; private final TeamRepository teams; private final TeamMemberRepository members;
 public record Signup(@NotBlank @Pattern(regexp="[A-Za-z0-9]{4,30}",message="아이디는 영문·숫자 4~30자로 입력해주세요.") String username,
 @NotBlank @Pattern(regexp="[A-Za-z0-9@!#]{7,13}",message="비밀번호는 영문·숫자·@!#를 사용해 7~13자로 입력해주세요.") String password,
 @NotBlank String passwordConfirm,@NotBlank @Email(message="이메일 형식을 확인해주세요.") String email,
 @Size(max=50) String name,@Size(max=100) String university,@Size(max=100) String department,@Size(max=500) String interests,String code,boolean termsAccepted,boolean privacyAccepted){}
 public record Login(@NotBlank String username,@NotBlank String password){}
 public record ItemInput(@NotBlank @Pattern(regexp="LOST|FOUND") String type,@NotBlank @Size(max=100) String title,
 @NotBlank @Size(max=100) String category,@Size(max=100) String subcategory,@Size(max=200) String location,@Size(max=100) String building,
 @DecimalMin("-90.0") @DecimalMax("90.0") Double latitude,@DecimalMin("-180.0") @DecimalMax("180.0") Double longitude,@Size(max=200) String locationDetail,
 @NotBlank @Size(max=50) String color,@PastOrPresent(message="오늘 이후 날짜는 선택할 수 없습니다.") LocalDate itemDate,
 @NotBlank @Size(max=3000) String description,@Pattern(regexp="^$|^/api/uploads/[a-f0-9-]+\\.jpg$",message="사진을 다시 업로드해주세요.") String imageUrl,
 @Size(max=1000) String hiddenFeatures,@Size(max=200) String verificationQuestion,
 LocalDate itemDateFrom,@Size(max=2,message="다른 장소 후보는 2곳까지 선택할 수 있어요.") List<@Size(max=100) String> altBuildings,Boolean dateUncertain,Boolean locationUncertain,Boolean anonymous){}
 Long uid(Authentication a){Long id=Long.valueOf(a.getName());if(!users.findById(id).map(u->"ACTIVE".equals(u.getStatus())).orElse(false))throw new FieldError("auth","사용할 수 없는 계정입니다.",401);return id;}
 User account(Authentication a){var u=users.findById(uid(a)).orElseThrow();if(!"ACTIVE".equals(u.getStatus()))throw new FieldError("auth","사용할 수 없는 계정입니다.",401);return u;}
 LostItem item(Long id){return lost.findById(id).orElseThrow(()->new FieldError("id","게시글을 찾을 수 없습니다.",404));}
 void owner(LostItem i,Authentication a){if(!i.getUserId().equals(uid(a)))throw new FieldError("id","작성자만 사용할 수 있습니다.",403);}
 @GetMapping("/health") public Object health(){return Map.of("status","ok");}
 @GetMapping("/csrf") public Object csrf(CsrfToken token){return Map.of("token",token.getToken(),"headerName",token.getHeaderName());}
 @PostMapping("/auth/signup") @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
 public User signup(@Valid @RequestBody Signup b){
  if(!UniversityDirectory.valid(b.university))throw new FieldError("university","등록된 대학교를 검색 목록에서 선택해주세요.");
  if(!b.termsAccepted||!b.privacyAccepted)throw new FieldError("terms","서비스 이용약관과 개인정보 수집·이용에 모두 동의해주세요.");
  if(!b.password.equals(b.passwordConfirm))throw new FieldError("passwordConfirm","비밀번호가 일치하지 않습니다.");
  if(users.findByUsername(b.username).isPresent())throw new FieldError("username","이미 사용 중인 아이디입니다.",409);
  String email=b.email.trim().toLowerCase(Locale.ROOT);if(!allowedDomains.isBlank()&&Arrays.stream(allowedDomains.split(",")).map(String::trim).noneMatch(domain->email.endsWith("@"+domain.toLowerCase(Locale.ROOT))))throw new FieldError("email","가입 가능한 학교 이메일을 입력해주세요.");if(users.findByEmail(email).isPresent())throw new FieldError("email","이미 사용 중인 이메일입니다.",409);
  if(requireEmail)emailService.consume(email,"VERIFY",b.code);var u=new User();u.setEmailVerified(requireEmail);u.setUsername(b.username);u.setPassword(encoder.encode(b.password));u.setEmail(email);u.setName(b.name==null||b.name.isBlank()?b.username:b.name.trim());u.setUniversity(b.university);u.setDepartment(b.department);u.setInterests(b.interests);u.setTermsAcceptedAt(LocalDateTime.now());u.setPrivacyAcceptedAt(LocalDateTime.now());return users.save(u);
 }
 @PostMapping("/auth/login") public User login(@Valid @RequestBody Login b,HttpServletRequest q,HttpServletResponse s){
  var u=users.findByUsername(b.username).orElseThrow(()->new FieldError("username","아이디 또는 비밀번호가 올바르지 않습니다.",401));
  if(!"ACTIVE".equals(u.getStatus())||!encoder.matches(b.password,u.getPassword()))throw new FieldError("password","아이디 또는 비밀번호가 올바르지 않습니다.",401);
  q.getSession();q.changeSessionId();var context=SecurityContextHolder.createEmptyContext();context.setAuthentication(new UsernamePasswordAuthenticationToken(u.getId().toString(),null,List.of(new SimpleGrantedAuthority("ROLE_"+u.getRole()))));SecurityContextHolder.setContext(context);contexts.saveContext(context,q,s);return u;
 }
 @GetMapping("/me") public User me(Authentication a){return account(a);}
 @GetMapping("/universities") public List<String> universities(){return UniversityDirectory.NAMES;}
 public record Profile(@NotBlank @Size(max=50) String name,@Size(max=100) String university,@Size(max=100) String department,@Size(max=500) String interests,@Pattern(regexp="^$|^/api/uploads/[a-f0-9-]{36}\\.jpg$") String profileImage){}
 @PutMapping("/me") public User profile(@Valid @RequestBody Profile p,Authentication a){var u=account(a);if(!UniversityDirectory.valid(p.university))throw new FieldError("university","등록된 대학교를 검색 목록에서 선택해주세요.");u.setName(p.name);u.setUniversity(p.university);u.setDepartment(p.department);u.setInterests(p.interests);u.setProfileImage(p.profileImage);return users.save(u);}
 /** Search (report API 2.2): optional type, category, building, date range and keyword filters. */
 @GetMapping("/lost") public List<LostItem> list(@RequestParam(required=false) String type,@RequestParam(required=false) String category,@RequestParam(required=false) String location,
  @RequestParam(required=false) LocalDate from,@RequestParam(required=false) LocalDate to,@RequestParam(required=false) String q,Authentication a){
  String keyword=q==null?"":q.trim().toLowerCase(Locale.ROOT);
  var visible=claims.view(lost.findAllByOrderByIdDesc().stream().filter(i->!"DELETED".equals(i.getStatus()))
   .filter(i->type==null||type.isBlank()||type.equals(i.getType())).filter(i->category==null||category.isBlank()||category.equals(i.getCategory()))
   .filter(i->location==null||location.isBlank()||location.equals(i.getBuilding())||(i.getLocation()!=null&&i.getLocation().startsWith(location)))
   .filter(i->from==null||(i.getItemDate()!=null&&!i.getItemDate().isBefore(from))).filter(i->to==null||(i.getItemDate()!=null&&!i.getItemDate().isAfter(to)))
   .filter(i->keyword.isEmpty()||(i.getTitle()+" "+i.getDescription()+" "+i.getLocation()).toLowerCase(Locale.ROOT).contains(keyword)).toList(),claims.viewerId(a));
  return visible.stream().map(this::withAuthor).toList();
 }
 @GetMapping("/lost/{id}") public LostItem detail(@PathVariable Long id,Authentication a){var i=item(id);if("DELETED".equals(i.getStatus()))throw new FieldError("id","삭제된 게시글입니다.",404);return withAuthor(claims.view(i,claims.viewerId(a)));}
 private LostItem withAuthor(LostItem i){if(Boolean.TRUE.equals(i.getAnonymous())){i.setAuthorName("익명");i.setAuthorImage("");}else{var author=users.findById(i.getUserId()).orElse(null);i.setAuthorName(author==null?"캠퍼스 사용자":author.getName());i.setAuthorImage(author==null?"":Objects.toString(author.getProfileImage(),""));}return i;}
 @PostMapping("/lost") @ResponseStatus(org.springframework.http.HttpStatus.CREATED)
 public LostItem register(@Valid @RequestBody ItemInput b,Authentication a){
  boolean duplicate=lost.findAll().stream().anyMatch(i->i.getUserId().equals(uid(a))&&i.getType().equals(b.type)&&i.getTitle().equals(b.title)&&Objects.equals(i.getItemDate(),b.itemDate)&&Objects.equals(i.getLocation(),b.location)&&Objects.equals(i.getLatitude(),b.latitude)&&Objects.equals(i.getLongitude(),b.longitude)&&"ACTIVE".equals(i.getStatus()));
  if(duplicate)throw new FieldError("title","같은 물건을 이미 등록했어요. 기존 게시글을 확인해주세요.",409);
  var i=new LostItem();i.setUserId(uid(a));fillItem(i,b);
  i.setMatchingStatus("PENDING");i.setMatchingMessage("비슷한 물건을 찾고 있어요…");
  lost.saveAndFlush(i);i.setViewer("OWNER");withAuthor(i);
  // Matching runs in the background so registration never waits on the AI model.
  matching.matchLater(i.getId());
  return i;
 }
 private void fillItem(LostItem i,ItemInput b){
  boolean du=Boolean.TRUE.equals(b.dateUncertain),lu=Boolean.TRUE.equals(b.locationUncertain);
  if("FOUND".equals(b.type)&&(du||lu))throw new FieldError("itemDate","습득 날짜와 장소는 확인한 정보로 입력해주세요.");
  if(!du&&b.itemDate==null)throw new FieldError("itemDate","날짜를 입력하거나 분실 날짜 모름을 선택해주세요.");
  if((b.latitude==null)!=(b.longitude==null))throw new FieldError("latitude","위도와 경도를 함께 선택해주세요.");
  if(!lu&&(b.location==null||b.location.isBlank())&&b.latitude==null)throw new FieldError("location","장소 또는 지도 좌표를 선택해주세요.");
  if(b.itemDateFrom!=null&&(du||b.itemDate==null))throw new FieldError("itemDateFrom","날짜 모름과 추정 기간은 함께 사용할 수 없습니다.");
  i.setDateUncertain(du);i.setLocationUncertain(lu);

  if(!codes.validCategory(b.category,b.subcategory))throw new FieldError("category","목록에 있는 분류를 선택해주세요.");
  if(!codes.validColor(b.color))throw new FieldError("color","목록에 있는 색상을 선택해주세요.");
  if(b.building!=null&&!b.building.isBlank()&&!codes.validPlace(b.building))throw new FieldError("location","목록에 있는 장소를 선택해주세요.");
  var alts=b.altBuildings==null?List.<String>of():b.altBuildings.stream().filter(x->x!=null&&!x.isBlank()&&!x.equals(b.building)).distinct().toList();
  if(alts.stream().anyMatch(x->!codes.validPlace(x)))throw new FieldError("altBuildings","목록에 있는 장소를 선택해주세요.");
  if(b.itemDateFrom!=null&&(b.itemDateFrom.isAfter(b.itemDate)||b.itemDateFrom.isBefore(b.itemDate.minusDays(30))))throw new FieldError("itemDateFrom","시작일은 분실일 이전 30일 이내로 선택해주세요.");
  i.setItemDateFrom(null);i.setAltBuildings(null);i.setHiddenFeatures(null);i.setVerificationQuestion(null);
  i.setType(b.type);i.setTitle(b.title);i.setCategory(b.category);i.setSubcategory(b.subcategory);i.setLocation(lu?null:(b.location==null||b.location.isBlank()?"지도에서 선택한 위치":b.location));i.setBuilding(lu?null:b.building);i.setLatitude(lu?null:b.latitude);i.setLongitude(lu?null:b.longitude);i.setLocationDetail(lu?null:blank(b.locationDetail));i.setColor(b.color);i.setItemDate(du?null:b.itemDate);i.setDescription(b.description);i.setImageUrl(b.imageUrl);i.setAnonymous(Boolean.TRUE.equals(b.anonymous));
  if("FOUND".equals(b.type)){i.setHiddenFeatures(blank(b.hiddenFeatures));i.setVerificationQuestion(blank(b.verificationQuestion));}
  else{if(b.itemDateFrom!=null&&b.itemDateFrom.isBefore(b.itemDate))i.setItemDateFrom(b.itemDateFrom);if(!alts.isEmpty())i.setAltBuildings(String.join(",",alts));}
 }
 @PutMapping("/lost/{id}") public LostItem edit(@PathVariable Long id,@Valid @RequestBody ItemInput b,Authentication a){
  var i=item(id);owner(i,a);if(!"ACTIVE".equals(i.getStatus()))throw new FieldError("id","진행 중인 게시글만 수정할 수 있습니다.",409);
  if(!i.getType().equals(b.type))throw new FieldError("type","분실/습득 유형은 변경할 수 없습니다.");
  fillItem(i,b);lost.saveAndFlush(i);matching.matchLater(id);i.setViewer("OWNER");return withAuthor(i);
 }
 @DeleteMapping("/lost/{id}") public void deleteLost(@PathVariable Long id,Authentication a){var i=item(id);owner(i,a);i.setStatus("DELETED");lost.save(i);}
 @PostMapping("/lost/{id}/resolve") public LostItem resolve(@PathVariable Long id,Authentication a){var i=item(id);owner(i,a);i.setStatus("RESOLVED");var saved=lost.save(i);saved.setViewer("OWNER");return withAuthor(saved);}
 @GetMapping("/lost/{id}/matches") public Object matches(@PathVariable Long id,Authentication a){var i=item(id);owner(i,a);if(!"ACTIVE".equals(i.getStatus()))return List.of();return matches.findByLostIdOrFoundIdOrderByTotalScoreDesc(id,id).stream().sorted(Comparator.comparingDouble((MatchResult m)->m.getRankingScore()==null?m.getTotalScore():m.getRankingScore()).reversed()).filter(m->"ACTIVE".equals(item(m.getLostId()).getStatus())&&"ACTIVE".equals(item(m.getFoundId()).getStatus())).map(m->{var l=item(m.getLostId());var f=item(m.getFoundId());var row=new LinkedHashMap<String,Object>();row.put("score",m);row.put("item",claims.view(m.getLostId().equals(id)?f:l,uid(a)));
   // Legacy rows from the old rule engine used other weights; explain only current AI/RULE rows.
   if("AI".equals(m.getScoringEngine())||("RULE".equals(m.getScoringEngine())&&m.getWeights()!=null))row.put("explanation",MatchExplainer.explain(m,l,f));
   row.put("canGiveFeedback",l.getUserId().equals(uid(a)));return row;}).toList();}
 static String blank(String s){return s==null||s.isBlank()?null:s.trim();}
 @GetMapping("/notifications") public Object notifications(Authentication a){return notices.findByUserIdOrderByCreatedAtDesc(uid(a));}
 @PostMapping("/lost/{id}/matches") public Object refreshMatches(@PathVariable Long id,Authentication a){var i=item(id);owner(i,a);var summary=matching.match(i);return Map.of("summary",summary,"matches",matches(id,a));}
 @PutMapping("/notifications/{id}/read") public void read(@PathVariable Long id,Authentication a){var n=notices.findById(id).orElseThrow();if(!n.getUserId().equals(uid(a)))throw new FieldError("id","권한이 없습니다.",403);n.setReadFlag(true);notices.save(n);}
 @GetMapping("/products") public Object products(){return products.findAll().stream().filter(p->!"DELETED".equals(p.getStatus())).toList();}
 @GetMapping("/opportunities") public Object opportunities(){return opps.findAllByOrderByDeadlineAsc();}
 @GetMapping("/teams") public Object teams(){return teams.findAllByOrderByIdDesc().stream().map(t->{var leader=users.findById(t.getLeaderId()).orElse(null);t.setLeaderName(Boolean.TRUE.equals(t.getAnonymous())?"익명":leader==null?"캠퍼스 사용자":leader.getName());t.setLeaderImage(Boolean.TRUE.equals(t.getAnonymous())?"":leader==null?"":Objects.toString(leader.getProfileImage(),""));return t;}).toList();}
 public record TeamInput(@NotBlank @Size(max=100) String title,@NotBlank @Size(max=3000) String content,@NotEmpty @Size(max=20) List<@NotBlank @Size(max=50) String> roles,@Min(1) @Max(100) int recruitCount, Long opportunityId, LocalDate deadline,Boolean anonymous){}
 @PostMapping("/teams") public Team team(@Valid @RequestBody TeamInput b,Authentication a){if(b.roles.stream().anyMatch(x->x.contains("|")))throw new FieldError("roles","역할에는 | 문자를 사용할 수 없습니다.");var t=new Team();t.setLeaderId(uid(a));t.setAnonymous(Boolean.TRUE.equals(b.anonymous));t.setLeaderName(t.getAnonymous()?"익명":users.findById(t.getLeaderId()).map(User::getName).orElse("캠퍼스 사용자"));t.setTitle(b.title);t.setContent(b.content);t.setRoles(String.join("|",b.roles.stream().map(String::trim).distinct().toList()));t.setRecruitCount(b.recruitCount);t.setOpportunityId(b.opportunityId);t.setDeadline(b.deadline);return teams.save(t);}
 public record Apply(@NotBlank String role,@Size(max=2000) String introduction){}
 @PostMapping("/teams/{id}/apply") public TeamMember apply(@PathVariable Long id,@Valid @RequestBody Apply b,Authentication a){var t=teams.findById(id).orElseThrow();if(!"RECRUITING".equals(t.getStatus())||(t.getDeadline()!=null&&t.getDeadline().isBefore(LocalDate.now())))throw new FieldError("role","모집이 마감됐습니다.");if(t.getLeaderId().equals(uid(a)))throw new FieldError("role","본인 팀에는 지원할 수 없습니다.");if(!Arrays.asList(t.getRoles().split("\\|" )).contains(b.role))throw new FieldError("role","등록된 모집 역할을 선택해주세요.");if(members.findAll().stream().anyMatch(m->m.getTeamId().equals(id)&&m.getUserId().equals(uid(a))))throw new FieldError("role","이미 지원한 팀입니다.",409);var m=new TeamMember();m.setTeamId(id);m.setUserId(uid(a));m.setSelectedRole(b.role);m.setIntroduction(b.introduction);return members.save(m);}
}


