package com.onlineexam.integration;

import com.onlineexam.dto.ExaminationDto;
import com.onlineexam.entity.*;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.repository.*;
import com.onlineexam.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@Transactional
class ExamWorkflowIntegrationTest {

    @Autowired private ExamManagementService examManagementService;
    @Autowired private ExamEngineService examEngineService;
    @Autowired private ResultService resultService;
    @Autowired private SubjectRepository subjectRepository;
    @Autowired private AcademicYearRepository academicYearRepository;
    @Autowired private FacultyRepository facultyRepository;
    @Autowired private StudentRepository studentRepository;
    @Autowired private ExaminationRepository examinationRepository;

    @Test
    void rejectsExamCreationUnderFiftyMarks() {
        Subject subj = subjectRepository.findByCode("CS501").orElseThrow();
        AcademicYear ay = academicYearRepository.findByCurrentYearTrue().orElseThrow();
        Faculty fac = facultyRepository.findByEmployeeCode("FAC-CS-101").orElseThrow();

        ExaminationDto dto = new ExaminationDto();
        dto.setTitle("Short Quiz");
        dto.setExamType(ExamType.UNIT_TEST);
        dto.setSubjectId(subj.getId());
        dto.setAcademicYearId(ay.getId());
        dto.setStartTime(LocalDateTime.now().plusDays(1));
        dto.setClosingTime(LocalDateTime.now().plusDays(2));
        dto.setDurationMinutes(30);
        dto.setMaximumMarks(25);
        dto.setPassingMarks(10);

        BusinessValidationException ex = assertThrows(
                BusinessValidationException.class,
                () -> examManagementService.createExamination(dto, fac)
        );
        assertEquals("An examination must contain a minimum of 50 total marks.", ex.getMessage());
    }

    @Test
    void enforcesDuplicateSubmissionAndUnpublishedResultGating() {
        Student student = studentRepository.findByRegistrationNumber("1CR22CS014").orElseThrow();
        Examination dbmsExam = examinationRepository.findAll().stream()
                .filter(e -> e.getSubject().getCode().equals("CS501"))
                .findFirst().orElseThrow();

        ExamAttempt attempt = examEngineService.startOrResumeExam(dbmsExam.getId(), student);
        Question firstObj = dbmsExam.getQuestions().stream()
                .filter(q -> q.getQuestionType().isObjective())
                .findFirst().orElseThrow();
        QuestionOption correctOpt = firstObj.getOptions().stream()
                .filter(QuestionOption::isCorrect)
                .findFirst().orElseThrow();

        examEngineService.saveAnswer(attempt.getId(), student, firstObj.getId(), correctOpt.getId(), null, false, false);
        Result result = examEngineService.submitAttempt(attempt.getId(), student, false);

        assertEquals(firstObj.getMarks(), result.getObjectiveMarks());
        assertFalse(result.isPublished());
        assertTrue(resultService.getPublishedResultsForStudent(student.getId()).stream()
                .noneMatch(r -> r.getId().equals(result.getId())));

        assertThrows(
                BusinessValidationException.class,
                () -> examEngineService.startOrResumeExam(dbmsExam.getId(), student)
        );

        resultService.publishExaminationResults(dbmsExam.getId());
        assertTrue(resultService.getPublishedResultsForStudent(student.getId()).stream()
                .anyMatch(r -> r.getId().equals(result.getId())));
    }
}
