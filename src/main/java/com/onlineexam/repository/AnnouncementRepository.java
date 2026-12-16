package com.onlineexam.repository;

import com.onlineexam.entity.Announcement;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AnnouncementRepository extends JpaRepository<Announcement, Long> {
    List<Announcement> findAllByOrderByPostedAtDesc();
    List<Announcement> findByCourseIdOrCourseIsNullOrderByPostedAtDesc(Long courseId);
}
