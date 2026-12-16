package com.onlineexam.service;

import com.onlineexam.dto.StudentRegistrationDto;
import com.onlineexam.entity.*;
import com.onlineexam.exception.BusinessValidationException;
import com.onlineexam.exception.ResourceNotFoundException;
import com.onlineexam.repository.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class UserService {

    private final UserRepository userRepository;
    private final RoleRepository roleRepository;
    private final StudentRepository studentRepository;
    private final FacultyRepository facultyRepository;
    private final CourseRepository courseRepository;
    private final BranchRepository branchRepository;
    private final SemesterRepository semesterRepository;
    private final AcademicYearRepository academicYearRepository;
    private final SubjectRepository subjectRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final FacultySubjectRepository facultySubjectRepository;
    private final DepartmentRepository departmentRepository;
    private final PasswordEncoder passwordEncoder;

    public UserService(UserRepository userRepository,
                       RoleRepository roleRepository,
                       StudentRepository studentRepository,
                       FacultyRepository facultyRepository,
                       CourseRepository courseRepository,
                       BranchRepository branchRepository,
                       SemesterRepository semesterRepository,
                       AcademicYearRepository academicYearRepository,
                       SubjectRepository subjectRepository,
                       EnrollmentRepository enrollmentRepository,
                       FacultySubjectRepository facultySubjectRepository,
                       DepartmentRepository departmentRepository,
                       PasswordEncoder passwordEncoder) {
        this.userRepository = userRepository;
        this.roleRepository = roleRepository;
        this.studentRepository = studentRepository;
        this.facultyRepository = facultyRepository;
        this.courseRepository = courseRepository;
        this.branchRepository = branchRepository;
        this.semesterRepository = semesterRepository;
        this.academicYearRepository = academicYearRepository;
        this.subjectRepository = subjectRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.facultySubjectRepository = facultySubjectRepository;
        this.departmentRepository = departmentRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public Student registerStudent(StudentRegistrationDto dto) {
        if (userRepository.existsByUsername(dto.getUsername())) {
            throw new BusinessValidationException("Username is already taken.");
        }
        if (userRepository.existsByEmail(dto.getEmail())) {
            throw new BusinessValidationException("Email is already registered.");
        }
        if (studentRepository.existsByRegistrationNumber(dto.getRegistrationNumber())) {
            throw new BusinessValidationException("Registration number already exists.");
        }

        Role studentRole = roleRepository.findByName(RoleName.ROLE_STUDENT)
                .orElseThrow(() -> new ResourceNotFoundException("Student role missing"));

        User user = new User();
        user.setUsername(dto.getUsername().trim());
        user.setEmail(dto.getEmail().trim());
        user.setFullName(dto.getFullName().trim());
        user.setPasswordHash(passwordEncoder.encode(dto.getPassword()));
        user.setRole(studentRole);
        user = userRepository.save(user);

        Course course = courseRepository.findById(dto.getCourseId())
                .orElseThrow(() -> new ResourceNotFoundException("Course not found"));
        Branch branch = branchRepository.findById(dto.getBranchId())
                .orElseThrow(() -> new ResourceNotFoundException("Branch not found"));
        Semester semester = semesterRepository.findById(dto.getSemesterId())
                .orElseThrow(() -> new ResourceNotFoundException("Semester not found"));
        AcademicYear year = academicYearRepository.findById(dto.getAcademicYearId())
                .orElseThrow(() -> new ResourceNotFoundException("Academic year not found"));

        Student student = new Student();
        student.setUser(user);
        student.setRegistrationNumber(dto.getRegistrationNumber().trim().toUpperCase());
        student.setCourse(course);
        student.setBranch(branch);
        student.setSemester(semester);
        student.setAcademicYear(year);
        student.setPhone(dto.getPhone());
        student = studentRepository.save(student);

        // Auto-enroll student into matching subjects for course + branch + semester
        List<Subject> matchingSubjects = subjectRepository.findByCourseIdAndBranchIdAndSemesterId(
                course.getId(), branch.getId(), semester.getId());
        for (Subject subject : matchingSubjects) {
            if (!enrollmentRepository.existsByStudentIdAndSubjectIdAndAcademicYearId(
                    student.getId(), subject.getId(), year.getId())) {
                Enrollment enrollment = new Enrollment();
                enrollment.setStudent(student);
                enrollment.setSubject(subject);
                enrollment.setAcademicYear(year);
                enrollmentRepository.save(enrollment);
            }
        }
        return student;
    }

    public Faculty createFaculty(String fullName, String username, String email, String password,
                                 String employeeCode, String designation, Long departmentId) {
        if (userRepository.existsByUsername(username) || userRepository.existsByEmail(email)) {
            throw new BusinessValidationException("Username or email already exists.");
        }
        Role facultyRole = roleRepository.findByName(RoleName.ROLE_FACULTY)
                .orElseThrow(() -> new ResourceNotFoundException("Faculty role missing"));

        User user = new User();
        user.setFullName(fullName.trim());
        user.setUsername(username.trim());
        user.setEmail(email.trim());
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(facultyRole);
        user = userRepository.save(user);

        Faculty faculty = new Faculty();
        faculty.setUser(user);
        faculty.setEmployeeCode(employeeCode.trim().toUpperCase());
        faculty.setDesignation(designation);
        if (departmentId != null) {
            faculty.setDepartment(departmentRepository.findById(departmentId).orElse(null));
        }
        return facultyRepository.save(faculty);
    }

    public void assignFacultyToSubject(Long facultyId, Long subjectId, Long academicYearId) {
        if (facultySubjectRepository.existsByFacultyIdAndSubjectId(facultyId, subjectId)) {
            return;
        }
        Faculty faculty = facultyRepository.findById(facultyId)
                .orElseThrow(() -> new ResourceNotFoundException("Faculty not found"));
        Subject subject = subjectRepository.findById(subjectId)
                .orElseThrow(() -> new ResourceNotFoundException("Subject not found"));
        AcademicYear year = academicYearRepository.findById(academicYearId)
                .orElseThrow(() -> new ResourceNotFoundException("Academic year not found"));

        FacultySubject fs = new FacultySubject();
        fs.setFaculty(faculty);
        fs.setSubject(subject);
        fs.setAcademicYear(year);
        facultySubjectRepository.save(fs);
    }

    public List<Student> searchStudents(Long courseId, Long semesterId, String query) {
        String cleanQuery = (query == null || query.isBlank()) ? null : query.trim();
        return studentRepository.searchStudents(courseId, semesterId, cleanQuery);
    }
}
