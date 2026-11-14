package com.campus.link.entity;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity @Data @NoArgsConstructor
@Table(uniqueConstraints=@UniqueConstraint(columnNames={"roomId","userId"}))
public class ChatRoomExit {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 Long roomId;
 Long userId;
 LocalDateTime hiddenAt=LocalDateTime.now();
}
