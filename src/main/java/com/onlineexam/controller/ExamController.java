package com.onlineexam.controller;

import com.onlineexam.entity.*;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.exception.ResourceNotFoundException;
import com.onlineexam.repository.*;
import com.onlineexam.service.ExamEngineService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.security.Principal;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Controller
@RequestMapping("/student")
@PreAuthorize("hasRole('STUDENT')")
public class ExamController {

    private final StudentRepository studentRepository;
    private final ExamAttemptRepository attemptRepository;
    private final StudentAnswerRepository answerRepository;
    private final ExamEngineService examEngineService;

    public ExamController(StudentRepository studentRepository,
                          ExamAttemptRepository attemptRepository,
                          StudentAnswerRepository answerRepository,
                          ExamEngineService examEngineService) {
        this.studentRepository = studentRepository;
        this.attemptRepository = attemptRepository;
        this.answerRepository = answerRepository;
        this.examEngineService = examEngineService;
    }

    @PostMapping("/exams/{examId}/start")
    public String startExam(@PathVariable Long examId, Principal principal, RedirectAttributes ra) {
        Student student = studentRepository.findByUserUsername(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Student profile not found"));
        try {
            ExamAttempt attempt = examEngineService.startOrResumeExam(examId, student);
            return "redirect:/student/attempts/" + attempt.getId();
        } catch (BusinessValidationException ex) {
            ra.addFlashAttribute("errorMessage", ex.getMessage());
            return "redirect:/student/dashboard";
        }
    }

    @GetMapping("/attempts/{attemptId}")
    public String examInterface(@PathVariable Long attemptId, Principal principal, Model model, RedirectAttributes ra) {
        Student student = studentRepository.findByUserUsername(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Student profile not found"));
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Attempt not found"));
        if (!attempt.getStudent().getId().equals(student.getId())) {
            throw new BusinessValidationException("Unauthorized attempt access.");
        }
        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
            ra.addFlashAttribute("successMessage", "This examination has been submitted.");
            return "redirect:/student/dashboard";
        }

        List<Question> questions = examEngineService.getOrderedQuestionsForAttempt(attempt);
        Map<Long, StudentAnswer> answerMap = answerRepository.findByAttemptId(attemptId).stream()
                .collect(Collectors.toMap(a -> a.getQuestion().getId(), a -> a));

        model.addAttribute("attempt", attempt);
        model.addAttribute("exam", attempt.getExamination());
        model.addAttribute("student", student);
        model.addAttribute("questions", questions);
        model.addAttribute("answerMap", answerMap);
        model.addAttribute("remainingSeconds", examEngineService.getRemainingSeconds(attempt));
        return "student/exam-runner";
    }

    @PostMapping("/attempts/{attemptId}/save")
    @ResponseBody
    public ResponseEntity<Map<String, Object>> saveAnswer(@PathVariable Long attemptId,
                                                          @RequestParam Long questionId,
                                                          @RequestParam(required = false) Long selectedOptionId,
                                                          @RequestParam(required = false) String answerText,
                                                          @RequestParam(defaultValue = "false") boolean markForReview,
                                                          @RequestParam(defaultValue = "false") boolean clearAnswer,
                                                          Principal principal) {
        Student student = studentRepository.findByUserUsername(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
        StudentAnswer saved = examEngineService.saveAnswer(
                attemptId, student, questionId, selectedOptionId, answerText, markForReview, clearAnswer);
        return ResponseEntity.ok(Map.of(
                "status", "saved",
                "questionId", questionId,
                "markedForReview", saved.isMarkedForReview()
        ));
    }

    @PostMapping("/attempts/{attemptId}/submit")
    public String submitExam(@PathVariable Long attemptId,
                             @RequestParam(defaultValue = "false") boolean autoTimeout,
                             Principal principal,
                             RedirectAttributes ra) {
        Student student = studentRepository.findByUserUsername(principal.getName())
                .orElseThrow(() -> new ResourceNotFoundException("Student not found"));
        examEngineService.submitAttempt(attemptId, student, autoTimeout);
        ra.addFlashAttribute("successMessage",
                "Examination submitted successfully. Results will appear once published by faculty.");
        return "redirect:/student/dashboard";
    }
}
