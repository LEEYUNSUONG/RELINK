package com.campus.link.repo;

import com.campus.link.entity.LostItem;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;

import static org.junit.jupiter.api.Assertions.*;

/** Ensures new location columns survive a database round-trip (H2 test database). */
@DataJpaTest
class LostItemCoordinatesPersistenceTest {
 @Autowired LostItemRepository items;

 @Test void coordinatesAndOptionalDetailArePersisted(){
  var item=new LostItem();
  item.setUserId(1L);item.setType("LOST");item.setTitle("지갑");
  item.setCategory("의류·잡화");item.setColor("검정");item.setLocation("지도에서 선택한 위치");
  item.setLatitude(37.388123);item.setLongitude(126.908456);
  item.setLocationDetail("정문 앞 벤치");
  var id=items.saveAndFlush(item).getId();
  var loaded=items.findById(id).orElseThrow();
  assertEquals(37.388123,loaded.getLatitude());
  assertEquals(126.908456,loaded.getLongitude());
  assertEquals("정문 앞 벤치",loaded.getLocationDetail());
 }
}
