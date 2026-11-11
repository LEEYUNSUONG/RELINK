package com.campus.link.service;
import com.campus.link.entity.*;
import com.campus.link.repo.*;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.*;

/**
 * Category / color / place codes, stored in the team schema tables (categories, colors, locations).
 * On startup the app's codes are inserted if missing; other LOST_FOUND categories and buildings are
 * deactivated (is_active=0), never deleted, because lost_items/found_items/products reference them by id.
 * English prompts for the photo classifier live here, not in the DB.
 */
@Service @RequiredArgsConstructor public class CodeService {
 private static final Logger log=LoggerFactory.getLogger(CodeService.class);
 private final CategoryRepository categories; private final ColorCodeRepository colors; private final LocationRepository locations;
 static final String LOST_FOUND="LOST_FOUND";

 /** {top, sub...}; prompts in PROMPTS. */
 static final String[][] CATEGORIES={
  {"전자기기","휴대폰","노트북","태블릿","이어폰","충전기","기타 전자기기"},
  {"도서·문구","전공책","일반도서","필기구","필통"},
  {"의류·잡화","의류","신발","가방","지갑","모자","액세서리"},
  {"생활용품","텀블러","우산","자취용품","주방용품"},
  {"취미·운동","스포츠","악기","게임"},
  {"기타","학생증","열쇠","기타"}};
 static final Map<String,String> PROMPTS=Map.ofEntries(
  Map.entry("휴대폰","a smartphone"),Map.entry("노트북","a laptop computer"),Map.entry("태블릿","a tablet computer"),Map.entry("이어폰","earphones or a wireless earbuds case"),
  Map.entry("충전기","a phone charger or charging cable"),Map.entry("기타 전자기기","a small electronic gadget"),Map.entry("전공책","a thick university textbook"),Map.entry("일반도서","a book"),
  Map.entry("필기구","a pen or pencil"),Map.entry("필통","a pencil case"),Map.entry("의류","a piece of clothing like a jacket or hoodie"),Map.entry("신발","a pair of shoes"),
  Map.entry("가방","a bag or backpack"),Map.entry("지갑","a wallet"),Map.entry("모자","a cap or hat"),Map.entry("액세서리","an accessory such as a ring, necklace or watch"),
  Map.entry("텀블러","a tumbler or water bottle"),Map.entry("우산","an umbrella"),Map.entry("자취용품","a household item"),Map.entry("주방용품","a kitchen utensil"),
  Map.entry("스포츠","sports equipment such as a ball"),Map.entry("악기","a musical instrument"),Map.entry("게임","a game console or controller"),
  Map.entry("학생증","a student ID card"),Map.entry("열쇠","a set of keys"),Map.entry("기타","an everyday object"));
 /** {name, color_group (team schema groups), English prompt}. */
 static final String[][] COLORS={{"검정","BLACK","black"},{"흰색","WHITE","white"},{"아이보리","WHITE","ivory"},{"회색","GRAY","gray"},{"은색","GRAY","silver"},
  {"네이비","BLUE","navy blue"},{"파랑","BLUE","blue"},{"하늘색","BLUE","sky blue"},{"빨강","RED","red"},{"분홍","PINK","pink"},{"주황","ORANGE","orange"},
  {"노랑","YELLOW","yellow"},{"금색","YELLOW","gold"},{"초록","GREEN","green"},{"갈색","BROWN","brown"},{"베이지","BROWN","beige"},{"보라","PURPLE","purple"},
  {"투명","CLEAR","transparent"},{"기타","ETC","multicolored"}};
 static final String[] PLACES={"산업협력관","공학1관","공학2관","문화1관","문화2관","도의관","식품과학관","운동장","농구장","학생복지센터","창조관","연곡문화센터","대학본관","창의교육센터","학술정보관"};

 @EventListener(ApplicationReadyEvent.class) @Transactional public void seed(){
  int changed=0;
  // Categories (LOST_FOUND only; USED rows belong to 중고거래 and are left alone).
  var rows=new ArrayList<>(categories.findByCategoryTypeOrderBySortOrderAscIdAsc(LOST_FOUND));
  var keep=new HashSet<Long>();
  for(int t=0;t<CATEGORIES.length;t++){
   String topName=CATEGORIES[t][0];int order=t+1;
   var top=rows.stream().filter(c->c.getParentId()==null&&topName.equals(c.getName())).findFirst().orElse(null);
   if(top==null){top=new Category(null,topName,order);rows.add(top=categories.save(top));changed++;}
   if(!top.isActive()||top.getSortOrder()!=order){top.setActive(true);top.setSortOrder(order);categories.save(top);changed++;}
   keep.add(top.getId());
   for(int s=1;s<CATEGORIES[t].length;s++){
    String subName=CATEGORIES[t][s];Long pid=top.getId();int so=s;
    var sub=rows.stream().filter(c->pid.equals(c.getParentId())&&subName.equals(c.getName())).findFirst().orElse(null);
    if(sub==null){sub=categories.save(new Category(pid,subName,so));rows.add(sub);changed++;}
    if(!sub.isActive()||sub.getSortOrder()!=so){sub.setActive(true);sub.setSortOrder(so);categories.save(sub);changed++;}
    keep.add(sub.getId());
   }
  }
  for(var c:rows)if(!keep.contains(c.getId())&&c.isActive()){c.setActive(false);categories.save(c);changed++;}
  // Colors (no is_active column): insert missing; the API lists only the app's colors.
  for(var c:COLORS){var row=colors.findByName(c[0]);if(row.isEmpty()){colors.save(new ColorCode(null,c[0],c[1]));changed++;}}
  // Buildings (depth 1). Other buildings and their floor rows are deactivated.
  var places=new ArrayList<>(locations.findAll());var keepPlace=new HashSet<Long>();
  for(int i=0;i<PLACES.length;i++){
   String name=PLACES[i];int order=i+1;
   var row=places.stream().filter(l->l.getParentId()==null&&name.equals(l.getName())).findFirst().orElse(null);
   if(row==null){row=locations.save(new Location(name,order));places.add(row);changed++;}
   if(!row.isActive()||row.getSortOrder()!=order||row.getDepth()!=1){row.setActive(true);row.setSortOrder(order);row.setDepth(1);locations.save(row);changed++;}
   keepPlace.add(row.getId());
  }
  for(var l:places)if(!keepPlace.contains(l.getId())&&!keepPlace.contains(l.getParentId())&&l.isActive()){l.setActive(false);locations.save(l);changed++;}
  if(changed>0)log.info("Code tables reconciled ({} rows inserted or updated).",changed);
 }

 /** Form options: {categories:[{name,subs:[..]}], colors:[{name,group}], places:[..]}. */
 public Map<String,Object> all(){
  var rows=categories.findByCategoryTypeOrderBySortOrderAscIdAsc(LOST_FOUND).stream().filter(Category::isActive).toList();
  var out=new ArrayList<Map<String,Object>>();
  for(var top:rows)if(top.getParentId()==null)out.add(Map.of("name",top.getName(),"subs",rows.stream().filter(c->top.getId().equals(c.getParentId())).map(Category::getName).toList()));
  var byName=new HashMap<String,ColorCode>();for(var c:colors.findAll())byName.put(c.getName(),c);
  var colorList=Arrays.stream(COLORS).filter(c->byName.containsKey(c[0])).map(c->{var m=new LinkedHashMap<String,Object>();m.put("name",c[0]);m.put("group",byName.get(c[0]).getColorGroup());return m;}).toList();
  return Map.of("categories",out,"colors",colorList,"places",locations.findByDepthOrderBySortOrderAscIdAsc(1).stream().filter(l->l.isActive()&&l.getParentId()==null).map(Location::getName).toList());
 }
 public Map<String,String> colorGroups(){var m=new HashMap<String,String>();for(var c:colors.findAll())if(c.getColorGroup()!=null&&!"ETC".equals(c.getColorGroup()))m.put(c.getName(),c.getColorGroup());return m;}
 public boolean validCategory(String top,String sub){
  var rows=categories.findByCategoryTypeOrderBySortOrderAscIdAsc(LOST_FOUND).stream().filter(Category::isActive).toList();
  var parent=rows.stream().filter(c->c.getParentId()==null&&c.getName().equals(top)).findFirst();
  return parent.isPresent()&&(sub==null||sub.isBlank()||rows.stream().anyMatch(c->parent.get().getId().equals(c.getParentId())&&c.getName().equals(sub)));
 }
 public boolean validColor(String name){return Arrays.stream(COLORS).anyMatch(c->c[0].equals(name))&&colors.findByName(name).isPresent();}
 public boolean validPlace(String name){return locations.findByDepthOrderBySortOrderAscIdAsc(1).stream().anyMatch(l->l.isActive()&&l.getName().equals(name));}

 /** Classifier labels: active sub-categories that have an English prompt. */
 public record Label(String category,String subcategory,String prompt){}
 public List<Label> categoryLabels(){
  var rows=categories.findByCategoryTypeOrderBySortOrderAscIdAsc(LOST_FOUND).stream().filter(Category::isActive).toList();
  var names=new HashMap<Long,String>();for(var r:rows)if(r.getParentId()==null)names.put(r.getId(),r.getName());
  return rows.stream().filter(r->r.getParentId()!=null&&names.containsKey(r.getParentId())&&PROMPTS.containsKey(r.getName())).map(r->new Label(names.get(r.getParentId()),r.getName(),PROMPTS.get(r.getName()))).toList();
 }
 public List<Label> colorLabels(){return Arrays.stream(COLORS).map(c->new Label(null,c[0],c[2])).toList();}
}
