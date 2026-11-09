package kr.relink;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.util.*;

/** Advisory checks only: no post is created or deleted by this endpoint. */
@RestController
@RequestMapping("/api/items")
public class Review {
    private final JdbcTemplate db;
    private final RestClient ai;
    Review(JdbcTemplate db,@Value("${relink.ai-url}") String url) {
        this.db=db;
        var f=new SimpleClientHttpRequestFactory();f.setConnectTimeout(5000);f.setReadTimeout(180000);
        ai=RestClient.builder().baseUrl(url).requestFactory(f).build();
    }
    public record Input(@NotBlank @Size(max=200) String name,
                        @NotNull @Size(max=5000) String description,
                        @Size(max=40) String categoryCode,
                        @Size(max=7000000) String imageBase64) {}
    @PostMapping("/{kind}/review")
    public Object review(@PathVariable String kind,@Valid @RequestBody Input input,HttpSession session) {
        String table=switch(kind){case "lost"->"lost_item";case "found"->"found_item";default->throw new ResponseStatusException(HttpStatus.BAD_REQUEST);};
        var rows=db.queryForList("SELECT id,name,description,image_base64 FROM " + table + " WHERE owner_id=? AND status='ACTIVE' AND (? IS NULL OR category_code=?) ORDER BY id DESC LIMIT 30",Auth.user(session),input.categoryCode(),input.categoryCode());
        var body=new HashMap<String,Object>();body.put("name",input.name());body.put("description",input.description());body.put("image_base64",input.imageBase64());body.put("candidates",rows);
        try { return ai.post().uri("/review").body(body).retrieve().body(Map.class); }
        catch (org.springframework.web.client.HttpClientErrorException.UnprocessableEntity e) {
            // A retry cannot fix this, so do not report it as a temporary outage.
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"사진이나 입력 내용을 처리하지 못했습니다. 16MP 이하의 정상적인 사진인지 확인해주세요.");
        }
        catch (org.springframework.web.client.RestClientException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"AI 사전 확인을 완료하지 못했습니다. 잠시 후 다시 시도하거나 미확인 상태로 등록하세요.");
        }
    }
}
