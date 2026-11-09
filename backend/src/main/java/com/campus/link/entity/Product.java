package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor public class Product { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long sellerId; String title; String category; Integer price; String conditionText; @Column(length=3000) String description; String imageUrl; Long buyerId; String status="SELLING"; LocalDateTime createdAt=LocalDateTime.now(); }
