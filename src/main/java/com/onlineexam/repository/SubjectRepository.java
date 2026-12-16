package com.onlineexam.repository;

import com.onlineexam.entity.Subject;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface SubjectRepository extends JpaRepository<Subject, Long> {
    Optional<Subject> findByCode(String code);
    List<Subject> findByCourseIdAndBranchIdAndSemesterId(Long courseId, Long branchId, Long semesterId);
    List<Subject> findByCourseId(Long courseId);
}
