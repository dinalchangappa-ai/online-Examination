package com.onlineexam.repository;

import com.onlineexam.entity.FacultySubject;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface FacultySubjectRepository extends JpaRepository<FacultySubject, Long> {
    List<FacultySubject> findByFacultyId(Long facultyId);
    boolean existsByFacultyIdAndSubjectId(Long facultyId, Long subjectId);
}
