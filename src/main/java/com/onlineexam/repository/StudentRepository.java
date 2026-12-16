package com.onlineexam.repository;

import com.onlineexam.entity.Student;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface StudentRepository extends JpaRepository<Student, Long> {
    Optional<Student> findByUserUsername(String username);
    Optional<Student> findByRegistrationNumber(String registrationNumber);
    boolean existsByRegistrationNumber(String registrationNumber);

    @Query("SELECT s FROM Student s WHERE " +
           "(:courseId IS NULL OR s.course.id = :courseId) AND " +
           "(:semesterId IS NULL OR s.semester.id = :semesterId) AND " +
           "(:query IS NULL OR LOWER(s.user.fullName) LIKE LOWER(CONCAT('%', :query, '%')) " +
           "OR LOWER(s.registrationNumber) LIKE LOWER(CONCAT('%', :query, '%')))")
    List<Student> searchStudents(@Param("courseId") Long courseId,
                                 @Param("semesterId") Long semesterId,
                                 @Param("query") String query);
}
