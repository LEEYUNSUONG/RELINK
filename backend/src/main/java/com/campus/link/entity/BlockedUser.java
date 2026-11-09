package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor @Table(uniqueConstraints=@UniqueConstraint(columnNames={"userId","blockedId"})) public class BlockedUser { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long userId; Long blockedId; }
