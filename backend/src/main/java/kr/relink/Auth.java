package kr.relink;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.security.SecureRandom;
import java.util.*;

@RestController
@RequestMapping("/api/auth")
public class Auth {
    static final String USER = "relink.user";
    static final String CSRF = "relink.csrf";
    private final JdbcTemplate db;
    private final String dummyHash = Passwords.hash("no-account-dummy-password");
    Auth(JdbcTemplate db) { this.db = db; }
    public record Signup(@NotBlank @Email @Size(max=254) String email,
                         @NotBlank @Size(max=80) String displayName,
                         @NotNull @Size(min=10,max=128) String password) {}
    public record Login(@NotBlank @Email @Size(max=254) String email,
                        @NotNull @Size(min=1,max=128) String password) {}
    static long user(HttpSession session) {
        Object id = session.getAttribute(USER);
        if (!(id instanceof Long)) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"로그인이 필요합니다.");
        return (Long) id;
    }
    static String token(HttpSession session) {
        if (session.getAttribute(CSRF) == null) {
            byte[] bytes = new byte[32]; new SecureRandom().nextBytes(bytes);
            session.setAttribute(CSRF,Base64.getUrlEncoder().withoutPadding().encodeToString(bytes));
        }
        return session.getAttribute(CSRF).toString();
    }
    @GetMapping("/csrf") public Map<String,String> csrf(HttpSession session) { return Map.of("token",token(session)); }
    @PostMapping("/signup") @ResponseStatus(HttpStatus.CREATED)
    public Map<String,Object> signup(@Valid @RequestBody Signup input,HttpServletRequest request) {
        String email = input.email().strip().toLowerCase(Locale.ROOT);
        try {
            db.update("INSERT INTO users(email,display_name,password_hash) VALUES(?,?,?)", email,input.displayName().strip(),Passwords.hash(input.password()));
        } catch (org.springframework.dao.DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,"이미 가입된 이메일입니다.");
        }
        long id = db.queryForObject("SELECT id FROM users WHERE email=?",Long.class,email);
        establish(request,id);
        return me(request.getSession());
    }
    @PostMapping("/login") public Map<String,Object> login(@Valid @RequestBody Login input,HttpServletRequest request) {
        var rows = db.queryForList("SELECT id,password_hash FROM users WHERE email=?",input.email().strip().toLowerCase(Locale.ROOT));
        String hash = rows.isEmpty() ? dummyHash : rows.getFirst().get("password_hash").toString();
        boolean valid = Passwords.matches(input.password(),hash);
        if (rows.isEmpty() || !valid) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED,"이메일 또는 비밀번호를 확인하세요.");
        establish(request,((Number)rows.getFirst().get("id")).longValue());
        return me(request.getSession());
    }
    private void establish(HttpServletRequest request,long id) {
        request.getSession(); request.changeSessionId();
        request.getSession().setAttribute(USER,id);
        request.getSession().removeAttribute(CSRF);
        token(request.getSession());
    }
    @GetMapping("/me") public Map<String,Object> me(HttpSession session) {
        return db.queryForMap("SELECT id,email,display_name FROM users WHERE id=?",user(session));
    }
    @PostMapping("/logout") @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(HttpSession session) { session.invalidate(); }
}
