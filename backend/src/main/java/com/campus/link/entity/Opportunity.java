package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor public class Opportunity { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; @Column(unique=true) String sourceKey; String title; String type; String sourceUrl; String field; String subfield; String host; String imageUrl; String country="KR"; LocalDate startDate; String target; String relatedDepartment; String region; LocalDate deadline; String skills; @Column(length=3000) String summary; LocalDateTime collectedAt=LocalDateTime.now(); }
