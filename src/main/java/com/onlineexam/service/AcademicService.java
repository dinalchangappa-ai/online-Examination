package com.onlineexam.service;

import com.onlineexam.entity.*;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.exception.ResourceNotFoundException;
import com.onlineexam.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class AcademicService {

    private final CourseRepository courseRepository;
    private final DepartmentRepository departmentRepository;
    private final BranchRepository branchRepository;
    private final SemesterRepository semesterRepository;
    private final AcademicYearRepository academicYearRepository;
    private final SubjectRepository subjectRepository;
    private final ExaminationRepository examinationRepository;

    public AcademicService(CourseRepository courseRepository,
                           DepartmentRepository departmentRepository,
                           BranchRepository branchRepository,
                           SemesterRepository semesterRepository,
                           AcademicYearRepository academicYearRepository,
                           SubjectRepository subjectRepository,
                           ExaminationRepository examinationRepository) {
        this.courseRepository = courseRepository;
        this.departmentRepository = departmentRepository;
        this.branchRepository = branchRepository;
        this.semesterRepository = semesterRepository;
        this.academicYearRepository = academicYearRepository;
        this.subjectRepository = subjectRepository;
        this.examinationRepository = examinationRepository;
    }

    public List<Course> getAllCourses() { return courseRepository.findAll(); }
    public List<Department> getAllDepartments() { return departmentRepository.findAll(); }
    public List<Branch> getAllBranches() { return branchRepository.findAll(); }
    public List<Branch> getBranchesByCourse(Long courseId) { return branchRepository.findByCourseId(courseId); }
    public List<Semester> getAllSemesters() { return semesterRepository.findAll(); }
    public List<AcademicYear> getAllAcademicYears() { return academicYearRepository.findAll(); }
    public List<Subject> getAllSubjects() { return subjectRepository.findAll(); }

    public Course saveCourse(Course course) { return courseRepository.save(course); }
    public Department saveDepartment(Department dept) { return departmentRepository.save(dept); }
    public Semester saveSemester(Semester sem) { return semesterRepository.save(sem); }
    public AcademicYear saveAcademicYear(AcademicYear ay) { return academicYearRepository.save(ay); }

    public Branch createBranch(String name, String code, Long courseId, Long departmentId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found"));
        Branch branch = new Branch();
        branch.setName(name);
        branch.setCode(code.toUpperCase());
        branch.setCourse(course);
        if (departmentId != null) {
            branch.setDepartment(departmentRepository.findById(departmentId).orElse(null));
        }
        return branchRepository.save(branch);
    }

    public Subject createSubject(String name, String code, int credits, Long courseId, Long branchId, Long semesterId) {
        Course course = courseRepository.findById(courseId)
                .orElseThrow(() -> new ResourceNotFoundException("Course not found"));
        Branch branch = branchRepository.findById(branchId)
                .orElseThrow(() -> new ResourceNotFoundException("Branch not found"));
        Semester semester = semesterRepository.findById(semesterId)
                .orElseThrow(() -> new ResourceNotFoundException("Semester not found"));

        Subject subject = new Subject();
        subject.setName(name);
        subject.setCode(code.toUpperCase());
        subject.setCredits(credits);
        subject.setCourse(course);
        subject.setBranch(branch);
        subject.setSemester(semester);
        return subjectRepository.save(subject);
    }

    public void deleteSubject(Long subjectId) {
        if (examinationRepository.existsBySubjectId(subjectId)) {
            throw new BusinessValidationException("Cannot delete subject linked to existing examinations.");
        }
        subjectRepository.deleteById(subjectId);
    }

    public void deleteCourse(Long courseId) {
        if (!subjectRepository.findByCourseId(courseId).isEmpty() || !branchRepository.findByCourseId(courseId).isEmpty()) {
            throw new BusinessValidationException("Cannot delete course that has branches or subjects assigned.");
        }
        courseRepository.deleteById(courseId);
    }
}
