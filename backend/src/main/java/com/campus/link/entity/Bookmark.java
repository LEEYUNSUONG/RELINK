package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor @Table(uniqueConstraints=@UniqueConstraint(columnNames={"userId","kind","targetId"})) public class Bookmark { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long userId; String kind; Long targetId; boolean deadlineNotified=false; }
