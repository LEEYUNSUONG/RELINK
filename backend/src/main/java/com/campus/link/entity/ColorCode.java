package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*;
/** Team schema `colors`. Colors in the same color_group get partial credit when matching (e.g. 네이비 ~ 파랑). */
@Entity @Table(name="colors") @Data @NoArgsConstructor @AllArgsConstructor
public class ColorCode {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) @Column(name="color_id") Long id;
 String name;
 @Column(name="color_group") String colorGroup;
}
