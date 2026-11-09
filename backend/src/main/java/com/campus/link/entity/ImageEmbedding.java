package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*;
@Entity @Data @NoArgsConstructor public class ImageEmbedding { @Id String imageUrl; @Column(length=32000) String vectorJson; String model; }
