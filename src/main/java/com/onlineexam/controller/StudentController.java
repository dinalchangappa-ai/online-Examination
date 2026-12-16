package com.onlineexam.controller;

import com.onlineexam.entity.*;
import com.onlineexam.exception.ResourceNotFoundException;
import com.onlineexam.repository.*;
import com.onlineexam.service.ResultService;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;

import java.security.Principal;
import java.util.List;

@Controller
@RequestMapping("/student")
@PreAuthorize("hasRole('STUDENT')")
public class StudentController {

    private final StudentRepository studentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ExaminationRepository examinationRepository;
    private final ExamAttemptRepository attemptRepository;
    private final AnnouncementRepository announcementRepository;
    private final ResultRepository resultRepository;
    private final ResultService resultService;

    public StudentController(StudentRepository studentRepository,
                             EnrollmentRepository enrollmentRepository,
                             ExaminationRepository examinationRepository,
                             ExamAttemptRepository attemptRepository,
                             AnnouncementRepository announcementRepository,
                             ResultRepository resultRepository,
                             ResultService resultService) {
        this.studentRepository = studentRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.examinationRepository = examinationRepository;
        this.attemptRepository = attemptRepository;
        this.announcementRepository = announcementRepository;
        this.resultRepository = resultRepository;
        this.resultService = resultService;
    }

    @GetMapping("/dashboard")
    public String dashboard(Principal principal, Model model) {
        Student student = studentRepository.findByUserUsername(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Student profile not found"));

        List<Enrollment> enrollments = enrollmentRepository.findByStudentId(student.getId());
        List<Long> subjectIds = enrollments.stream().map(e -> e.getSubject().getId()).toList();
        List<Examination> availableExams = subjectIds.isEmpty()
                ? List.of()
                : examinationRepository.findBySubjectIdInAndPublishedTrue(subjectIds);
        List<ExamAttempt> attempts = attemptRepository.findByStudentIdOrderByStartedAtDesc(student.getId());
        List<Result> publishedResults = resultService.getPublishedResultsForStudent(student.getId());
        List<Announcement> announcements = announcementRepository
                .findByCourseIdOrCourseIsNullOrderByPostedAtDesc(student.getCourse().getId());

        model.addAttribute("student", student);
        model.addAttribute("enrollments", enrollments);
        model.addAttribute("examinations", availableExams);
        model.addAttribute("attempts", attempts);
        model.addAttribute("results", publishedResults);
        model.addAttribute("announcements", announcements);
        return "student/dashboard";
    }

    @GetMapping("/results/{resultId}/marksheet")
    public String printableMarksheet(@PathVariable Long resultId, Principal principal, Model model) {
        Student student = studentRepository.findByUserUsername(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Student profile not found"));
        Result result = resultRepository.findById(resultId)
                .orElseThrow(() -> new ResourceNotFoundException("Result not found"));
        if (!result.getStudent().getId().equals(student.getId()) || !result.isPublished()) {
            throw new ResourceNotFoundException("Published result not accessible.");
        }
        model.addAttribute("result", result);
        model.addAttribute("student", student);
        return "student/marksheet";
    }
}
