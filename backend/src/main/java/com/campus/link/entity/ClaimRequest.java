package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
/** Ownership claim on a found item. lostItemId is the claimed FOUND post (all posts live in LostItem). */
@Entity @Data @NoArgsConstructor public class ClaimRequest {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 Long lostItemId; Long claimantId;
 @Column(length=1000) String answer;
 /** Claimant's own LOST post for the same category, if any (evidence written before seeing the found item). */
 Long claimantPostId;
 /** AI text similarity (0..1) between the answer and the finder's hidden features. Advisory only. */
 Double aiScore;
 String status="PENDING";
 LocalDateTime createdAt=LocalDateTime.now();
 LocalDateTime decidedAt;
 /** Hand-over: each side confirms; when both have, the item is RETURNED (반환 완료). */
 LocalDateTime finderConfirmedAt; LocalDateTime claimantConfirmedAt;
}
