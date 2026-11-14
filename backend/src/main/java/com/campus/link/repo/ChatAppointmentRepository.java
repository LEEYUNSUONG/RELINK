package com.campus.link.repo;
import com.campus.link.entity.ChatAppointment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
public interface ChatAppointmentRepository extends JpaRepository<ChatAppointment,Long> {
 List<ChatAppointment> findByRoomIdOrderByCreatedAtAsc(Long roomId);
}
