package com.campus.link.repo;
import com.campus.link.entity.ChatRoomPost;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface ChatRoomPostRepository extends JpaRepository<ChatRoomPost,Long> {
 List<ChatRoomPost> findByRoomIdOrderByLinkedAtDesc(Long roomId);
 boolean existsByRoomIdAndKindAndTargetId(Long roomId,String kind,Long targetId);
}
