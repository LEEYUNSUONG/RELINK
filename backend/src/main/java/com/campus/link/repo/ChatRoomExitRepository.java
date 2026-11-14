package com.campus.link.repo;
import com.campus.link.entity.ChatRoomExit;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
public interface ChatRoomExitRepository extends JpaRepository<ChatRoomExit,Long> {
 Optional<ChatRoomExit> findByRoomIdAndUserId(Long roomId,Long userId);
}
