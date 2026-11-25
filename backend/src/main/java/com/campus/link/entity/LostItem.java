package com.campus.link.entity;
import com.fasterxml.jackson.annotation.*;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor public class LostItem {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 @Getter(onMethod_=@JsonIgnore) Long userId; Boolean anonymous=false; String type; String title; String category; String subcategory; String location; String building; String color;
 /** Map pin in WGS84 degrees. Null for legacy posts and unknown locations. */
 Double latitude; Double longitude;
 /** Optional text describing the exact spot, independent from the general item description. */
 @Column(length=200) String locationDetail;
 /** Lost: latest possible date (or the exact date). Found: the date it was found. */
 LocalDate itemDate;
 boolean dateUncertain=false; boolean locationUncertain=false;
 /** Lost only, optional: earliest possible date when the owner is unsure (range itemDateFrom..itemDate). */
 LocalDate itemDateFrom;
 /** Lost only, optional: up to two other buildings where it may have been lost (comma separated). */
 String altBuildings;
 /** ACTIVE(진행 중), MATCHED(주인 확인됨), RETURNED(반환 완료), RESOLVED(종료), DELETED. */
 String status="ACTIVE";
 @Column(length=3000) String description;
 /** Raw photo path. Never serialized directly: a found item's photo is shown only to its finder and an approved claimant. */
 @Getter(onMethod_=@JsonIgnore) String imageUrl;
 /** Finder-only "features only the owner would know"; used to check ownership claims. */
 @Column(length=1000) @Getter(onMethod_=@JsonIgnore) String hiddenFeatures;
 /** Public question shown to people who claim a found item. */
 @Column(length=200) String verificationQuestion;
 /** Background matching state: PENDING, COMPLETE. Engine: AI or RULE (fallback). */
 String matchingStatus; @Column(length=500) String matchingMessage; String matchingEngine; LocalDateTime matchedAt;
 @Transient String authorName; @Transient String authorImage;
 /** Who is viewing: OWNER, CLAIMANT (approved claim) or null. Set per request; hidden by default. */
 @Transient @Getter(onMethod_=@JsonIgnore) @Setter(onMethod_=@JsonIgnore) String viewer;
 LocalDateTime createdAt=LocalDateTime.now();

 @JsonProperty("userId") public Long visibleUserId(){return Boolean.TRUE.equals(anonymous) && !"OWNER".equals(viewer)?null:userId;}
 @JsonProperty("photoHidden") public boolean photoHidden(){return "FOUND".equals(type)&&imageUrl!=null&&!imageUrl.isBlank()&&viewer==null;}
 @JsonProperty("imageUrl") public String visibleImageUrl(){return photoHidden()?null:imageUrl;}
 @JsonProperty("hiddenFeatures") public String visibleHiddenFeatures(){return "OWNER".equals(viewer)?hiddenFeatures:null;}
}

