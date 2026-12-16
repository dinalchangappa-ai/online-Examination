package com.onlineexam.repository;

import com.onlineexam.entity.Branch;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface BranchRepository extends JpaRepository<Branch, Long> {
    List<Branch> findByCourseId(Long courseId);
    Optional<Branch> findByCourseIdAndCode(Long courseId, String code);
}
