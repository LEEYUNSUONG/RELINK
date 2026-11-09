package kr.relink;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;

/**
 * CSRF and the login precheck for writes. Per-item ownership lives in the Api handlers: the raw
 * request URI here is not the path Spring routes on ("/matches;x=1" and "/%6Datches" reach the
 * same handler), so an authorization decision must not be made by parsing it.
 */
@Configuration
public class Access implements WebMvcConfigurer {
    @Override public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(new HandlerInterceptor() {
            @Override public boolean preHandle(HttpServletRequest req,HttpServletResponse res,Object handler) {
                if (java.util.Set.of("GET","HEAD","OPTIONS").contains(req.getMethod())) return true;
                var session = req.getSession(false);
                Object expected = session == null ? null : session.getAttribute(Auth.CSRF);
                String supplied = req.getHeader("X-CSRF-Token");
                if (expected == null || supplied == null || !MessageDigest.isEqual(expected.toString().getBytes(StandardCharsets.UTF_8),supplied.getBytes(StandardCharsets.UTF_8)))
                    throw new ResponseStatusException(HttpStatus.FORBIDDEN,"CSRF 확인 실패. 화면을 새로고침하세요.");
                // Answer 401 before request body validation; the handlers check the session again.
                if (req.getRequestURI().startsWith("/api/items/")) Auth.user(session);
                return true;
            }
        }).addPathPatterns("/api/**");
    }
}
