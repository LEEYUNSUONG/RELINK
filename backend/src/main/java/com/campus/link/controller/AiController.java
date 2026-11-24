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
 private final com.campus.link.service.CodeService codes; private final boolean enabled; private final Path directory; private final RestClient client;
 public AiController(@Value("${app.ai.enabled:false}") boolean enabled,@Value("${app.ai.url:http://127.0.0.1:8001}") String url,@Value("${app.upload-dir}") String dir,com.campus.link.service.CodeService codes){
  this.codes=codes;this.enabled=enabled;directory=Path.of(dir).toAbsolutePath();var factory=new SimpleClientHttpRequestFactory();factory.setConnectTimeout(3000);factory.setReadTimeout(120000);client=RestClient.builder().baseUrl(url).requestFactory(factory).build();
 }
 @GetMapping("/status") public Object status(){
  if(!enabled)return Map.of("available",false,"message","AI가 꺼져 있습니다.");
  try {var body=client.get().uri("/health").retrieve().body(Map.class);return Map.of("available",true,"models",body,"message","RELINK AI 준비 완료");}
  catch(Exception e){return Map.of("available",false,"message","AI 모델을 준비하고 있습니다. 잠시 후 다시 시도해주세요.");}
 }
 public record Input(@NotBlank @Pattern(regexp="^/api/uploads/[a-f0-9-]{36}\\.jpg$") String imageUrl,@NotBlank @Size(max=3000) String text){}
 public record ClassifyInput(@NotBlank @Pattern(regexp="^/api/uploads/[a-f0-9-]{36}\\.jpg$") String imageUrl,@Size(max=3) java.util.List<String> imageUrls){}
 @PostMapping("/classify") public Object classify(@Valid @RequestBody ClassifyInput b){return classify(b,false);}
 @PostMapping("/classify-product") public Object classifyProduct(@Valid @RequestBody ClassifyInput b){return classify(b,true);}
 private Object classify(ClassifyInput b,boolean product){
  if(!enabled)return Map.of("available",false,"message","AI 분석이 꺼져 있습니다. 분류와 색상을 직접 선택해주세요.");
  Path image=directory.resolve(b.imageUrl.substring("/api/uploads/".length()));
  if(!Files.isRegularFile(image))throw new ApiErrors.FieldError("imageUrl","사진을 다시 업로드해주세요.");
  var form=new LinkedMultiValueMap<String,Object>();form.add("image",new FileSystemResource(image));
  try{
   form.add("categories",new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(product?com.campus.link.service.MarketCatalog.labels():codes.categoryLabels()));
   form.add("colors",new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(codes.colorLabels()));
   // Model-name candidates are advisory and are enabled only for marketplace products.
   if(product){
    form.add("recommend_models","true");
    if(b.imageUrls()!=null){
     int added=0;
     for(String url:new java.util.LinkedHashSet<>(b.imageUrls())){
      if(url==null||!url.matches("^/api/uploads/[a-f0-9-]{36}\\.jpg$"))throw new ApiErrors.FieldError("imageUrls","유효한 상품 사진을 선택해주세요.");
      if(url.equals(b.imageUrl()))continue;
      if(++added>2)throw new ApiErrors.FieldError("imageUrls","AI 분석 사진은 최대 3장까지 사용할 수 있어요.");
      Path extra=directory.resolve(url.substring("/api/uploads/".length()));
      if(!Files.isRegularFile(extra))throw new ApiErrors.FieldError("imageUrls","상품 사진을 다시 업로드해주세요.");
      form.add("photos",new FileSystemResource(extra));
     }
    }
   }
   return client.post().uri("/classify").contentType(MediaType.MULTIPART_FORM_DATA).body(form).retrieve().body(Map.class);
  }catch(Exception e){throw new ApiErrors.FieldError("imageUrl","AI 자동 입력에 실패했습니다. 다시 분석하거나 분류와 색상을 직접 선택해주세요.",503);}
 }
 @PostMapping("/check") public Object check(@Valid @RequestBody Input b){
  if(!enabled)return Map.of("available",false,"message","사진·설명 분석 기능이 현재 꺼져 있습니다. 물건 등록과 기본 추천은 사용할 수 있어요.");
  Path image=directory.resolve(b.imageUrl.substring("/api/uploads/".length()));if(!Files.isRegularFile(image))throw new ApiErrors.FieldError("imageUrl","사진을 다시 업로드해주세요.");
  var form=new LinkedMultiValueMap<String,Object>();form.add("image",new FileSystemResource(image));form.add("text",b.text);
  try{return client.post().uri("/check").contentType(MediaType.MULTIPART_FORM_DATA).body(form).retrieve().body(Map.class);}catch(Exception e){throw new ApiErrors.FieldError("imageUrl","분석 서버에 연결할 수 없습니다. 잠시 후 다시 시도해주세요.",503);}
 }
}
