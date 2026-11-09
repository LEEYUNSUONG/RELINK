package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Table(uniqueConstraints=@UniqueConstraint(columnNames={"productId","reviewerId"})) @Data @NoArgsConstructor public class Review { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long reviewerId; Long targetUserId; Long productId; Integer rating; @Column(length=1000) String content; }
