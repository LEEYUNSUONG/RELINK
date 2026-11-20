package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor public class ChatMessage { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long roomId; Long senderId; Long receiverId; @Column(length=2000) String message; String imageUrl; LocalDateTime proposedAt; String place; String appointmentStatus; LocalDateTime sentAt=LocalDateTime.now(); boolean readFlag=false; boolean deleted=false; }
