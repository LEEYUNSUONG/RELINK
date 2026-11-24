package com.campus.link.config;
import org.springframework.context.annotation.*;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
@Configuration public class SecurityConfig {
 @Bean org.springframework.security.core.userdetails.UserDetailsService noDefaultUser(){return username->{throw new org.springframework.security.core.userdetails.UsernameNotFoundException("Not available");};}
 @Bean BCryptPasswordEncoder encoder(){return new BCryptPasswordEncoder();}
 @Bean SecurityContextRepository contextRepository(){return new HttpSessionSecurityContextRepository();}
 @Bean SecurityFilterChain chain(HttpSecurity h,SecurityContextRepository repository,com.campus.link.repo.UserRepository users)throws Exception{
  h.securityContext(c->c.securityContextRepository(repository))
   .authorizeHttpRequests(a->a
    .requestMatchers("/api/csrf","/api/health","/api/auth/signup","/api/auth/login","/api/auth/email-code","/api/auth/reset-password","/api/auth/find-id","/api/auth/social/**","/api/search-log").permitAll()
    .requestMatchers(HttpMethod.GET,"/api/market-codes","/api/codes","/api/lost","/api/lost/*","/api/products","/api/opportunities","/api/opportunities/*/registration-preview","/api/opportunities/*/poster","/api/teams","/api/uploads/*","/api/products/*","/api/support","/api/popular-keywords","/api/public-config").permitAll()
    .requestMatchers("/api/admin/**").hasRole("ADMIN").requestMatchers("/api/**").authenticated().anyRequest().permitAll())
   .exceptionHandling(e->e.authenticationEntryPoint((q,s,x)->{s.setStatus(401);s.setContentType("application/json;charset=UTF-8");s.getWriter().write("{\"error\":\"로그인이 필요합니다.\"}");})
    .accessDeniedHandler((q,s,x)->{s.setStatus(403);s.setContentType("application/json;charset=UTF-8");s.getWriter().write("{\"error\":\"권한이 없거나 보안 토큰이 만료되었습니다. 새로고침해주세요.\"}");}))
   .logout(l->l.logoutUrl("/api/auth/logout").logoutSuccessHandler((q,s,a)->s.setStatus(204)));
  h.addFilterAfter(new ActiveAccountFilter(users),org.springframework.security.web.context.SecurityContextHolderFilter.class);
  return h.build();
 }
}
