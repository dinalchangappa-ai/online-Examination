package com.onlineexam.validation;

import com.onlineexam.entity.Examination;
import com.onlineexam.exception.BusinessValidationException;
import org.springframework.stereotype.Component;

@Component
public class ExamMarksValidator {

    public static final int MINIMUM_EXAM_MARKS = 50;
    public static final String MINIMUM_MARKS_ERROR =
            "An examination must contain a minimum of 50 total marks.";

    public void validateMaximumMarks(int maximumMarks) {
        if (maximumMarks < MINIMUM_EXAM_MARKS) {
            throw new BusinessValidationException(MINIMUM_MARKS_ERROR);
        }
    }

    public void validateReadyForPublication(Examination exam) {
        validateMaximumMarks(exam.getMaximumMarks());
        int totalQuestionMarks = exam.getTotalQuestionMarks();
        if (totalQuestionMarks < MINIMUM_EXAM_MARKS) {
            throw new BusinessValidationException(MINIMUM_MARKS_ERROR);
        }
        if (totalQuestionMarks != exam.getMaximumMarks()) {
            throw new BusinessValidationException(
                "Total question marks (" + totalQuestionMarks + ") must equal examination maximum marks ("
                + exam.getMaximumMarks() + ")."
            );
        }
        if (exam.getClosingTime().isBefore(exam.getStartTime()) || exam.getClosingTime().isEqual(exam.getStartTime())) {
            throw new BusinessValidationException("Closing time must be after examination start time.");
        }
        if (exam.getPassingMarks() <= 0 || exam.getPassingMarks() > exam.getMaximumMarks()) {
            throw new BusinessValidationException("Passing marks must be between 1 and maximum marks.");
        }
    }
}
