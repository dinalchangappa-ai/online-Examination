package com.onlineexam.service;

import com.onlineexam.dto.ExaminationDto;
import com.onlineexam.dto.QuestionDto;
import com.onlineexam.entity.*;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.exception.ResourceNotFoundException;
import com.onlineexam.repository.*;
import com.onlineexam.validation.ExamMarksValidator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class ExamManagementService {

    private final ExaminationRepository examinationRepository;
    private final SubjectRepository subjectRepository;
    private final AcademicYearRepository academicYearRepository;
    private final QuestionRepository questionRepository;
    private final ExamMarksValidator marksValidator;

    public ExamManagementService(ExaminationRepository examinationRepository,
                                 SubjectRepository subjectRepository,
                                 AcademicYearRepository academicYearRepository,
                                 QuestionRepository questionRepository,
                                 ExamMarksValidator marksValidator) {
        this.examinationRepository = examinationRepository;
        this.subjectRepository = subjectRepository;
        this.academicYearRepository = academicYearRepository;
        this.questionRepository = questionRepository;
        this.marksValidator = marksValidator;
    }

    public Examination createExamination(ExaminationDto dto, Faculty creator) {
        marksValidator.validateMaximumMarks(dto.getMaximumMarks());
        if (dto.getClosingTime().isBefore(dto.getStartTime()) || dto.getClosingTime().isEqual(dto.getStartTime())) {
            throw new BusinessValidationException("Closing time must be after start time.");
        }
        if (dto.getPassingMarks() <= 0 || dto.getPassingMarks() > dto.getMaximumMarks()) {
            throw new BusinessValidationException("Passing marks must be between 1 and maximum marks.");
        }

        Subject subject = subjectRepository.findById(dto.getSubjectId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found"));
        AcademicYear year = academicYearRepository.findById(dto.getAcademicYearId())
                .orElseThrow(() -> new ResourceNotFoundException("Academic year not found"));

        Examination exam = new Examination();
        exam.setTitle(dto.getTitle().trim());
        exam.setExamType(dto.getExamType());
        exam.setSubject(subject);
        exam.setAcademicYear(year);
        exam.setCreatedBy(creator);
        exam.setStartTime(dto.getStartTime());
        exam.setClosingTime(dto.getClosingTime());
        exam.setDurationMinutes(dto.getDurationMinutes());
        exam.setMaximumMarks(dto.getMaximumMarks());
        exam.setPassingMarks(dto.getPassingMarks());
        exam.setTargetQuestionCount(dto.getTargetQuestionCount());
        exam.setRandomizeQuestions(dto.isRandomizeQuestions());
        exam.setRandomizeOptions(dto.isRandomizeOptions());
        exam.setInstructions(dto.getInstructions());
        exam.setPublished(false);
        return examinationRepository.save(exam);
    }

    public Question addQuestion(QuestionDto dto) {
        Subject subject = subjectRepository.findById(dto.getSubjectId())
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found"));

        Examination exam = null;
        if (dto.getExaminationId() != null) {
            exam = examinationRepository.findById(dto.getExaminationId())
                    .orElseThrow(() -> new ResourceNotFoundException("Examination not found"));
            int currentSum = exam.getTotalQuestionMarks();
            if (currentSum + dto.getMarks() > exam.getMaximumMarks()) {
                throw new BusinessValidationException(
                    "Adding this question (" + dto.getMarks() + " marks) exceeds examination maximum marks ("
                    + exam.getMaximumMarks() + ")."
                );
            }
        }

        Question question = new Question();
        question.setSubject(subject);
        question.setExamination(exam);
        question.setQuestionType(dto.getQuestionType());
        question.setQuestionText(dto.getQuestionText().trim());
        question.setTopic(dto.getTopic().trim());
        question.setDifficultyLevel(dto.getDifficultyLevel());
        question.setMarks(dto.getMarks());
        question.setReferenceExplanation(dto.getReferenceExplanation());

        if (dto.getQuestionType() == QuestionType.MCQ) {
            String[] texts = {dto.getOptionA(), dto.getOptionB(), dto.getOptionC(), dto.getOptionD()};
            String[] keys = {"A", "B", "C", "D"};
            for (int i = 0; i < 4; i++) {
                if (texts[i] == null || texts[i].isBlank()) {
                    throw new BusinessValidationException("All 4 options (A, B, C, D) are required for MCQ.");
                }
                QuestionOption opt = new QuestionOption();
                opt.setQuestion(question);
                opt.setOptionText(texts[i].trim());
                opt.setOptionOrder(i + 1);
                boolean isCorr = keys[i].equalsIgnoreCase(dto.getCorrectOption());
                opt.setCorrect(isCorr);
                if (isCorr) {
                    question.setCorrectAnswer(texts[i].trim());
                }
                question.getOptions().add(opt);
            }
        } else if (dto.getQuestionType() == QuestionType.TRUE_FALSE) {
            String corr = "TRUE".equalsIgnoreCase(dto.getCorrectOption()) ? "True" : "False";
            question.setCorrectAnswer(corr);
            for (int i = 0; i < 2; i++) {
                String label = i == 0 ? "True" : "False";
                QuestionOption opt = new QuestionOption();
                opt.setQuestion(question);
                opt.setOptionText(label);
                opt.setOptionOrder(i + 1);
                opt.setCorrect(label.equalsIgnoreCase(corr));
                question.getOptions().add(opt);
            }
        }

        return questionRepository.save(question);
    }

    public Examination publishExamination(Long examId) {
        Examination exam = examinationRepository.findById(examId)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found"));
        marksValidator.validateReadyForPublication(exam);
        exam.setPublished(true);
        return examinationRepository.save(exam);
    }

    public List<Examination> searchExaminations(Long subjectId, Long semesterId, String query) {
        String cleanQuery = (query == null || query.isBlank()) ? null : query.trim();
        return examinationRepository.searchExaminations(subjectId, semesterId, cleanQuery);
    }
}
