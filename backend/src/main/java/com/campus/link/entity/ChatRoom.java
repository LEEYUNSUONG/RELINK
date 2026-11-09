package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor @Table(uniqueConstraints=@UniqueConstraint(columnNames={"firstUser","secondUser","kind","targetId"})) public class ChatRoom { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long firstUser; Long secondUser; String kind; Long targetId; LocalDateTime updatedAt=LocalDateTime.now(); }
