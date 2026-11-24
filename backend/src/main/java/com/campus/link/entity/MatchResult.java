package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor
@Table(uniqueConstraints=@UniqueConstraint(columnNames={"lostId","foundId"}))
public class MatchResult {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 Long lostId; Long foundId; double itemScore; double locationScore; double dateScore; double categoryScore; double colorScore; double descriptionScore; double totalScore;
 /** Exact matching of optional location-detail text, awarded on top of the usual 100 points. */
 double locationDetailScore;
 boolean notified; LocalDateTime createdAt=LocalDateTime.now();
 String scoringEngine; String modelVersion;
 Double imageScore;
 Double rankingScore; boolean notificationEligible; boolean dateUncertain; boolean locationUncertain;
 @Column(length=1000) String aiMessage;
 /** Weights used for this result, e.g. "25,20,20,15,10,10". Null on legacy rows. */
 String weights;
 /** Lost owner's verdict: CORRECT ("내 물건 맞아요") or WRONG. Ownership approval also records CORRECT. */
 String feedback; LocalDateTime feedbackAt;
}

