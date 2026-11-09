package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor  public class SupportArticle { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; String kind; String title; @Column(length=6000) String content; LocalDateTime createdAt=LocalDateTime.now(); }
