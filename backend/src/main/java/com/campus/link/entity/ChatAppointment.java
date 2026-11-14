package com.campus.link.entity;
import jakarta.persistence.*;
import lombok.*;
import java.time.*;

@Entity @Data @NoArgsConstructor
public class ChatAppointment {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id;
 Long roomId;
 Long proposerId;
 LocalDate meetingDate;
 LocalTime meetingTime;
 @Column(length=200) String place;
 String status="PENDING";
 LocalDateTime createdAt=LocalDateTime.now();
 LocalDateTime updatedAt=LocalDateTime.now();
}
