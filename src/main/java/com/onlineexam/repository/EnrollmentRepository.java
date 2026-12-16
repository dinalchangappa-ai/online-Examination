package com.onlineexam.repository;

import com.onlineexam.entity.Enrollment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface EnrollmentRepository extends JpaRepository<Enrollment, Long> {
    List<Enrollment> findByStudentId(Long studentId);
    List<Enrollment> findBySubjectId(Long subjectId);
    boolean existsByStudentIdAndSubjectIdAndAcademicYearId(Long studentId, Long subjectId, Long academicYearId);
}
