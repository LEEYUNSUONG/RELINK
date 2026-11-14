package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*; import java.time.*;
@Entity @Table(uniqueConstraints=@UniqueConstraint(columnNames={"teamId","userId"})) @Data @NoArgsConstructor public class TeamMember { @Id @GeneratedValue(strategy=GenerationType.IDENTITY) Long id; Long teamId; Long userId; String selectedRole; @Column(length=2000) String introduction; String status="PENDING"; }
