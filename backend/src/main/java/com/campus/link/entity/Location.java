package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*;
/** Team schema `locations` (건물-층 계층). The app stores buildings (depth 1); floors are parsed from the detail address. */
@Entity @Table(name="locations") @Data @NoArgsConstructor
public class Location {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) @Column(name="location_id") Long id;
 @Column(name="parent_id") Long parentId;
 String name;
 @Column(nullable=false) int depth=1;
 @Column(name="sort_order",nullable=false) int sortOrder;
 @Column(name="is_active",nullable=false) boolean active=true;
 public Location(String name,int sortOrder){this.name=name;this.sortOrder=sortOrder;}
}
