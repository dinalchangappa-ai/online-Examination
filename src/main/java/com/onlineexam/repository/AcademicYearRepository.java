package com.onlineexam.repository;

import com.onlineexam.entity.AcademicYear;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface AcademicYearRepository extends JpaRepository<AcademicYear, Long> {
    Optional<AcademicYear> findByYearLabel(String yearLabel);
    Optional<AcademicYear> findByCurrentYearTrue();
}
