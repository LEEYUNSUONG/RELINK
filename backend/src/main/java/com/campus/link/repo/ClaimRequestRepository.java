package com.campus.link.repo;
import com.campus.link.entity.ClaimRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface ClaimRequestRepository extends JpaRepository<ClaimRequest,Long>{
 List<ClaimRequest> findByLostItemId(Long lostItemId);
 List<ClaimRequest> findByLostItemIdOrderByIdDesc(Long lostItemId);
 List<ClaimRequest> findByLostItemIdAndClaimantIdOrderByIdDesc(Long lostItemId,Long claimantId);
 List<ClaimRequest> findByClaimantIdAndStatus(Long claimantId,String status);
 boolean existsByLostItemIdAndClaimantIdAndStatus(Long lostItemId,Long claimantId,String status);
}
