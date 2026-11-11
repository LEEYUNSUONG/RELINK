package com.campus.link.service;
import com.campus.link.entity.*;
import com.campus.link.repo.*;
import lombok.RequiredArgsConstructor;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import java.util.*;

/**
 * Ownership verification for found items.
 * A found item's photo and the finder's hidden features stay private; a claimant answers the
 * finder's question, AI similarity is shown to the finder as a hint, and the finder decides.
 * Only an approved claimant can see the photo and open a chat.
 */
@Service @RequiredArgsConstructor public class ClaimService {
 public static final int MAX_ATTEMPTS=3;
 public static final String DEFAULT_QUESTION="이 물건만의 특징(스티커, 흠집, 내용물, 케이스 등)을 자세히 적어주세요.";
 private final ClaimRequestRepository claims;
 private final AiGateway ai;

 /** Logged-in viewer id, or null for anonymous requests on public endpoints. */
 public Long viewerId(Authentication a){
  if(a==null||!a.isAuthenticated()||a instanceof AnonymousAuthenticationToken)return null;
  try{return Long.valueOf(a.getName());}catch(NumberFormatException e){return null;}
 }
 public boolean approved(Long itemId,Long userId){return userId!=null&&claims.existsByLostItemIdAndClaimantIdAndStatus(itemId,userId,"APPROVED");}

 /** Marks what the viewer may see. Everything private stays hidden unless this sets a role. */
 public LostItem view(LostItem item,Long me){
  item.setViewer(me==null?null:me.equals(item.getUserId())?"OWNER":approved(item.getId(),me)?"CLAIMANT":null);
  return item;
 }
 public List<LostItem> view(List<LostItem> items,Long me){
  var approvedIds=new HashSet<Long>();
  if(me!=null)for(var c:claims.findByClaimantIdAndStatus(me,"APPROVED"))approvedIds.add(c.getLostItemId());
  for(var i:items)i.setViewer(me==null?null:me.equals(i.getUserId())?"OWNER":approvedIds.contains(i.getId())?"CLAIMANT":null);
  return items;
 }

 /** Advisory AI similarity between the answer and the hidden features; null when unavailable. */
 public Double similarity(String answer,String hidden){
  if(hidden==null||hidden.isBlank()||!ai.enabled())return null;
  try{
   var body=ai.rank(answer,List.of(Map.of("id",0,"text",hidden)));
   if(body.get("items") instanceof List<?> list&&!list.isEmpty()&&list.get(0) instanceof Map<?,?> m&&m.get("score") instanceof Number n&&Double.isFinite(n.doubleValue()))
    return Math.max(0,Math.min(1,n.doubleValue()));
  }catch(Exception ignored){}
  return null;
 }
}
