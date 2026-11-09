package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor  public class Inquiry { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long userId; String title; @Column(length=4000) String content; @Column(length=4000) String answer; String status="PENDING"; LocalDateTime createdAt=LocalDateTime.now(); }
