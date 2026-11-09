package kr.relink;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

@Configuration
public class Access implements WebMvcConfigurer {
    private final JdbcTemplate db;
    Access(JdbcTemplate db) { this.db = db; }
    @Override public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override public boolean preHandle(HttpServletRequest req,HttpServletResponse res,Object handler) {
                String path = req.getRequestURI();
                boolean write = !java.util.Set.of("GET","HEAD","OPTIONS").contains(req.getMethod());
                if (write) {
                    var session = req.getSession(false);
                    Object expected = session == null ? null : session.getAttribute(Auth.CSRF);
                    String supplied = req.getHeader("X-CSRF-Token");
                    if (expected == null || supplied == null || !MessageDigest.isEqual(expected.toString().getBytes(StandardCharsets.UTF_8),supplied.getBytes(StandardCharsets.UTF_8)))
                        throw new ResponseStatusException(HttpStatus.FORBIDDEN,"CSRF 확인 실패. 화면을 새로고침하세요.");
                }
                if (path.startsWith("/api/items/") && (write || path.endsWith("/matches"))) {
                    var session = req.getSession(false);
                    if (session == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"로그인이 필요합니다.");
                    long user = Auth.user(session);
                    String[] parts = path.split("/");
                    if (parts.length == 6 && parts[5].equals("matches")) {
                        String table = switch(parts[3]) { case "lost" -> "lost_item"; case "found" -> "found_item"; default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST); };
                        long id; try { id = Long.parseLong(parts[4]); } catch(NumberFormatException e) {throw new ResponseStatusException(HttpStatus.BAD_REQUEST);}
                        var owners = db.queryForList("SELECT owner_id FROM " + table + " WHERE id=?",Long.class,id);
                        if (owners.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
                        if (owners.getFirst() != user) throw new ResponseStatusException(HttpStatus.FORBIDDEN,"본인 게시물의 매칭만 확인할 수 있습니다.");
                    }
                }
                return true;
            }
        }).addPathPatterns("/api/**");
    }
}
