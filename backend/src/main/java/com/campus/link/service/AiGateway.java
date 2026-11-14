package com.campus.link.service;
import org.springframework.stereotype.Service; import org.springframework.beans.factory.annotation.Value; import org.springframework.web.client.RestClient;
import org.springframework.http.client.SimpleClientHttpRequestFactory; import org.springframework.http.MediaType; import org.springframework.core.io.FileSystemResource; import org.springframework.util.LinkedMultiValueMap;
import com.campus.link.entity.*; import com.campus.link.repo.*; import com.fasterxml.jackson.databind.ObjectMapper; import java.util.*; import java.nio.file.*;
@Service public class AiGateway {
 private final RestClient client; private final boolean enabled; private final Path root; private final ImageEmbeddingRepository cache; private final ObjectMapper json;
 public AiGateway(@Value("${app.ai.enabled:false}") boolean enabled,@Value("${app.ai.url:http://127.0.0.1:8001}") String url,@Value("${app.upload-dir}") String root,ImageEmbeddingRepository cache,ObjectMapper json){this.enabled=enabled;this.root=Path.of(root).toAbsolutePath();this.cache=cache;this.json=json;var f=new SimpleClientHttpRequestFactory();f.setConnectTimeout(2000);f.setReadTimeout(300000);client=RestClient.builder().baseUrl(url).requestFactory(f).build();}
 public boolean enabled(){return enabled;}
 public Map<?,?> health(){if(!enabled)throw new IllegalStateException("AI disabled");return client.get().uri("/health").retrieve().body(Map.class);}

 public static final Map<String,Object> CONFIG=Map.of("name_weight",25,"place_weight",20,"date_weight",20,"category_weight",15,"color_weight",10,"description_weight",10,"max_days",30,"save_threshold",50,"notify_threshold",70);
 private String normal(String s){return s==null?"":s.trim().replaceAll("\\s+","").toLowerCase(Locale.ROOT);}
 private Map<String,Object> place(LostItem item,LostItem other,int missingFloor){
  String location=normal(item.getLocation()),building=normal(item.getBuilding());
  if(building.isBlank())building=location.replaceAll("(?:지하|b)?\\d+층.*$","");
  if(building.isBlank())building=location;
  var matcher=java.util.regex.Pattern.compile("(지하|b)?(\\d+)층").matcher(location);
  int floor=location.equals(normal(other.getLocation()))?0:missingFloor;
  if(matcher.find())floor=Integer.parseInt(matcher.group(2))*(matcher.group(1)==null?1:-1);
  return Map.of("building",building,"floor_no",floor);
 }
 private Map<String,Object> payload(LostItem item,LostItem other,int missingFloor){
  var p=new HashMap<String,Object>();p.put("name",item.getTitle());p.put("description",item.getDescription());
  p.put("category_code",normal(item.getCategory())+"/"+normal(item.getSubcategory()));p.put("color_code",normal(item.getColor()));p.put("occurred_on",item.getItemDate().toString());p.put("place",place(item,other,missingFloor));
  String url=item.getImageUrl();
  if(url!=null&&!url.isBlank()){
   if(!url.matches("/api/uploads/[a-f0-9-]{36}\\.jpg"))throw new IllegalArgumentException("Invalid image path");
   try{p.put("image_base64",Base64.getEncoder().encodeToString(Files.readAllBytes(root.resolve(url.substring(13)))));}catch(java.io.IOException e){p.put("image_base64",null);}
  }
  return p;
 }
 public Map<?,?> compare(LostItem lost,LostItem found){return compare(lost,found,CONFIG);}
 public Map<?,?> compare(LostItem lost,LostItem found,Map<String,Object> config){
  if(!enabled)throw new IllegalStateException("AI disabled");
  return client.post().uri("/compare").body(Map.of("lost",payload(lost,found,-9998),"found",payload(found,lost,-9999),"config",config)).retrieve().body(Map.class);
 }
 /** Zero-shot photo classification against the given English prompts (SigLIP image-text similarity). */
 public Map<?,?> classify(String url,List<String> categoryPrompts,List<String> colorPrompts){
  if(!enabled)throw new IllegalStateException("AI disabled");
  if(url==null||!url.matches("/api/uploads/[a-f0-9-]{36}\\.jpg"))throw new IllegalArgumentException("No image");
  var f=new LinkedMultiValueMap<String,Object>();f.add("image",new FileSystemResource(root.resolve(url.substring(13))));
  try{f.add("labels",json.writeValueAsString(Map.of("categories",categoryPrompts,"colors",colorPrompts)));}catch(Exception e){throw new IllegalStateException(e);}
  return client.post().uri("/classify").contentType(MediaType.MULTIPART_FORM_DATA).body(f).retrieve().body(Map.class);
 }
 public Map<?,?> rank(String query,List<Map<String,Object>> docs){if(!enabled)throw new IllegalStateException("AI disabled");return client.post().uri("/rank").body(Map.of("query",query,"documents",docs)).retrieve().body(Map.class);}
 public double[] vector(String url){if(!enabled)throw new IllegalStateException("AI disabled");if(url==null||!url.matches("/api/uploads/[a-f0-9-]{36}\\.jpg"))throw new IllegalArgumentException("No image");try{var old=cache.findById(url);if(old.isPresent())return json.readValue(old.get().getVectorJson(),double[].class);var f=new LinkedMultiValueMap<String,Object>();f.add("image",new FileSystemResource(root.resolve(url.substring(13))));Map<?,?> body=client.post().uri("/embedding").contentType(MediaType.MULTIPART_FORM_DATA).body(f).retrieve().body(Map.class);var e=new ImageEmbedding();e.setImageUrl(url);e.setModel(String.valueOf(body.get("model")));e.setVectorJson(json.writeValueAsString(body.get("vector")));cache.save(e);return json.readValue(e.getVectorJson(),double[].class);}catch(Exception e){throw new IllegalStateException("AI connection failed",e);}}
 public static double cosine(double[] a,double[] b){if(a.length!=b.length)throw new IllegalArgumentException("Model mismatch");double dot=0,aa=0,bb=0;for(int i=0;i<a.length;i++){dot+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}return aa==0||bb==0?0:dot/Math.sqrt(aa*bb);}
}
