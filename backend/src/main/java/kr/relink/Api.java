package kr.relink;
import jakarta.validation.Valid;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.constraints.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import java.time.LocalDate;
import java.util.*;
@RestController @RequestMapping("/api")
public class Api {
 private final LostRepository lost; private final FoundRepository found; private final Matching matching;
 Api(LostRepository l,FoundRepository f,Matching m){lost=l;found=f;matching=m;}
 public record Input(@Positive Long ownerId,@NotBlank @Size(max=200) String name,@NotNull @Size(max=5000) String description,@Size(max=40) String categoryCode,@Size(max=40) String placeCode,@Size(max=40) String colorCode,@NotNull @PastOrPresent LocalDate occurredOn,@Size(max=7000000) String imageBase64) {}
 @PostMapping("/items/{kind}") @ResponseStatus(HttpStatus.CREATED)
 public Map<String,Object> create(@PathVariable String kind,@Valid @RequestBody Input r,HttpSession session){
  Item i=switch(kind){case "lost"->new LostItem();case "found"->new FoundItem();default->throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"kind must be lost or found");};
  long owner=Auth.user(session);
  if(r.ownerId()!=null && r.ownerId()!=owner)throw new ResponseStatusException(HttpStatus.FORBIDDEN,"다른 사용자로 등록할 수 없습니다.");
  i.ownerId=owner;i.name=r.name();i.description=r.description();i.categoryCode=r.categoryCode();i.placeCode=r.placeCode();i.colorCode=r.colorCode();i.occurredOn=r.occurredOn();i.imageBase64=r.imageBase64();
  if(i instanceof LostItem l)lost.saveAndFlush(l);else found.saveAndFlush((FoundItem)i);
  // Registration stays durable if model inference fails. Explicit retry endpoint is provided.
  try{return Map.of("id",i.id,"matching",matching.run(kind,i.id));}
  catch(org.springframework.web.client.RestClientException e){return Map.of("id",i.id,"matchingStatus","PENDING","reason","AI unavailable; retry POST /api/items/"+kind+"/"+i.id+"/matches");}
 }
 @GetMapping("/items/{kind}") public List<? extends Item> list(@PathVariable String kind){return switch(kind){case "lost"->lost.findAll();case "found"->found.findAll();default->throw new ResponseStatusException(HttpStatus.BAD_REQUEST);};}
 @PostMapping("/items/{kind}/{id}/matches") public Object run(@PathVariable String kind,@PathVariable long id){return matching.run(kind,id);}
 @GetMapping("/items/{kind}/{id}/matches") public Object matches(@PathVariable String kind,@PathVariable long id){return matching.results(kind,id);}
 @GetMapping("/codes/{kind}") public Object codes(@PathVariable String kind){return matching.codes(kind);}
 @ExceptionHandler(org.springframework.dao.DataIntegrityViolationException.class) @ResponseStatus(HttpStatus.BAD_REQUEST)
 public Map<String,String> integrity(){return Map.of("error","사용자 또는 카테고리·장소·색상 코드가 올바른지 확인하세요.");}
}
