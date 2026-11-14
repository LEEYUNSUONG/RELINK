package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Data @NoArgsConstructor  public class SearchLog { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; String keyword; LocalDate searchDay=LocalDate.now(java.time.ZoneId.of("Asia/Seoul")); }
