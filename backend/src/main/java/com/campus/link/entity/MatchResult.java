package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor
@Table(uniqueConstraints=@UniqueConstraint(columnNames={"lostId","foundId"}))
public class MatchResult {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 Long lostId; Long foundId; double itemScore; double locationScore; double dateScore; double categoryScore; double colorScore; double descriptionScore; double totalScore;
 boolean notified; LocalDateTime createdAt=LocalDateTime.now();
 String scoringEngine; String modelVersion;
 Double imageScore;
 String aiMessage;
}
