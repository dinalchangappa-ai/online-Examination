package com.onlineexam.repository;

import com.onlineexam.entity.Result;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface ResultRepository extends JpaRepository<Result, Long> {
    Optional<Result> findByAttemptId(Long attemptId);
    List<Result> findByStudentIdAndPublishedTrueOrderByCalculatedAtDesc(Long studentId);
    List<Result> findByExaminationIdOrderByTotalMarksObtainedDesc(Long examinationId);
    List<Result> findByStudentCourseId(Long courseId);
}
