package com.campus.link.controller;
import org.springframework.web.bind.annotation.*; import org.springframework.web.multipart.MultipartFile; import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*; import org.springframework.core.io.*; import javax.imageio.ImageIO; import java.awt.image.BufferedImage; import java.awt.Color;
import java.nio.file.*; import java.util.*; import java.io.*;
@RestController @RequestMapping("/api/uploads") public class UploadController {
 private final Path directory; private final com.campus.link.repo.LostItemRepository items; private final com.campus.link.service.ClaimService claims; private final com.campus.link.repo.ChatMessageRepository chatMessages; private final com.campus.link.repo.ChatRoomRepository chatRooms;
 public UploadController(@Value("${app.upload-dir}") String d,com.campus.link.repo.LostItemRepository items,com.campus.link.service.ClaimService claims,com.campus.link.repo.ChatMessageRepository chatMessages,com.campus.link.repo.ChatRoomRepository chatRooms)throws IOException{directory=Path.of(d).toAbsolutePath().normalize();Files.createDirectories(directory);this.items=items;this.claims=claims;this.chatMessages=chatMessages;this.chatRooms=chatRooms;}
 @PostMapping public Object upload(@RequestParam MultipartFile file)throws IOException{
  if(file.isEmpty()||file.getSize()>5*1024*1024)throw new ApiErrors.FieldError("imageUrl","5MB 이하 이미지를 선택해주세요.");
  BufferedImage input;
  try(var stream=ImageIO.createImageInputStream(file.getInputStream())){var readers=ImageIO.getImageReaders(stream);if(!readers.hasNext())throw new ApiErrors.FieldError("imageUrl","JPG 또는 PNG 이미지를 선택해주세요.");var reader=readers.next();try{reader.setInput(stream);if((long)reader.getWidth(0)*reader.getHeight(0)>20_000_000)throw new ApiErrors.FieldError("imageUrl","이미지는 2천만 화소 이하로 올려주세요.");input=reader.read(0);}finally{reader.dispose();}}catch(IOException|IllegalArgumentException e){throw new ApiErrors.FieldError("imageUrl","손상된 이미지입니다. 다른 JPG 또는 PNG 이미지를 선택해주세요.");}
  int w=input.getWidth(),h=input.getHeight();double scale=Math.min(1,1600.0/Math.max(w,h));var output=new BufferedImage(Math.max(1,(int)(w*scale)),Math.max(1,(int)(h*scale)),BufferedImage.TYPE_INT_RGB);var g=output.createGraphics();g.setColor(Color.WHITE);g.fillRect(0,0,output.getWidth(),output.getHeight());g.drawImage(input,0,0,output.getWidth(),output.getHeight(),null);g.dispose();
  String name=UUID.randomUUID()+".jpg";ImageIO.write(output,"jpg",directory.resolve(name).toFile());return Map.of("url","/api/uploads/"+name);
 }
 @GetMapping("/{name}") public ResponseEntity<Resource> image(@PathVariable String name,org.springframework.security.core.Authentication a){if(!name.matches("[a-f0-9-]{36}\\.jpg"))return ResponseEntity.notFound().build();
  // Chat attachments are visible only to participants in the conversation, even if the URL leaks.
  String url="/api/uploads/"+name;var chatMessage=chatMessages.findAll().stream().filter(m->url.equals(m.getImageUrl())).findFirst();
  if(chatMessage.isPresent()){if(a==null)return ResponseEntity.notFound().build();var room=chatRooms.findById(chatMessage.get().getRoomId());if(room.isEmpty())return ResponseEntity.notFound().build();try{Long viewer=Long.valueOf(a.getName());if(!room.get().getFirstUser().equals(viewer)&&!room.get().getSecondUser().equals(viewer))return ResponseEntity.notFound().build();}catch(Exception e){return ResponseEntity.notFound().build();}}
  // A found item's photo file is served only to its finder and an approved claimant, even if the URL leaks.
  var post=items.findFirstByImageUrl(url);
  if(post.isPresent()&&claims.view(post.get(),claims.viewerId(a)).photoHidden())return ResponseEntity.notFound().build();
  Path p=directory.resolve(name);if(!Files.isRegularFile(p))return ResponseEntity.notFound().build();return ResponseEntity.ok().contentType(MediaType.IMAGE_JPEG).header("X-Content-Type-Options","nosniff").body(new FileSystemResource(p));}
}
