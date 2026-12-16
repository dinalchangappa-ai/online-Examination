package com.onlineexam.controller;

import com.onlineexam.entity.*;
import com.onlineexam.repository.*;
import com.onlineexam.service.*;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.security.Principal;

@Controller
@RequestMapping("/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AcademicService academicService;
    private final UserService userService;
    private final ExamManagementService examManagementService;
    private final ReportService reportService;
    private final StudentRepository studentRepository;
    private final FacultyRepository facultyRepository;
    private final ExaminationRepository examinationRepository;
    private final ResultRepository resultRepository;
    private final AnnouncementRepository announcementRepository;
    private final UserRepository userRepository;
    private final FacultySubjectRepository facultySubjectRepository;

    public AdminController(AcademicService academicService,
                           UserService userService,
                           ExamManagementService examManagementService,
                           ReportService reportService,
                           StudentRepository studentRepository,
                           FacultyRepository facultyRepository,
                           ExaminationRepository examinationRepository,
                           ResultRepository resultRepository,
                           AnnouncementRepository announcementRepository,
                           UserRepository userRepository,
                           FacultySubjectRepository facultySubjectRepository) {
        this.academicService = academicService;
        this.userService = userService;
        this.examManagementService = examManagementService;
        this.reportService = reportService;
        this.studentRepository = studentRepository;
        this.facultyRepository = facultyRepository;
        this.examinationRepository = examinationRepository;
        this.resultRepository = resultRepository;
        this.announcementRepository = announcementRepository;
        this.userRepository = userRepository;
        this.facultySubjectRepository = facultySubjectRepository;
    }

    @GetMapping("/dashboard")
    public String dashboard(@RequestParam(required = false) Long courseId,
                            @RequestParam(required = false) Long semesterId,
                            @RequestParam(required = false) String query,
                            Model model) {
        model.addAttribute("studentCount", studentRepository.count());
        model.addAttribute("facultyCount", facultyRepository.count());
        model.addAttribute("courseCount", academicService.getAllCourses().size());
        model.addAttribute("subjectCount", academicService.getAllSubjects().size());
        model.addAttribute("examCount", examinationRepository.count());

        model.addAttribute("courses", academicService.getAllCourses());
        model.addAttribute("departments", academicService.getAllDepartments());
        model.addAttribute("branches", academicService.getAllBranches());
        model.addAttribute("semesters", academicService.getAllSemesters());
        model.addAttribute("academicYears", academicService.getAllAcademicYears());
        model.addAttribute("subjects", academicService.getAllSubjects());
        model.addAttribute("faculties", facultyRepository.findAll());
        model.addAttribute("facultyAssignments", facultySubjectRepository.findAll());
        model.addAttribute("students", userService.searchStudents(courseId, semesterId, query));
        model.addAttribute("examinations", examinationRepository.findAll());
        model.addAttribute("results", resultRepository.findAll());
        model.addAttribute("announcements", announcementRepository.findAllByOrderByPostedAtDesc());
        model.addAttribute("selectedCourseId", courseId);
        model.addAttribute("selectedSemesterId", semesterId);
        model.addAttribute("searchQuery", query);
        return "admin/dashboard";
    }

    @PostMapping("/courses")
    public String createCourse(@RequestParam String name,
                               @RequestParam String code,
                               @RequestParam String programCategory,
                               @RequestParam int durationSemesters,
                               RedirectAttributes ra) {
        Course course = new Course();
        course.setName(name.trim());
        course.setCode(code.trim().toUpperCase());
        course.setProgramCategory(programCategory);
        course.setDurationSemesters(durationSemesters);
        academicService.saveCourse(course);
        ra.addFlashAttribute("successMessage", "Course added successfully.");
        return "redirect:/admin/dashboard";
    }

    @PostMapping("/courses/{id}/delete")
    public String deleteCourse(@PathVariable Long id, RedirectAttributes ra) {
        academicService.deleteCourse(id);
        ra.addFlashAttribute("successMessage", "Course removed.");
        return "redirect:/admin/dashboard";
    }

    @PostMapping("/branches")
    public String createBranch(@RequestParam String name,
                               @RequestParam String code,
                               @RequestParam Long courseId,
                               @RequestParam(required = false) Long departmentId,
                               RedirectAttributes ra) {
        academicService.createBranch(name, code, courseId, departmentId);
        ra.addFlashAttribute("successMessage", "Branch created successfully.");
        return "redirect:/admin/dashboard";
    }

    @PostMapping("/subjects")
    public String createSubject(@RequestParam String name,
                                @RequestParam String code,
                                @RequestParam int credits,
                                @RequestParam Long courseId,
                                @RequestParam Long branchId,
                                @RequestParam Long semesterId,
                                RedirectAttributes ra) {
        academicService.createSubject(name, code, credits, courseId, branchId, semesterId);
        ra.addFlashAttribute("successMessage", "Subject created successfully.");
        return "redirect:/admin/dashboard";
    }

    @PostMapping("/assign-faculty")
    public String assignFaculty(@RequestParam Long facultyId,
                                @RequestParam Long subjectId,
                                @RequestParam Long academicYearId,
                                RedirectAttributes ra) {
        userService.assignFacultyToSubject(facultyId, subjectId, academicYearId);
        ra.addFlashAttribute("successMessage", "Faculty assigned to subject.");
        return "redirect:/admin/dashboard";
    }

    @PostMapping("/announcements")
    public String postAnnouncement(@RequestParam String title,
                                   @RequestParam String message,
                                   @RequestParam(required = false) Long courseId,
                                   Principal principal,
                                   RedirectAttributes ra) {
        Announcement ann = new Announcement();
        ann.setTitle(title.trim());
        ann.setMessage(message.trim());
        if (courseId != null) {
            academicService.getAllCourses().stream()
                    .filter(c -> c.getId().equals(courseId))
                    .findFirst().ifPresent(ann::setCourse);
        }
        userRepository.findByUsername(principal.getName()).ifPresent(ann::setPostedBy);
        announcementRepository.save(ann);
        ra.addFlashAttribute("successMessage", "Announcement published.");
        return "redirect:/admin/dashboard";
    }

    @GetMapping("/reports/csv")
    public ResponseEntity<byte[]> downloadCsv(@RequestParam(required = false) Long examId) {
        String csv = reportService.generateResultsCsv(examId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=examination-report.csv")
                .contentType(MediaType.parseMediaType("text/csv"))
                .body(csv.getBytes());
    }
}
