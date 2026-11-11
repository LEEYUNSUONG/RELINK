package com.campus.link.entity;
import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*; import lombok.*; import java.time.LocalDateTime; import java.util.*;
/**
 * Team schema `match_config`: versioned rows, the active one is used. Saving new weights inserts a new
 * version (history kept). Java names follow the report table 5-4 (물품명=item_weight, 장소=location_weight).
 */
@Entity @Table(name="match_config") @Data @NoArgsConstructor
public class MatchConfig {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) @Column(name="config_id") Long id;
 @Column(nullable=false) int version=1;
 @Column(name="item_weight",nullable=false) int nameWeight=25;
 @Column(name="location_weight",nullable=false) int placeWeight=20;
 @Column(name="date_weight",nullable=false) int dateWeight=20;
 @Column(name="category_weight",nullable=false) int categoryWeight=15;
 @Column(name="color_weight",nullable=false) int colorWeight=10;
 @Column(name="description_weight",nullable=false) int descriptionWeight=10;
 @Column(name="max_date_gap_days",nullable=false) int maxDays=30;
 @Column(name="save_threshold",nullable=false) int saveThreshold=50;
 @Column(name="notify_threshold",nullable=false) int notifyThreshold=70;
 @Column(name="is_active",nullable=false) boolean active=true;
 @Column(name="created_at",nullable=false) LocalDateTime createdAt=LocalDateTime.now();
 /** AI text calibration floor: cosine at or below it counts as 0. From app.match.ai-text-floor (not a DB column). */
 @Transient Double aiTextFloor=0.3;

 @JsonIgnore public int[] weights(){return new int[]{nameWeight,placeWeight,dateWeight,categoryWeight,colorWeight,descriptionWeight};}
 /** Stored on each result so explanations stay correct after weights change. */
 @JsonIgnore public String weightsText(){return Arrays.stream(weights()).mapToObj(String::valueOf).reduce((a,b)->a+","+b).orElse("");}
 @JsonIgnore public Map<String,Object> toAi(){return Map.of("name_weight",nameWeight,"place_weight",placeWeight,"date_weight",dateWeight,"category_weight",categoryWeight,"color_weight",colorWeight,"description_weight",descriptionWeight,"max_days",maxDays,"save_threshold",saveThreshold,"notify_threshold",notifyThreshold);}
 public double floor(){return aiTextFloor==null?0.3:aiTextFloor;}
 public double calibrate(double cosine){double f=floor();return f>=1?0:Math.max(0,Math.min(1,(cosine-f)/(1-f)));}
}
