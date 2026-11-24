package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor  public class Inquiry { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long userId; @Column(length=30) String category="이용 문의"; String title; @Column(length=4000) String content; @Column(length=4000) String answer; String status="PENDING"; LocalDateTime createdAt=LocalDateTime.now(); }
