package com.campus.link.service;
import java.util.*;

/** Shared category choices for product forms and photo classification. */
public final class MarketCatalog {
 private MarketCatalog(){}
 public static final Map<String,List<String>> CATEGORIES=new LinkedHashMap<>();
 private static final List<CodeService.Label> LABELS=new ArrayList<>();
 static {
  group("도서·문구","전공책|일반도서|수험서|필기구|필통","a university textbook|a book|an exam preparation book|a pen or pencil|a pencil case");
  group("디지털·가전","노트북|태블릿|휴대폰|이어폰|컴퓨터|주변기기|카메라|생활가전","a laptop|a tablet computer|a smartphone|wireless earbuds or an earphone case|a desktop computer|a keyboard mouse or computer peripheral|a camera|a household electrical appliance");
  // Specific garment labels improve AI suggestions. Legacy broad categories remain available to existing products and manual selection.
  group("의류·잡화","티셔츠|후드티|맨투맨|셔츠|니트|청바지|슬랙스|반바지|트레이닝 바지|자켓|코트|패딩|상의|하의|아우터|신발|가방|지갑|시계|액세서리","a casual T-shirt with short sleeves|a hooded sweatshirt hoodie with a hood and drawstrings|a crewneck sweatshirt without a hood|a collared button-up shirt|a knitted sweater or knit pullover|a pair of denim jeans with pockets and denim stitching|a pair of formal tailored trousers or slacks|a pair of shorts ending above the knee|a pair of athletic sweatpants or joggers|a casual jacket|a long wool coat or overcoat|a padded puffer jacket|a piece of clothing worn on the upper body|a pair of trousers or pants|an outerwear coat or jacket|a pair of shoes|a bag or backpack|a wallet|a wristwatch|jewelry or accessories");
  group("생활·자취","가구|주방용품|청소용품|침구|텀블러|우산","furniture|kitchen utensils|cleaning supplies|bedding|a tumbler or water bottle|an umbrella");
  group("취미·운동","운동용품|악기|게임|티켓","sports equipment|a musical instrument|a game console or controller|an admission ticket");
  group("전공·실습","실습복|공구|미술용품|계산기","a laboratory coat or work uniform|hand tools|art supplies|a calculator");
  group("기타","기타","an everyday object");
 }
 private static void group(String top,String names,String prompts){var subs=names.split("\\|");var en=prompts.split("\\|");CATEGORIES.put(top,List.of(subs));for(int i=0;i<subs.length;i++)LABELS.add(new CodeService.Label(top,subs[i],en[i]));}
 // Broad legacy names are still selectable, but should not outscore specific garment labels in AI ranking.
 public static List<CodeService.Label> labels(){return LABELS.stream().filter(label -> !"의류·잡화".equals(label.category()) || !Set.of("상의","하의","아우터").contains(label.subcategory())).toList();}
}
