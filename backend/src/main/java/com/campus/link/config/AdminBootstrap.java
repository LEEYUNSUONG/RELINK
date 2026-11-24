package com.campus.link.config;

import com.campus.link.entity.SupportArticle;
import com.campus.link.repo.SupportArticleRepository;
import com.campus.link.repo.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Configuration
@RequiredArgsConstructor
public class AdminBootstrap {
 private final UserRepository users;
 private final SupportArticleRepository articles;

 // Preserve administrator-written articles and add only missing built-in FAQs.
 private static final List<String[]> DEFAULT_FAQS = List.of(
  new String[]{"대학교나 학과를 설정하지 않아도 가입할 수 있나요?", "네. 학교와 학과는 선택사항이에요. 회원가입 후 프로필·설정에서 입력하거나 변경할 수 있어요."},
  new String[]{"중고거래 상품을 등록한 뒤 수정하거나 삭제할 수 있나요?", "네. 본인이 등록한 상품의 상세 화면에서 수정하거나 삭제할 수 있어요. 거래 전에 가격과 상품 상태를 다시 확인해주세요."},
  new String[]{"AI가 추천한 상품 카테고리나 모델이 틀렸어요.", "AI 추천은 참고용이에요. 판매자가 카테고리·모델 후보를 직접 바꾸거나 상품명을 수정할 수 있어요. 사진만으로 정확한 모델이 보장되지는 않아요."},
  new String[]{"분실물 신고할 때 지도 좌표를 꼭 선택해야 하나요?", "아니요. 장소를 선택하거나 지도에서 좌표를 지정할 수 있어요. 위치를 모른다면 '분실 장소를 모르겠어요'를 선택해 신고할 수 있어요."},
  new String[]{"분실물 자동 매칭은 어떻게 계산하나요?", "물건명·날짜·분류·색상·특징 등을 비교해요. 지도 좌표가 둘 다 있으면 거리에 따라 장소 점수 최대 20점을 적용하고, 장소 세부사항까지 일치하면 5점을 추가해 총 최대 105점이에요. 매칭 결과는 소유권을 확정하지 않아요."},
  new String[]{"공모전이나 이벤트를 관심 목록에 저장하려면 어떻게 하나요?", "로그인한 후 공고 상세 화면에서 '관심 저장'을 누르세요. 저장한 활동은 관심 목록에서 다시 확인할 수 있어요."},
  new String[]{"팀 모집 글은 어떻게 만들 수 있나요?", "로그인 후 '팀 모집 > 팀 만들기'에서 팀 이름, 소개, 모집 인원, 필요한 역할을 입력해 등록할 수 있어요. 공모전 상세 화면의 '팀 등록'으로 시작하면 해당 공고와 연결돼요."},
  new String[]{"공모전 내용이 실제 안내와 다르거나 문의할 내용이 있어요.", "접수 기간과 자격은 공식 안내에서 다시 확인해주세요. 플랫폼의 공고 정보 오류는 '운영자 문의'로 제보할 수 있지만, 주최기관에 직접 전송되지는 않아요."},
  new String[]{"문의한 내용의 답변은 어디서 볼 수 있나요?", "지원 > 문의 내역에서 접수 상태와 운영자 답변을 확인할 수 있어요."}
 );

 @Bean
 CommandLineRunner bootstrap(@Value("${app.admin.username:}") String name) {
  return args -> {
   if (!name.isBlank()) users.findByUsername(name).ifPresent(user -> {
    user.setRole("ADMIN");
    users.save(user);
   });
   var existing = articles.findAll();
   if (existing.stream().noneMatch(article -> "NOTICE".equals(article.getKind()))) {
    var notice = new SupportArticle();
    notice.setKind("NOTICE");
    notice.setTitle("Campus Link 이용 안내");
    notice.setContent("우리 캠퍼스에서 물건을 나누고, 분실물을 찾고, 새로운 활동을 만나보세요.");
    articles.save(notice);
   }
   Set<String> titles = new HashSet<>();
   existing.stream().filter(article -> "FAQ".equals(article.getKind())).forEach(article -> titles.add(article.getTitle()));
   // The earlier FAQ used a shorter title; keep it without adding a duplicate.
   if (titles.contains("대학교를 설정하지 않아도 가입할 수 있나요?")) {
    titles.add("대학교나 학과를 설정하지 않아도 가입할 수 있나요?");
   }
   for (var faq : DEFAULT_FAQS) {
    if (!titles.add(faq[0])) continue;
    var article = new SupportArticle();
    article.setKind("FAQ");
    article.setTitle(faq[0]);
    article.setContent(faq[1]);
    articles.save(article);
   }
  };
 }
}

