package com.campus.link.service;
import com.campus.link.entity.LostItem;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class LostItemVisibilityTest {
 final ObjectMapper json=new ObjectMapper().registerModule(new JavaTimeModule());
 LostItem found(){var i=new LostItem();i.setType("FOUND");i.setUserId(1L);i.setImageUrl("/api/uploads/x.jpg");i.setHiddenFeatures("고양이 스티커");i.setVerificationQuestion("케이스에 뭐가 붙어 있나요?");return i;}

 @Test void strangerSeesNeitherPhotoNorHiddenFeatures() throws Exception{
  var node=json.valueToTree(found());
  assertTrue(node.get("imageUrl").isNull());
  assertTrue(node.get("hiddenFeatures").isNull());
  assertTrue(node.get("photoHidden").asBoolean());
  assertEquals("케이스에 뭐가 붙어 있나요?",node.get("verificationQuestion").asText());
  assertFalse(json.writeValueAsString(found()).contains("고양이"));
  assertFalse(node.has("viewer"));
 }
 @Test void approvedClaimantSeesPhotoButNotHiddenFeatures(){
  var i=found();i.setViewer("CLAIMANT");var node=json.valueToTree(i);
  assertEquals("/api/uploads/x.jpg",node.get("imageUrl").asText());
  assertTrue(node.get("hiddenFeatures").isNull());
 }
 @Test void finderSeesEverything(){
  var i=found();i.setViewer("OWNER");var node=json.valueToTree(i);
  assertEquals("/api/uploads/x.jpg",node.get("imageUrl").asText());
  assertEquals("고양이 스티커",node.get("hiddenFeatures").asText());
  assertFalse(node.get("photoHidden").asBoolean());
 }
 @Test void lostPostPhotoStaysPublic(){
  var i=found();i.setType("LOST");var node=json.valueToTree(i);
  assertEquals("/api/uploads/x.jpg",node.get("imageUrl").asText());
 }
}
