package com.onlineexam.repository;

import com.onlineexam.entity.AttemptStatus;
import com.onlineexam.entity.ExamAttempt;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ExamAttemptRepository extends JpaRepository<ExamAttempt, Long> {
    Optional<ExamAttempt> findByExaminationIdAndStudentId(Long examinationId, Long studentId);
    List<ExamAttempt> findByExaminationId(Long examinationId);
    List<ExamAttempt> findByStudentIdOrderByStartedAtDesc(Long studentId);
    List<ExamAttempt> findByStatusAndDeadlineAtBefore(AttemptStatus status, java.time.LocalDateTime time);
}
