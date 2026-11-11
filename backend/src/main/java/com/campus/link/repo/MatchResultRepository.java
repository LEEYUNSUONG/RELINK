package com.campus.link.repo;
import com.campus.link.entity.MatchResult; import org.springframework.data.jpa.repository.JpaRepository; import java.util.*;
public interface MatchResultRepository extends JpaRepository<MatchResult,Long>{
 Optional<MatchResult> findByLostIdAndFoundId(Long lostId,Long foundId);
 List<MatchResult> findByLostIdOrFoundIdOrderByTotalScoreDesc(Long lostId,Long foundId);
 List<MatchResult> findByFeedbackIsNotNull();
}
