package com.onlineexam.controller;

import com.onlineexam.dto.ExaminationDto;
import com.onlineexam.dto.QuestionDto;
import com.onlineexam.entity.*;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.exception.ResourceNotFoundException;
import com.onlineexam.repository.*;
import com.onlineexam.service.*;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.security.Principal;
import java.util.List;

@Controller
@RequestMapping("/faculty")
@PreAuthorize("hasRole('FACULTY')")
public class FacultyController {

    private final FacultyRepository facultyRepository;
    private final FacultySubjectRepository facultySubjectRepository;
    private final ExaminationRepository examinationRepository;
    private final AcademicYearRepository academicYearRepository;
    private final ExamAttemptRepository attemptRepository;
    private final StudentAnswerRepository answerRepository;
    private final ResultRepository resultRepository;
    private final AnnouncementRepository announcementRepository;
    private final ExamManagementService examManagementService;
    private final ResultService resultService;

    public FacultyController(FacultyRepository facultyRepository,
                             FacultySubjectRepository facultySubjectRepository,
                             ExaminationRepository examinationRepository,
                             AcademicYearRepository academicYearRepository,
                             ExamAttemptRepository attemptRepository,
                             StudentAnswerRepository answerRepository,
                             ResultRepository resultRepository,
                             AnnouncementRepository announcementRepository,
                             ExamManagementService examManagementService,
                             ResultService resultService) {
        this.facultyRepository = facultyRepository;
        this.facultySubjectRepository = facultySubjectRepository;
        this.examinationRepository = examinationRepository;
        this.academicYearRepository = academicYearRepository;
        this.attemptRepository = attemptRepository;
        this.answerRepository = answerRepository;
        this.resultRepository = resultRepository;
        this.announcementRepository = announcementRepository;
        this.examManagementService = examManagementService;
        this.resultService = resultService;
    }

    @GetMapping("/dashboard")
    public String dashboard(Principal principal, Model model) {
        Faculty faculty = facultyRepository.findByUserUsername(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Faculty profile not found"));

        List<FacultySubject> assignments = facultySubjectRepository.findByFacultyId(faculty.getId());
        List<Long> subjectIds = assignments.stream().map(fs -> fs.getSubject().getId()).toList();
        List<Examination> exams = subjectIds.isEmpty() ? List.of() : examinationRepository.findBySubjectIdIn(subjectIds);

        model.addAttribute("faculty", faculty);
        model.addAttribute("assignments", assignments);
        model.addAttribute("examinations", exams);
        model.addAttribute("academicYears", academicYearRepository.findAll());
        model.addAttribute("examTypes", ExamType.values());
        model.addAttribute("examDto", new ExaminationDto());
        model.addAttribute("announcements", announcementRepository.findAllByOrderByPostedAtDesc());
        return "faculty/dashboard";
    }

    @PostMapping("/exams")
    public String createExam(@Valid @ModelAttribute("examDto") ExaminationDto dto,
                             BindingResult bindingResult,
                             Principal principal,
                             RedirectAttributes ra) {
        if (bindingResult.hasErrors()) {
            String msg = bindingResult.getAllErrors().get(0).getDefaultMessage();
            ra.addFlashAttribute("errorMessage", msg);
            return "redirect:/faculty/dashboard";
        }
        Faculty faculty = facultyRepository.findByUserUsername(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Faculty profile not found"));
        try {
            Examination exam = examManagementService.createExamination(dto, faculty);
            ra.addFlashAttribute("successMessage", "Examination created. Now add questions totaling " + exam.getMaximumMarks() + " marks.");
            return "redirect:/faculty/exams/" + exam.getId() + "/questions";
        } catch (BusinessValidationException ex) {
            ra.addFlashAttribute("errorMessage", ex.getMessage());
            return "redirect:/faculty/dashboard";
        }
    }

    @GetMapping("/exams/{examId}/questions")
    public String manageQuestions(@PathVariable Long examId, Model model) {
        Examination exam = examinationRepository.findById(examId)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found"));
        QuestionDto qDto = new QuestionDto();
        qDto.setExaminationId(examId);
        qDto.setSubjectId(exam.getSubject().getId());

        model.addAttribute("exam", exam);
        model.addAttribute("questionDto", qDto);
        model.addAttribute("questionTypes", QuestionType.values());
        model.addAttribute("difficulties", DifficultyLevel.values());
        return "faculty/manage-questions";
    }

    @PostMapping("/exams/{examId}/questions")
    public String addQuestion(@PathVariable Long examId,
                              @Valid @ModelAttribute("questionDto") QuestionDto dto,
                              RedirectAttributes ra) {
        dto.setExaminationId(examId);
        try {
            examManagementService.addQuestion(dto);
            ra.addFlashAttribute("successMessage", "Question added to paper.");
        } catch (BusinessValidationException ex) {
            ra.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/faculty/exams/" + examId + "/questions";
    }

    @PostMapping("/exams/{examId}/publish")
    public String publishExam(@PathVariable Long examId, RedirectAttributes ra) {
        try {
            examManagementService.publishExamination(examId);
            ra.addFlashAttribute("successMessage", "Examination published for enrolled students.");
        } catch (BusinessValidationException ex) {
            ra.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/faculty/exams/" + examId + "/questions";
    }

    @GetMapping("/exams/{examId}/submissions")
    public String viewSubmissions(@PathVariable Long examId, Model model) {
        Examination exam = examinationRepository.findById(examId)
                .orElseThrow(() -> new ResourceNotFoundException("Examination not found"));
        List<ExamAttempt> attempts = attemptRepository.findByExaminationId(examId);
        List<Result> results = resultRepository.findByExaminationIdOrderByTotalMarksObtainedDesc(examId);

        model.addAttribute("exam", exam);
        model.addAttribute("attempts", attempts);
        model.addAttribute("results", results);
        return "faculty/submissions";
    }

    @GetMapping("/attempts/{attemptId}/evaluate")
    public String evaluateAttempt(@PathVariable Long attemptId, Model model) {
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Attempt not found"));
        List<StudentAnswer> answers = answerRepository.findByAttemptId(attemptId);
        model.addAttribute("attempt", attempt);
        model.addAttribute("answers", answers);
        return "faculty/evaluate-attempt";
    }

    @PostMapping("/answers/{answerId}/grade")
    public String gradeDescriptive(@PathVariable Long answerId,
                                   @RequestParam double marksAwarded,
                                   @RequestParam(required = false) String remarks,
                                   @RequestParam Long attemptId,
                                   RedirectAttributes ra) {
        try {
            resultService.gradeDescriptiveAnswer(answerId, marksAwarded, remarks);
            ra.addFlashAttribute("successMessage", "Descriptive answer evaluated and total updated.");
        } catch (BusinessValidationException ex) {
            ra.addFlashAttribute("errorMessage", ex.getMessage());
        }
        return "redirect:/faculty/attempts/" + attemptId + "/evaluate";
    }

    @PostMapping("/exams/{examId}/publish-results")
    public String publishResults(@PathVariable Long examId, RedirectAttributes ra) {
        resultService.publishExaminationResults(examId);
        ra.addFlashAttribute("successMessage", "Examination results published to students.");
        return "redirect:/faculty/exams/" + examId + "/submissions";
    }
}
