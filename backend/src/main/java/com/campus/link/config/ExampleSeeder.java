package com.campus.link.config;
import com.campus.link.entity.*;import com.campus.link.repo.*;import com.campus.link.service.MatchingService;
import lombok.RequiredArgsConstructor;import org.springframework.boot.CommandLineRunner;import org.springframework.context.annotation.*;import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;import java.time.*; import java.nio.file.*; import java.nio.charset.StandardCharsets; import java.util.*; import java.io.IOException; import org.springframework.core.io.ClassPathResource; import org.springframework.beans.factory.annotation.Value;
@Configuration @ConditionalOnProperty(name="app.examples",havingValue="true") @RequiredArgsConstructor public class ExampleSeeder {
 private final UserRepository users;private final ProductRepository products;private final LostItemRepository lost;private final MatchingService matching;
 @Value("${app.upload-dir}") private String uploadDir;
 @Bean @org.springframework.core.annotation.Order(100) CommandLineRunner examples(){return args->{
  var seller=account("relink_example_seller","예시 판매자");var finder=account("relink_example_finder","예시 습득자");
  product(seller,"자료구조 전공책","도서·문구 / 전공책",12000,"자료구조 영문 전공책입니다. 밑줄이 조금 있고 책 상태는 양호합니다.");
  product(seller,"무선 키보드","디지털·가전 / 주변기기",25000,"숫자 키패드가 있는 무선 키보드입니다. 모든 키가 정상 작동합니다.");
  product(seller,"검정 백팩","의류·잡화 / 가방",15000,"앞주머니가 있는 검정 백팩입니다. 전공책과 노트북을 넣고 다니기 좋습니다.");
  pair(seller,finder,"흰색 무선 이어폰","전자기기","이어폰","흰색","학술정보관","흰색 무선 이어폰과 둥근 충전 케이스");
  pair(seller,finder,"검정 반지갑","의류·잡화","지갑","검정","공학1관","앞면에 작은 로고가 있는 검정 가죽 반지갑");
  pair(seller,finder,"파란 우산","생활용품","우산","파랑","학생복지센터","나무 손잡이가 있는 파란 우산");
 };}
 String photo(String asset,String key)throws IOException{
  String name=UUID.nameUUIDFromBytes(("relink-post-photo-v1/"+key).getBytes(StandardCharsets.UTF_8))+".jpg";
  Path dir=Path.of(uploadDir).toAbsolutePath().normalize();Files.createDirectories(dir);Path target=dir.resolve(name);
  if(!Files.exists(target))try(var input=new ClassPathResource("post-photos/"+asset+".jpg").getInputStream()){Files.copy(input,target);}
  return "/api/uploads/"+name;
 }
 User account(String username,String name){var u=users.findByUsername(username).orElseGet(()->{var x=new User();x.setUsername(username);x.setPassword("!disabled-example");x.setEmail(username+"@example.invalid");x.setNotifyMatch(false);x.setNotifyChat(false);return x;});u.setName(username.endsWith("seller")?"캠퍼스마켓":"캠퍼스 이웃");return users.save(u);}
 void product(User u,String title,String category,int price,String desc)throws IOException{
  var p=products.findAll().stream().filter(x->u.getId().equals(x.getSellerId())&&(title.equals(x.getTitle())||("[예시] "+title).equals(x.getTitle()))).findFirst().orElseGet(Product::new);
  p.setSellerId(u.getId());p.setTitle(title);p.setCategory(category);p.setPrice(price);p.setConditionText("사용감 적음");p.setDescription(desc);p.setDirectTrade(true);p.setShipping(false);p.setMeetingPlace("학술정보관 입구");
  String asset=title.contains("전공책")?"book":title.contains("키보드")?"keyboard":"backpack";
  String url=photo(asset,"PRODUCT/"+title);p.setImageUrl(url);p.setImageUrls(new ArrayList<>(List.of(url)));products.save(p);
 }
 void pair(User owner,User finder,String title,String category,String sub,String color,String building,String desc)throws IOException{
  for(String type:new String[]{"LOST","FOUND"}){User u=type.equals("LOST")?owner:finder;
   var i=lost.findAll().stream().filter(x->u.getId().equals(x.getUserId())&&type.equals(x.getType())&&(title.equals(x.getTitle())||("[예시] "+title).equals(x.getTitle()))).findFirst().orElseGet(LostItem::new);
   boolean changed=i.getId()==null||!title.equals(i.getTitle())||i.getImageUrl()==null;
   i.setUserId(u.getId());i.setType(type);i.setTitle(title);i.setCategory(category);i.setSubcategory(sub);i.setColor(color);i.setBuilding(building);i.setLocation(building+" 1층");
   if(i.getItemDate()==null)i.setItemDate(LocalDate.now(ZoneId.of("Asia/Seoul")).minusDays(type.equals("LOST")?2:1));
   i.setDescription(desc+(type.equals("LOST")?"입니다. 근처에서 잃어버렸습니다. 보신 분은 연락 부탁드립니다.":"입니다. 근처에서 발견해 보관 중입니다. 본인 물건이면 특징을 알려주세요."));
   String asset=title.contains("이어폰")?"earbuds":title.contains("지갑")?"wallet":"umbrella";
   // Separate URLs preserve found-photo privacy even when the matching lost photo is public.
   i.setImageUrl(photo(asset,type+"/"+title));
   if(type.equals("FOUND")){i.setVerificationQuestion("물건에 있는 고유한 특징을 설명해주세요.");i.setHiddenFeatures("습득 장소와 물건의 세부 특징을 확인해주세요.");}
   lost.saveAndFlush(i);if(changed)matching.matchLater(i.getId());
  }
 }
}
