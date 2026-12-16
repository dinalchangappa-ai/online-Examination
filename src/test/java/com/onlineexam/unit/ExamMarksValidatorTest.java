package com.onlineexam.unit;

import com.onlineexam.entity.Examination;
import com.onlineexam.entity.Question;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.validation.ExamMarksValidator;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

class ExamMarksValidatorTest {

    private final ExamMarksValidator validator = new ExamMarksValidator();

    @Test
    void rejectsMaximumMarksBelowFifty() {
        BusinessValidationException ex = assertThrows(
                BusinessValidationException.class,
                () -> validator.validateMaximumMarks(40)
        );
        assertEquals("An examination must contain a minimum of 50 total marks.", ex.getMessage());
    }

    @Test
    void acceptsFiftyAndHigherMarksWhenQuestionsMatch() {
        Examination exam = new Examination();
        exam.setMaximumMarks(50);
        exam.setPassingMarks(20);
        exam.setStartTime(LocalDateTime.now().plusHours(1));
        exam.setClosingTime(LocalDateTime.now().plusHours(3));

        Question q1 = new Question();
        q1.setMarks(25);
        Question q2 = new Question();
        q2.setMarks(25);
        exam.getQuestions().add(q1);
        exam.getQuestions().add(q2);

        assertDoesNotThrow(() -> validator.validateReadyForPublication(exam));
    }

    @Test
    void rejectsPublicationWhenQuestionTotalDoesNotEqualMaxMarks() {
        Examination exam = new Examination();
        exam.setMaximumMarks(60);
        exam.setPassingMarks(24);
        exam.setStartTime(LocalDateTime.now().plusHours(1));
        exam.setClosingTime(LocalDateTime.now().plusHours(3));

        Question q1 = new Question();
        q1.setMarks(50);
        exam.getQuestions().add(q1);

        assertThrows(BusinessValidationException.class, () -> validator.validateReadyForPublication(exam));
    }
}
