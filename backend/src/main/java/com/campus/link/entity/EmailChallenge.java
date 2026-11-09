package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor  public class EmailChallenge { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; String email; String purpose; String digest; int attempts=0; boolean used=false; LocalDateTime expiresAt; LocalDateTime createdAt=LocalDateTime.now(); }
