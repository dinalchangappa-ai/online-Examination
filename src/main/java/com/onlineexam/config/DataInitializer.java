package com.onlineexam.config;

import com.onlineexam.entity.*;
import com.onlineexam.repository.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Component
public class DataInitializer implements CommandLineRunner {

    @Value("${app.demo.seed:true}")
    private boolean seedDemoData;

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final AcademicYearRepository academicYearRepository;
    private final DepartmentRepository departmentRepository;
    private final CourseRepository courseRepository;
    private final BranchRepository branchRepository;
    private final SemesterRepository semesterRepository;
    private final SubjectRepository subjectRepository;
    private final FacultyRepository facultyRepository;
    private final StudentRepository studentRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final FacultySubjectRepository facultySubjectRepository;
    private final ExaminationRepository examinationRepository;
    private final QuestionRepository questionRepository;
    private final ExamAttemptRepository attemptRepository;
    private final StudentAnswerRepository answerRepository;
    private final ResultRepository resultRepository;
    private final AnnouncementRepository announcementRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(RoleRepository roleRepository,
                           UserRepository userRepository,
                           AcademicYearRepository academicYearRepository,
                           DepartmentRepository departmentRepository,
                           CourseRepository courseRepository,
                           BranchRepository branchRepository,
                           SemesterRepository semesterRepository,
                           SubjectRepository subjectRepository,
                           FacultyRepository facultyRepository,
                           StudentRepository studentRepository,
                           EnrollmentRepository enrollmentRepository,
                           FacultySubjectRepository facultySubjectRepository,
                           ExaminationRepository examinationRepository,
                           QuestionRepository questionRepository,
                           ExamAttemptRepository attemptRepository,
                           StudentAnswerRepository answerRepository,
                           ResultRepository resultRepository,
                           AnnouncementRepository announcementRepository,
                           PasswordEncoder passwordEncoder) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.academicYearRepository = academicYearRepository;
        this.departmentRepository = departmentRepository;
        this.courseRepository = courseRepository;
        this.branchRepository = branchRepository;
        this.semesterRepository = semesterRepository;
        this.subjectRepository = subjectRepository;
        this.facultyRepository = facultyRepository;
        this.studentRepository = studentRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.facultySubjectRepository = facultySubjectRepository;
        this.examinationRepository = examinationRepository;
        this.questionRepository = questionRepository;
        this.attemptRepository = attemptRepository;
        this.answerRepository = answerRepository;
        this.resultRepository = resultRepository;
        this.announcementRepository = announcementRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        if (!seedDemoData || userRepository.count() > 0) {
            return;
        }

        Role adminRole = roleRepository.save(new Role(RoleName.ROLE_ADMIN));
        Role facultyRole = roleRepository.save(new Role(RoleName.ROLE_FACULTY));
        Role studentRole = roleRepository.save(new Role(RoleName.ROLE_STUDENT));

        AcademicYear ay2526 = new AcademicYear();
        ay2526.setYearLabel("2025-2026");
        ay2526.setCurrentYear(true);
        ay2526 = academicYearRepository.save(ay2526);

        Semester sem1 = createSem(1, "Semester 1");
        Semester sem2 = createSem(2, "Semester 2");
        Semester sem3 = createSem(3, "Semester 3");
        Semester sem4 = createSem(4, "Semester 4");
        Semester sem5 = createSem(5, "Semester 5");

        Department deptCs = createDept("Computer Science & Engineering", "CS");
        Department deptMech = createDept("Mechanical Engineering", "ME");
        Department deptMgmt = createDept("Commerce & Management", "CM");
        Department deptEdu = createDept("Education & Humanities", "ED");

        Course engg = createCourse("B.E. / B.Tech Engineering", "ENGG", "Engineering", 8);
        Course diploma = createCourse("Diploma in Engineering", "DIPLOMA", "Diploma", 6);
        Course bca = createCourse("BCA (Bachelor of Computer Applications)", "BCA", "Degree", 6);
        Course bcom = createCourse("B.Com (Bachelor of Commerce)", "BCOM", "Degree", 6);
        Course mca = createCourse("MCA (Master of Computer Applications)", "MCA", "Postgraduate", 4);
        createCourse("MBA (Master of Business Administration)", "MBA", "Postgraduate", 4);
        createCourse("B.Ed (Bachelor of Education)", "BED", "Education", 4);

        Branch cseEngg = createBranch("Computer Science and Engineering", "CSE", engg, deptCs);
        createBranch("Electronics and Communication", "ECE", engg, deptCs);
        createBranch("Mechanical Engineering", "MECH", engg, deptMech);
        Branch mechDip = createBranch("Mechanical Engineering", "MECH", diploma, deptMech);
        Branch bcaGen = createBranch("Computer Applications", "CA", bca, deptCs);
        Branch bcomGen = createBranch("Accounting & Finance", "AF", bcom, deptMgmt);
        Branch mcaGen = createBranch("Master of Computer Applications", "MCA", mca, deptCs);

        Subject dbms = createSubj("Database Management Systems", "CS501", 4, engg, cseEngg, sem5);
        Subject os = createSubj("Operating Systems", "CS502", 4, engg, cseEngg, sem5);
        Subject thermo = createSubj("Applied Thermodynamics", "DME401", 4, diploma, mechDip, sem4);
        Subject javaBca = createSubj("Object Oriented Programming in Java", "BCA301", 4, bca, bcaGen, sem3);
        Subject finAcc = createSubj("Corporate Financial Accounting", "BCM201", 4, bcom, bcomGen, sem2);
        Subject advAlgo = createSubj("Advanced Data Structures & Algorithms", "MCA101", 4, mca, mcaGen, sem1);

        User adminUser = createUser("admin", "admin@college.edu", "Admin@123", "Dr. Rajeshwar Rao", adminRole);

        User facUser1 = createUser("faculty_cs", "ananya.sharma@college.edu", "Faculty@123", "Prof. Ananya Sharma", facultyRole);
        Faculty fac1 = createFaculty(facUser1, "FAC-CS-101", "Associate Professor", deptCs);

        User facUser2 = createUser("faculty_mech", "vikram.patel@college.edu", "Faculty@123", "Prof. Vikram Patel", facultyRole);
        Faculty fac2 = createFaculty(facUser2, "FAC-ME-104", "Senior Lecturer", deptMech);

        assignFaculty(fac1, dbms, ay2526);
        assignFaculty(fac1, os, ay2526);
        assignFaculty(fac1, javaBca, ay2526);
        assignFaculty(fac1, advAlgo, ay2526);
        assignFaculty(fac2, thermo, ay2526);
        assignFaculty(fac2, finAcc, ay2526);

        Student stEngg = createStudent("student_cse", "arjun.mehta@student.edu", "Student@123", "Arjun Mehta",
                studentRole, "1CR22CS014", engg, cseEngg, sem5, ay2526, List.of(dbms, os));
        createStudent("student_dip", "kiran.nayak@student.edu", "Student@123", "Kiran Nayak",
                studentRole, "22DME041", diploma, mechDip, sem4, ay2526, List.of(thermo));
        createStudent("student_bca", "sneha.kulkarni@student.edu", "Student@123", "Sneha Kulkarni",
                studentRole, "23BCA019", bca, bcaGen, sem3, ay2526, List.of(javaBca));
        createStudent("student_bcom", "rohan.verma@student.edu", "Student@123", "Rohan Verma",
                studentRole, "24BCM033", bcom, bcomGen, sem2, ay2526, List.of(finAcc));
        createStudent("student_mca", "priya.nair@student.edu", "Student@123", "Priya Nair",
                studentRole, "25MCA007", mca, mcaGen, sem1, ay2526, List.of(advAlgo));

        // Seed Active 50-Mark Internal Assessment 1 for CSE Sem 5
        Examination ia1Dbms = new Examination();
        ia1Dbms.setTitle("Internal Assessment 1 - DBMS");
        ia1Dbms.setExamType(ExamType.IA_1);
        ia1Dbms.setSubject(dbms);
        ia1Dbms.setAcademicYear(ay2526);
        ia1Dbms.setCreatedBy(fac1);
        ia1Dbms.setStartTime(LocalDateTime.now().minusHours(1));
        ia1Dbms.setClosingTime(LocalDateTime.now().plusDays(7));
        ia1Dbms.setDurationMinutes(60);
        ia1Dbms.setMaximumMarks(50);
        ia1Dbms.setPassingMarks(20);
        ia1Dbms.setTargetQuestionCount(10);
        ia1Dbms.setPublished(true);
        ia1Dbms.setInstructions("Answer all questions. Objective sections are auto-graded; descriptive questions are evaluated by faculty.");
        ia1Dbms = examinationRepository.save(ia1Dbms);

        seedDbmsQuestions(ia1Dbms, dbms);

        // Seed Completed & Published Exam for OS (CSE Sem 5) so student charts & marksheets work immediately
        Examination ia1Os = new Examination();
        ia1Os.setTitle("Internal Assessment 1 - Operating Systems");
        ia1Os.setExamType(ExamType.IA_1);
        ia1Os.setSubject(os);
        ia1Os.setAcademicYear(ay2526);
        ia1Os.setCreatedBy(fac1);
        ia1Os.setStartTime(LocalDateTime.now().minusDays(5));
        ia1Os.setClosingTime(LocalDateTime.now().minusDays(4));
        ia1Os.setDurationMinutes(60);
        ia1Os.setMaximumMarks(50);
        ia1Os.setPassingMarks(20);
        ia1Os.setTargetQuestionCount(5);
        ia1Os.setPublished(true);
        ia1Os.setResultsPublished(true);
        ia1Os = examinationRepository.save(ia1Os);

        Question osQ1 = addMcq(ia1Os, os, "Which scheduling algorithm can cause starvation for long processes?", "CPU Scheduling", 10,
                "Round Robin", "Shortest Job First (SJF)", "First Come First Served", "Multilevel Queue with Aging", "B");
        Question osQ2 = addMcq(ia1Os, os, "Which condition is NOT one of Coffman's deadlock conditions?", "Deadlocks", 10,
                "Mutual Exclusion", "Hold and Wait", "Preemption Allowed", "Circular Wait", "C");
        Question osQ3 = addTf(ia1Os, os, "Thrashing occurs when a process spends more time paging than executing.", "Virtual Memory", 10, "TRUE");
        Question osQ4 = addDesc(ia1Os, os, QuestionType.SHORT_ANSWER, "Differentiate between a process and a thread with memory layout.", "Processes", 10);
        Question osQ5 = addDesc(ia1Os, os, QuestionType.LONG_ANSWER, "Explain Banker's Algorithm for deadlock avoidance with safe state verification.", "Deadlocks", 10);

        ExamAttempt pastAttempt = new ExamAttempt();
        pastAttempt.setExamination(ia1Os);
        pastAttempt.setStudent(stEngg);
        pastAttempt.setStartedAt(LocalDateTime.now().minusDays(5));
        pastAttempt.setDeadlineAt(LocalDateTime.now().minusDays(5).plusMinutes(60));
        pastAttempt.setSubmittedAt(LocalDateTime.now().minusDays(5).plusMinutes(44));
        pastAttempt.setStatus(AttemptStatus.EVALUATED);
        pastAttempt = attemptRepository.save(pastAttempt);

        saveGradedAns(pastAttempt, osQ1, osQ1.getOptions().get(1), null, 10.0, "Correct");
        saveGradedAns(pastAttempt, osQ2, osQ2.getOptions().get(2), null, 10.0, "Correct");
        saveGradedAns(pastAttempt, osQ3, osQ3.getOptions().get(0), null, 10.0, "Correct");
        saveGradedAns(pastAttempt, osQ4, null, "A process has an isolated address space while threads share code, data, and heap.", 8.0, "Clear explanation.");
        saveGradedAns(pastAttempt, osQ5, null, "Banker's algorithm checks Need = Max - Allocation and verifies safe sequence before granting resources.", 7.0, "Good safe sequence logic.");

        Result res = new Result();
        res.setAttempt(pastAttempt);
        res.setExamination(ia1Os);
        res.setStudent(stEngg);
        res.setObjectiveMarks(30.0);
        res.setDescriptiveMarks(15.0);
        res.setTotalMarksObtained(45.0);
        res.setMaximumMarks(50);
        res.setPercentage(90.0);
        res.setPassed(true);
        res.setDescriptiveFullyGraded(true);
        res.setPublished(true);
        res.setPublishedAt(LocalDateTime.now().minusDays(3));
        resultRepository.save(res);

        Announcement ann = new Announcement();
        ann.setTitle("Internal Assessment 1 Schedule Released");
        ann.setMessage("IA-1 examinations across Engineering, Diploma, BCA, B.Com, and MCA carry a minimum of 50 marks. Ensure stable network before starting.");
        ann.setPostedBy(adminUser);
        announcementRepository.save(ann);
    }

    private void seedDbmsQuestions(Examination exam, Subject subj) {
        addMcq(exam, subj, "Which normal form removes transitive functional dependencies?", "Normalization", 5,
                "1NF", "2NF", "3NF", "UNF", "C");
        addMcq(exam, subj, "Which SQL command removes all rows from a table without logging individual row deletions?", "SQL DDL", 5,
                "DELETE", "TRUNCATE", "DROP", "REMOVE", "B");
        addMcq(exam, subj, "In ACID properties, which property guarantees committed changes survive power failure?", "Transactions", 5,
                "Atomicity", "Consistency", "Isolation", "Durability", "D");
        addMcq(exam, subj, "Which index structure is most commonly used by relational databases for range queries?", "Indexing", 5,
                "B+ Tree", "Hash Table", "Trie", "Bloom Filter", "A");
        addTf(exam, subj, "A candidate key can contain NULL values if it is not chosen as the primary key.", "Keys", 5, "FALSE");
        addTf(exam, subj, "Strict Two-Phase Locking (2PL) prevents cascading aborts.", "Concurrency", 5, "TRUE");
        addDesc(exam, subj, QuestionType.SHORT_ANSWER, "Explain the difference between INNER JOIN and LEFT OUTER JOIN with an example.", "SQL Joins", 10);
        addDesc(exam, subj, QuestionType.LONG_ANSWER, "Describe BCNF and show how a 3NF relation can violate BCNF.", "Normalization", 10);
    }

    private Question addMcq(Examination exam, Subject subj, String text, String topic, int marks,
                            String a, String b, String c, String d, String corrKey) {
        Question q = new Question();
        q.setExamination(exam);
        q.setSubject(subj);
        q.setQuestionType(QuestionType.MCQ);
        q.setQuestionText(text);
        q.setTopic(topic);
        q.setDifficultyLevel(DifficultyLevel.MEDIUM);
        q.setMarks(marks);
        String[] opts = {a, b, c, d};
        String[] keys = {"A", "B", "C", "D"};
        for (int i = 0; i < 4; i++) {
            QuestionOption opt = new QuestionOption();
            opt.setQuestion(q);
            opt.setOptionText(opts[i]);
            opt.setOptionOrder(i + 1);
            boolean corr = keys[i].equals(corrKey);
            opt.setCorrect(corr);
            if (corr) q.setCorrectAnswer(opts[i]);
            q.getOptions().add(opt);
        }
        return questionRepository.save(q);
    }

    private Question addTf(Examination exam, Subject subj, String text, String topic, int marks, String corr) {
        Question q = new Question();
        q.setExamination(exam);
        q.setSubject(subj);
        q.setQuestionType(QuestionType.TRUE_FALSE);
        q.setQuestionText(text);
        q.setTopic(topic);
        q.setDifficultyLevel(DifficultyLevel.EASY);
        q.setMarks(marks);
        q.setCorrectAnswer("TRUE".equals(corr) ? "True" : "False");
        for (int i = 0; i < 2; i++) {
            String lbl = i == 0 ? "True" : "False";
            QuestionOption opt = new QuestionOption();
            opt.setQuestion(q);
            opt.setOptionText(lbl);
            opt.setOptionOrder(i + 1);
            opt.setCorrect(lbl.equalsIgnoreCase(q.getCorrectAnswer()));
            q.getOptions().add(opt);
        }
        return questionRepository.save(q);
    }

    private Question addDesc(Examination exam, Subject subj, QuestionType type, String text, String topic, int marks) {
        Question q = new Question();
        q.setExamination(exam);
        q.setSubject(subj);
        q.setQuestionType(type);
        q.setQuestionText(text);
        q.setTopic(topic);
        q.setDifficultyLevel(DifficultyLevel.HARD);
        q.setMarks(marks);
        return questionRepository.save(q);
    }

    private void saveGradedAns(ExamAttempt attempt, Question q, QuestionOption opt, String text, double marks, String rem) {
        StudentAnswer sa = new StudentAnswer();
        sa.setAttempt(attempt);
        sa.setQuestion(q);
        sa.setSelectedOption(opt);
        sa.setAnswerText(text);
        sa.setMarksAwarded(marks);
        sa.setFacultyRemarks(rem);
        sa.setEvaluated(true);
        answerRepository.save(sa);
    }

    private Semester createSem(int num, String label) {
        Semester s = new Semester();
        s.setSemesterNumber(num);
        s.setLabel(label);
        return semesterRepository.save(s);
    }

    private Department createDept(String name, String code) {
        Department d = new Department();
        d.setName(name);
        d.setCode(code);
        return departmentRepository.save(d);
    }

    private Course createCourse(String name, String code, String cat, int sems) {
        Course c = new Course();
        c.setName(name);
        c.setCode(code);
        c.setProgramCategory(cat);
        c.setDurationSemesters(sems);
        return courseRepository.save(c);
    }

    private Branch createBranch(String name, String code, Course course, Department dept) {
        Branch b = new Branch();
        b.setName(name);
        b.setCode(code);
        b.setCourse(course);
        b.setDepartment(dept);
        return branchRepository.save(b);
    }

    private Subject createSubj(String name, String code, int credits, Course c, Branch b, Semester s) {
        Subject sub = new Subject();
        sub.setName(name);
        sub.setCode(code);
        sub.setCredits(credits);
        sub.setCourse(c);
        sub.setBranch(b);
        sub.setSemester(s);
        return subjectRepository.save(sub);
    }

    private User createUser(String username, String email, String rawPass, String fullName, Role role) {
        User u = new User();
        u.setUsername(username);
        u.setEmail(email);
        u.setPasswordHash(passwordEncoder.encode(rawPass));
        u.setFullName(fullName);
        u.setRole(role);
        return userRepository.save(u);
    }

    private Faculty createFaculty(User user, String code, String desig, Department dept) {
        Faculty f = new Faculty();
        f.setUser(user);
        f.setEmployeeCode(code);
        f.setDesignation(desig);
        f.setDepartment(dept);
        return facultyRepository.save(f);
    }

    private void assignFaculty(Faculty f, Subject s, AcademicYear ay) {
        FacultySubject fs = new FacultySubject();
        fs.setFaculty(f);
        fs.setSubject(s);
        fs.setAcademicYear(ay);
        facultySubjectRepository.save(fs);
    }

    private Student createStudent(String username, String email, String pass, String name, Role role,
                                  String regNo, Course c, Branch b, Semester sem, AcademicYear ay, List<Subject> subjects) {
        User u = createUser(username, email, pass, name, role);
        Student s = new Student();
        s.setUser(u);
        s.setRegistrationNumber(regNo);
        s.setCourse(c);
        s.setBranch(b);
        s.setSemester(sem);
        s.setAcademicYear(ay);
        s = studentRepository.save(s);
        for (Subject subj : subjects) {
            Enrollment en = new Enrollment();
            en.setStudent(s);
            en.setSubject(subj);
            en.setAcademicYear(ay);
            enrollmentRepository.save(en);
        }
        return s;
    }
}
