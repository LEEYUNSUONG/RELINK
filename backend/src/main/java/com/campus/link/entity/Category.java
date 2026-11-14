package com.campus.link.entity;
import jakarta.persistence.*; import lombok.*;
/** Team schema `categories` (상위-하위 계층). categoryType LOST_FOUND = 분실물, USED = 중고거래. */
@Entity @Table(name="categories") @Data @NoArgsConstructor
public class Category {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) @Column(name="category_id") Long id;
 @Column(name="parent_id") Long parentId;
 String name;
 @Column(name="category_type",length=20,nullable=false) String categoryType="LOST_FOUND";
 @Column(name="sort_order",nullable=false) int sortOrder;
 @Column(name="is_active",nullable=false) boolean active=true;
 public Category(Long parentId,String name,int sortOrder){this.parentId=parentId;this.name=name;this.sortOrder=sortOrder;}
}
