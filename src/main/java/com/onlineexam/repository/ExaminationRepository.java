package com.onlineexam.repository;

import com.onlineexam.entity.Examination;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface ExaminationRepository extends JpaRepository<Examination, Long> {
    List<Examination> findBySubjectIdInAndPublishedTrue(List<Long> subjectIds);
    List<Examination> findBySubjectIdIn(List<Long> subjectIds);
    boolean existsBySubjectId(Long subjectId);

    @Query("SELECT e FROM Examination e WHERE " +
           "(:subjectId IS NULL OR e.subject.id = :subjectId) AND " +
           "(:semesterId IS NULL OR e.subject.semester.id = :semesterId) AND " +
           "(:query IS NULL OR LOWER(e.title) LIKE LOWER(CONCAT('%', :query, '%'))) " +
           "ORDER BY e.startTime DESC")
    List<Examination> searchExaminations(@Param("subjectId") Long subjectId,
                                         @Param("semesterId") Long semesterId,
                                         @Param("query") String query);
}
