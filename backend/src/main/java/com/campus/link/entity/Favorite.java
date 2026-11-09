package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Table(uniqueConstraints=@UniqueConstraint(columnNames={"userId","productId"})) @Data @NoArgsConstructor public class Favorite { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long userId; Long productId; }
