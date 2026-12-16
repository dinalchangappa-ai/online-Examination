package com.onlineexam.repository;

import com.onlineexam.entity.Question;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface QuestionRepository extends JpaRepository<Question, Long> {
    List<Question> findByExaminationIdOrderByIdAsc(Long examinationId);
    List<Question> findBySubjectIdAndExaminationIsNull(Long subjectId);
}
