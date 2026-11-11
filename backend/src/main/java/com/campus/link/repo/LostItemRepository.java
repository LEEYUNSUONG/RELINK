package com.campus.link.repo; import com.campus.link.entity.LostItem; import org.springframework.data.jpa.repository.JpaRepository; public interface LostItemRepository extends JpaRepository<LostItem,Long>{
 java.util.List<LostItem> findAllByOrderByIdDesc();
 java.util.List<LostItem> findByStatus(String status);
 java.util.Optional<LostItem> findFirstByImageUrl(String imageUrl);
 /** Updates only the matching fields so a background run never overwrites user edits (e.g. status). */
 @org.springframework.data.jpa.repository.Modifying @org.springframework.transaction.annotation.Transactional
 @org.springframework.data.jpa.repository.Query("update LostItem i set i.matchingStatus=:s, i.matchingMessage=:m, i.matchingEngine=:e, i.matchedAt=CURRENT_TIMESTAMP where i.id=:id")
 int setMatching(@org.springframework.data.repository.query.Param("id") Long id,@org.springframework.data.repository.query.Param("s") String status,@org.springframework.data.repository.query.Param("m") String message,@org.springframework.data.repository.query.Param("e") String engine);
}
