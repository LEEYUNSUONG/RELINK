package com.campus.link.service;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class MarketCatalogTest {
 @Test void specificClothingCanBeSuggestedButLegacyClothingStillEditable() {
  var clothing = MarketCatalog.CATEGORIES.get("의류·잡화");
  assertTrue(clothing.contains("청바지"));
  assertTrue(clothing.contains("후드티"));
  assertTrue(clothing.contains("상의"));
  assertTrue(clothing.contains("하의"));
  var suggestions = MarketCatalog.labels();
  assertTrue(suggestions.stream().anyMatch(l -> l.category().equals("의류·잡화") && l.subcategory().equals("청바지")));
  assertTrue(suggestions.stream().anyMatch(l -> l.category().equals("의류·잡화") && l.subcategory().equals("후드티")));
  assertFalse(suggestions.stream().anyMatch(l -> l.category().equals("의류·잡화") && java.util.Set.of("상의", "하의", "아우터").contains(l.subcategory())));
 }
}
