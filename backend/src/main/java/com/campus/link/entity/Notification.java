package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor public class Notification { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long userId; String type; String title; @Column(length=500) String body; String link; boolean readFlag=false; LocalDateTime createdAt=LocalDateTime.now(); }
