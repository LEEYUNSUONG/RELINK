package com.campus.link.entity;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Data @NoArgsConstructor
@Table(uniqueConstraints=@UniqueConstraint(columnNames={"roomId","kind","targetId"}))
public class ChatRoomPost {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 Long roomId;
 String kind;
 Long targetId;
 LocalDateTime linkedAt=LocalDateTime.now();
}
