package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor public class ClaimRequest { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long lostItemId; Long claimantId; String answer; String status="PENDING"; LocalDateTime createdAt=LocalDateTime.now(); }
