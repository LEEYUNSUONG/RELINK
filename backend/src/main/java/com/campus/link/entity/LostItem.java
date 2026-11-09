package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor public class LostItem {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 Long userId; String type; String title; String category; String subcategory; String location; String building; String color;
 LocalDate itemDate; String status="ACTIVE";
 @Column(length=3000) String description;
 String imageUrl;
 @Transient String matchingStatus;
 @Transient String matchingMessage;
 LocalDateTime createdAt=LocalDateTime.now();
}
