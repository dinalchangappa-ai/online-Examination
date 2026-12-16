package com.onlineexam.controller;

import com.onlineexam.entity.Branch;
import com.onlineexam.service.AcademicService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/public")
public class ApiPublicController {

    private final AcademicService academicService;

    public ApiPublicController(AcademicService academicService) {
        this.academicService = academicService;
    }

    @GetMapping("/branches")
    public List<Map<String, Object>> getBranches(@RequestParam Long courseId) {
        return academicService.getBranchesByCourse(courseId).stream()
                .map(b -> Map.<String, Object>of("id", b.getId(), "name", b.getName(), "code", b.getCode()))
                .toList();
    }
}
