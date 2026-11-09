package com.campus.link.controller;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestClient;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.core.io.FileSystemResource;
import org.springframework.util.LinkedMultiValueMap;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.nio.file.*;
import java.util.Map;
@RestController @RequestMapping("/api/ai") public class AiController {
 private final boolean enabled; private final Path directory; private final RestClient client;
 public AiController(@Value("${app.ai.enabled:false}") boolean enabled,@Value("${app.ai.url:http://127.0.0.1:8001}") String url,@Value("${app.upload-dir}") String dir){
  this.enabled=enabled;directory=Path.of(dir).toAbsolutePath();var factory=new SimpleClientHttpRequestFactory();factory.setConnectTimeout(3000);factory.setReadTimeout(60000);client=RestClient.builder().baseUrl(url).requestFactory(factory).build();
 }
 @GetMapping("/status") public Object status(){
  if(!enabled)return Map.of("available",false,"message","AI가 꺼져 있습니다.");
  try {var body=client.get().uri("/health").retrieve().body(Map.class);return Map.of("available",true,"models",body,"message","RELINK AI 준비 완료");}
  catch(Exception e){return Map.of("available",false,"message","AI 모델을 준비하고 있습니다. 잠시 후 다시 시도해주세요.");}
 }
 public record Input(@NotBlank @Pattern(regexp="^/api/uploads/[a-f0-9-]{36}\\.jpg$") String imageUrl,@NotBlank @Size(max=3000) String text){}
 @PostMapping("/check") public Object check(@Valid @RequestBody Input b){
  if(!enabled)return Map.of("available",false,"message","사진·설명 분석 기능이 현재 꺼져 있습니다. 물건 등록과 기본 추천은 사용할 수 있어요.");
  Path image=directory.resolve(b.imageUrl.substring("/api/uploads/".length()));if(!Files.isRegularFile(image))throw new ApiErrors.FieldError("imageUrl","사진을 다시 업로드해주세요.");
  var form=new LinkedMultiValueMap<String,Object>();form.add("image",new FileSystemResource(image));form.add("text",b.text);
  try{return client.post().uri("/check").contentType(MediaType.MULTIPART_FORM_DATA).body(form).retrieve().body(Map.class);}catch(Exception e){throw new ApiErrors.FieldError("imageUrl","분석 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.",503);}
 }
}
