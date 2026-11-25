package com.campus.link.config;
import org.springframework.context.annotation.*; import org.springframework.beans.factory.annotation.Value; import org.springframework.boot.CommandLineRunner; import com.campus.link.repo.*; import com.campus.link.entity.*; import lombok.RequiredArgsConstructor;
@Configuration @RequiredArgsConstructor public class AdminBootstrap {
 private final UserRepository users; private final SupportArticleRepository articles;
 @Bean CommandLineRunner bootstrap(@Value("${app.admin.username:}") String name){return args->{if(!name.isBlank())users.findByUsername(name).ifPresent(u->{u.setRole("ADMIN");users.save(u);});if(articles.count()==0){var n=new SupportArticle();n.setKind("NOTICE");n.setTitle("Campus Link 이용 안내");n.setContent("우리 캠퍼스에서 물건을 나누고, 분실물을 찾고, 새로운 활동을 만나보세요.");articles.save(n);var q=new SupportArticle();q.setKind("FAQ");q.setTitle("대학교를 설정하지 않아도 가입할 수 있나요?");q.setContent("네. 가입 후 프로필에서 학교와 학과를 선택할 수 있어요.");articles.save(q);}};}
}
