package com.onlineexam.service;

import com.onlineexam.entity.*;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.exception.ResourceNotFoundException;
import com.onlineexam.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
@Transactional
public class ExamEngineService {

    private final ExaminationRepository examinationRepository;
    private final ExamAttemptRepository attemptRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final QuestionRepository questionRepository;
    private final QuestionOptionRepository optionRepository;
    private final StudentAnswerRepository answerRepository;
    private final ResultService resultService;

    public ExamEngineService(ExaminationRepository examinationRepository,
                             ExamAttemptRepository attemptRepository,
                             EnrollmentRepository enrollmentRepository,
                             QuestionRepository questionRepository,
                             QuestionOptionRepository optionRepository,
                             StudentAnswerRepository answerRepository,
                             ResultService resultService) {
        this.examinationRepository = examinationRepository;
        this.attemptRepository = attemptRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.questionRepository = questionRepository;
        this.optionRepository = optionRepository;
        this.answerRepository = answerRepository;
        this.resultService = resultService;
    }

    public ExamAttempt startOrResumeExam(Long examId, Student student) {
        Examination exam = examinationRepository.findById(examId)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found"));

        if (!exam.isPublished()) {
            throw new BusinessValidationException("This examination is not published yet.");
        }

        boolean enrolled = enrollmentRepository.existsByStudentIdAndSubjectIdAndAcademicYearId(
                student.getId(), exam.getSubject().getId(), exam.getAcademicYear().getId());
        if (!enrolled) {
            throw new BusinessValidationException("You are not enrolled in this subject.");
        }

        LocalDateTime now = LocalDateTime.now();
        Optional<ExamAttempt> existing = attemptRepository.findByExaminationIdAndStudentId(examId, student.getId());
        if (existing.isPresent()) {
            ExamAttempt attempt = existing.get();
            if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
                throw new BusinessValidationException("You have already submitted this examination.");
            }
            if (now.isAfter(attempt.getDeadlineAt())) {
                submitAttemptInternal(attempt, AttemptStatus.AUTO_SUBMITTED);
                throw new BusinessValidationException("Examination time expired. Your answers have been automatically submitted.");
            }
            return attempt;
        }

        if (now.isBefore(exam.getStartTime())) {
            throw new BusinessValidationException("Examination has not started yet. Scheduled at: " + exam.getStartTime());
        }
        if (now.isAfter(exam.getClosingTime())) {
            throw new BusinessValidationException("Examination window has closed.");
        }

        List<Question> questions = new ArrayList<>(questionRepository.findByExaminationIdOrderByIdAsc(examId));
        if (questions.isEmpty()) {
            throw new BusinessValidationException("No questions configured for this examination.");
        }
        if (exam.isRandomizeQuestions()) {
            Collections.shuffle(questions);
        }

        String orderCsv = questions.stream()
                .map(q -> String.valueOf(q.getId()))
                .collect(Collectors.joining(","));

        LocalDateTime durationDeadline = now.plusMinutes(exam.getDurationMinutes());
        LocalDateTime effectiveDeadline = durationDeadline.isBefore(exam.getClosingTime())
                ? durationDeadline
                : exam.getClosingTime();

        ExamAttempt attempt = new ExamAttempt();
        attempt.setExamination(exam);
        attempt.setStudent(student);
        attempt.setStartedAt(now);
        attempt.setDeadlineAt(effectiveDeadline);
        attempt.setStatus(AttemptStatus.IN_PROGRESS);
        attempt.setQuestionOrderCsv(orderCsv);
        return attemptRepository.save(attempt);
    }

    public List<Question> getOrderedQuestionsForAttempt(ExamAttempt attempt) {
        if (attempt.getQuestionOrderCsv() == null || attempt.getQuestionOrderCsv().isBlank()) {
            return questionRepository.findByExaminationIdOrderByIdAsc(attempt.getExamination().getId());
        }
        Map<Long, Question> byId = questionRepository.findByExaminationIdOrderByIdAsc(attempt.getExamination().getId())
                .stream().collect(Collectors.toMap(Question::getId, q -> q));
        List<Question> ordered = new ArrayList<>();
        for (String idStr : attempt.getQuestionOrderCsv().split(",")) {
            Question q = byId.get(Long.parseLong(idStr.trim()));
            if (q != null) {
                ordered.add(q);
            }
        }
        return ordered;
    }

    public long getRemainingSeconds(ExamAttempt attempt) {
        long seconds = Duration.between(LocalDateTime.now(), attempt.getDeadlineAt()).getSeconds();
        return Math.max(0L, seconds);
    }

    public StudentAnswer saveAnswer(Long attemptId, Student student, Long questionId,
                                    Long selectedOptionId, String answerText,
                                    boolean markForReview, boolean clearAnswer) {
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Exam attempt not found"));

        if (!attempt.getStudent().getId().equals(student.getId())) {
            throw new BusinessValidationException("Unauthorized attempt access.");
        }
        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
            throw new BusinessValidationException("Examination is already submitted.");
        }
        if (LocalDateTime.now().isAfter(attempt.getDeadlineAt())) {
            submitAttemptInternal(attempt, AttemptStatus.AUTO_SUBMITTED);
            throw new BusinessValidationException("Deadline expired; examination auto-submitted.");
        }

        Question question = questionRepository.findById(questionId)
                .orElseThrow(() -> new ResourceNotFoundException("Question not found"));

        StudentAnswer ans = answerRepository.findByAttemptIdAndQuestionId(attemptId, questionId)
                .orElseGet(() -> {
                    StudentAnswer sa = new StudentAnswer();
                    sa.setAttempt(attempt);
                    sa.setQuestion(question);
                    return sa;
                });

        if (clearAnswer) {
            ans.setSelectedOption(null);
            ans.setAnswerText(null);
            ans.setMarkedForReview(markForReview);
        } else {
            if (selectedOptionId != null) {
                QuestionOption option = optionRepository.findById(selectedOptionId)
                        .orElseThrow(() -> new ResourceNotFoundException("Option not found"));
                ans.setSelectedOption(option);
            }
            if (answerText != null) {
                ans.setAnswerText(answerText);
            }
            ans.setMarkedForReview(markForReview);
        }
        ans.setSavedAt(LocalDateTime.now());
        return answerRepository.save(ans);
    }

    public Result submitAttempt(Long attemptId, Student student, boolean autoTimeout) {
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Exam attempt not found"));
        if (!attempt.getStudent().getId().equals(student.getId())) {
            throw new BusinessValidationException("Unauthorized attempt submission.");
        }
        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
            return resultService.getResultByAttempt(attemptId);
        }
        AttemptStatus status = (autoTimeout || LocalDateTime.now().isAfter(attempt.getDeadlineAt()))
                ? AttemptStatus.AUTO_SUBMITTED
                : AttemptStatus.SUBMITTED;
        return submitAttemptInternal(attempt, status);
    }

    private Result submitAttemptInternal(ExamAttempt attempt, AttemptStatus finalStatus) {
        attempt.setSubmittedAt(LocalDateTime.now());
        attempt.setStatus(finalStatus);
        attemptRepository.save(attempt);
        return resultService.evaluateObjectiveAndComputeResult(attempt);
    }
}
