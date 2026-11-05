package kr.relink;
import jakarta.persistence.*;
import java.time.LocalDate;
@MappedSuperclass
public abstract class Item {
 @Id @GeneratedValue(strategy=GenerationType.IDENTITY) public Long id;
 @Column(name="owner_id") public Long ownerId;
 public String name;
 @Column(columnDefinition="TEXT") public String description;
 @Column(name="category_code") public String categoryCode;
 @Column(name="place_code") public String placeCode;
 @Column(name="color_code") public String colorCode;
 @Column(name="occurred_on") public LocalDate occurredOn;
 public String status="ACTIVE";
 @Column(name="image_base64",columnDefinition="MEDIUMTEXT") public String imageBase64;
}
