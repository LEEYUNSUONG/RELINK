package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity(name="ProjectTeam") @Data @NoArgsConstructor public class Team { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long opportunityId; Long leaderId; Boolean anonymous=false; @Transient String leaderName; @Transient String leaderImage; String title; @Column(length=3000) String content; Integer recruitCount; @Column(length=1200) String roles; String skills; LocalDate deadline; String status="RECRUITING"; }
