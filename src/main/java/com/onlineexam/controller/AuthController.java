package com.onlineexam.controller;

import com.onlineexam.dto.StudentRegistrationDto;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.service.AcademicService;
import com.onlineexam.service.UserService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
public class AuthController {

    private final AcademicService academicService;
    private final UserService userService;

    public AuthController(AcademicService academicService, UserService userService) {
        this.academicService = academicService;
        this.userService = userService;
    }

    @GetMapping("/")
    public String home(Authentication authentication) {
        if (authentication != null && authentication.isAuthenticated()) {
            boolean isAdmin = authentication.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
            if (isAdmin) return "redirect:/admin/dashboard";
            boolean isFaculty = authentication.getAuthorities().stream().anyMatch(a -> a.getAuthority().equals("ROLE_FACULTY"));
            if (isFaculty) return "redirect:/faculty/dashboard";
            return "redirect:/student/dashboard";
        }
        return "redirect:/login";
    }

    @GetMapping("/login")
    public String loginPage() {
        return "auth/login";
    }

    @GetMapping("/register")
    public String registerPage(Model model) {
        model.addAttribute("studentDto", new StudentRegistrationDto());
        populateRegistrationOptions(model);
        return "auth/register";
    }

    @PostMapping("/register")
    public String registerStudent(@Valid @ModelAttribute("studentDto") StudentRegistrationDto dto,
                                  BindingResult result,
                                  Model model,
                                  RedirectAttributes redirectAttributes) {
        if (result.hasErrors()) {
            populateRegistrationOptions(model);
            return "auth/register";
        }
        try {
            userService.registerStudent(dto);
            redirectAttributes.addFlashAttribute("successMessage", "Registration successful. Please sign in.");
            return "redirect:/login";
        } catch (BusinessValidationException ex) {
            model.addAttribute("errorMessage", ex.getMessage());
            populateRegistrationOptions(model);
            return "auth/register";
        }
    }

    private void populateRegistrationOptions(Model model) {
        model.addAttribute("courses", academicService.getAllCourses());
        model.addAttribute("branches", academicService.getAllBranches());
        model.addAttribute("semesters", academicService.getAllSemesters());
        model.addAttribute("academicYears", academicService.getAllAcademicYears());
    }
}
