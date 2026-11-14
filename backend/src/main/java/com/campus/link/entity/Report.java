package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor public class Report { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long reporterId; String targetType; Long targetId; @Column(length=1000) String reason; String status="PENDING"; LocalDateTime createdAt=LocalDateTime.now(); }
