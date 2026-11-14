package com.campus.link.config;
import com.campus.link.repo.UserRepository;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.security.core.context.SecurityContextHolder;
import java.io.IOException;
/** Revoked accounts cannot continue using previously opened authenticated sessions. */
public class ActiveAccountFilter extends OncePerRequestFilter {
 private final UserRepository users;
 public ActiveAccountFilter(UserRepository users){this.users=users;}
 @Override protected void doFilterInternal(HttpServletRequest q,HttpServletResponse s,FilterChain chain)throws ServletException,IOException{
  var a=SecurityContextHolder.getContext().getAuthentication();
  if(a!=null&&a.isAuthenticated()&&a.getName().matches("[0-9]+")&&!users.findById(Long.valueOf(a.getName())).map(u->"ACTIVE".equals(u.getStatus())).orElse(false)){
   SecurityContextHolder.clearContext();if(q.getSession(false)!=null)q.getSession(false).invalidate();s.setStatus(401);s.setContentType("application/json;charset=UTF-8");s.getWriter().write("{\"error\":\"사용할 수 없는 계정입니다.\"}");return;
  }chain.doFilter(q,s);
 }
}
