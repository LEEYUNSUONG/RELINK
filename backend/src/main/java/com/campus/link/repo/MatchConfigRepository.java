package com.campus.link.repo; import com.campus.link.entity.MatchConfig; import org.springframework.data.jpa.repository.JpaRepository; import java.util.Optional;
public interface MatchConfigRepository extends JpaRepository<MatchConfig,Long>{
 Optional<MatchConfig> findFirstByActiveTrueOrderByVersionDesc();
 Optional<MatchConfig> findFirstByOrderByVersionDesc();
}
