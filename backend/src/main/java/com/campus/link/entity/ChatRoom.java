package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor @Table(uniqueConstraints=@UniqueConstraint(columnNames={"firstUser","secondUser","kind","targetId"})) public class ChatRoom { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long firstUser; Long secondUser; String kind; Long targetId; boolean hiddenFirst=false; boolean hiddenSecond=false; @ElementCollection(fetch=FetchType.EAGER) java.util.List<String> linkedTargets=new java.util.ArrayList<>(); LocalDateTime updatedAt=LocalDateTime.now(); }
