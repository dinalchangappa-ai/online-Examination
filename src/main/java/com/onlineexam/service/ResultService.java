package com.onlineexam.service;

import com.onlineexam.entity.*;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.exception.ResourceNotFoundException;
import com.onlineexam.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@Transactional
public class ResultService {

    private final ResultRepository resultRepository;
    private final StudentAnswerRepository answerRepository;
    private final ExamAttemptRepository attemptRepository;
    private final ExaminationRepository examinationRepository;

    public ResultService(ResultRepository resultRepository,
                         StudentAnswerRepository answerRepository,
                         ExamAttemptRepository attemptRepository,
                         ExaminationRepository examinationRepository) {
        this.resultRepository = resultRepository;
        this.answerRepository = answerRepository;
        this.attemptRepository = attemptRepository;
        this.examinationRepository = examinationRepository;
    }

    public Result evaluateObjectiveAndComputeResult(ExamAttempt attempt) {
        List<StudentAnswer> answers = answerRepository.findByAttemptId(attempt.getId());
        double objectiveTotal = 0.0;
        double descriptiveTotal = 0.0;
        boolean anyUngradedDescriptive = false;

        List<Question> examQuestions = attempt.getExamination().getQuestions();
        for (Question q : examQuestions) {
            if (!q.getQuestionType().isObjective()) {
                boolean graded = answers.stream()
                        .filter(a -> a.getQuestion().getId().equals(q.getId()))
                        .findFirst()
                        .map(StudentAnswer::isEvaluated)
                        .orElse(true); // Unanswered descriptive = 0
                if (!graded) {
                    anyUngradedDescriptive = true;
                }
            }
        }

        for (StudentAnswer ans : answers) {
            Question q = ans.getQuestion();
            if (q.getQuestionType().isObjective()) {
                boolean correct = ans.getSelectedOption() != null && ans.getSelectedOption().isCorrect();
                double awarded = correct ? q.getMarks() : 0.0;
                ans.setMarksAwarded(awarded);
                ans.setEvaluated(true);
                answerRepository.save(ans);
                objectiveTotal += awarded;
            } else if (ans.isEvaluated() && ans.getMarksAwarded() != null) {
                descriptiveTotal += ans.getMarksAwarded();
            }
        }

        return upsertResult(attempt, objectiveTotal, descriptiveTotal, !anyUngradedDescriptive);
    }

    public Result gradeDescriptiveAnswer(Long answerId, double marksAwarded, String remarks) {
        StudentAnswer ans = answerRepository.findById(answerId)
                .orElseThrow(() -> new ResourceNotFoundException("Student answer not found"));
        Question q = ans.getQuestion();
        if (q.getQuestionType().isObjective()) {
            throw new BusinessValidationException("Objective questions are evaluated automatically.");
        }
        if (marksAwarded < 0 || marksAwarded > q.getMarks()) {
            throw new BusinessValidationException(
                "Marks awarded must be between 0 and question maximum marks (" + q.getMarks() + ")."
            );
        }
        ans.setMarksAwarded(marksAwarded);
        ans.setFacultyRemarks(remarks);
        ans.setEvaluated(true);
        answerRepository.save(ans);

        return evaluateObjectiveAndComputeResult(ans.getAttempt());
    }

    private Result upsertResult(ExamAttempt attempt, double objectiveMarks, double descriptiveMarks, boolean fullyGraded) {
        Examination exam = attempt.getExamination();
        Result result = resultRepository.findByAttemptId(attempt.getId()).orElseGet(Result::new);
        result.setAttempt(attempt);
        result.setExamination(exam);
        result.setStudent(attempt.getStudent());
        result.setObjectiveMarks(objectiveMarks);
        result.setDescriptiveMarks(descriptiveMarks);

        double total = objectiveMarks + descriptiveMarks;
        result.setTotalMarksObtained(total);
        result.setMaximumMarks(exam.getMaximumMarks());
        double pct = exam.getMaximumMarks() > 0 ? Math.round((total * 10000.0) / exam.getMaximumMarks()) / 100.0 : 0.0;
        result.setPercentage(pct);
        result.setPassed(total >= exam.getPassingMarks());
        result.setDescriptiveFullyGraded(fullyGraded);
        result.setCalculatedAt(LocalDateTime.now());
        if (fullyGraded) {
            attempt.setStatus(AttemptStatus.EVALUATED);
            attemptRepository.save(attempt);
        }
        return resultRepository.save(result);
    }

    public void publishExaminationResults(Long examId) {
        Examination exam = examinationRepository.findById(examId)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found"));
        List<Result> results = resultRepository.findByExaminationIdOrderByTotalMarksObtainedDesc(examId);
        for (Result r : results) {
            r.setPublished(true);
            r.setPublishedAt(LocalDateTime.now());
            resultRepository.save(r);
        }
        exam.setResultsPublished(true);
        examinationRepository.save(exam);
    }

    public Result getResultByAttempt(Long attemptId) {
        return resultRepository.findByAttemptId(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Result not found for attempt"));
    }

    public List<Result> getPublishedResultsForStudent(Long studentId) {
        return resultRepository.findByStudentIdAndPublishedTrueOrderByCalculatedAtDesc(studentId);
    }
}
