package com.onlineexam.repository;

import com.onlineexam.entity.Semester;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface SemesterRepository extends JpaRepository<Semester, Long> {
    Optional<Semester> findBySemesterNumber(int semesterNumber);
}
