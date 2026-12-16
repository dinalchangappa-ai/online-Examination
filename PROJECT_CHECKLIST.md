# Project Acceptance Checklist — ONLINE EXAMINATION SYSTEM

## Verified in Live Full-Stack Preview (Express + SQLite + React on Port 3000)
- [x] Vite production build succeeds (`vite build`)
- [x] TypeScript type-check passes (`tsc --noEmit`)
- [x] Express + SQLite database tables initialized & demo data seeded
- [x] Demo accounts verified (`admin`, `faculty_cs`, `faculty_mech`, `student_cse`, `student_dip`, `student_bca`, `student_bcom`, `student_mca`)
- [x] Role-based access verified (Student requests to Admin/Faculty APIs return HTTP 403)
- [x] Minimum 50-mark rule enforced on backend (`"An examination must contain a minimum of 50 total marks."`)
- [x] Question paper total marks must equal exam maximum marks before publication
- [x] Admin dashboard works (courses, branches, subjects, faculty assignment, student search/filter, CSV report, announcements)
- [x] Faculty dashboard works (exam scheduling, MCQ/T-F/Short/Long questions, bank randomization, descriptive grading, result publishing)
- [x] Student dashboard & exam runner work (timer, navigation, save/clear/review, auto-submit, published results, printable marksheet)

## Authored for Local Execution (Not Executed Here — JDK/Maven/MySQL Not Installed in Container)
- [ ] `mvn clean verify` (JUnit 5 + MockMvc + H2 test suite authored in `src/test/java/`)
- [ ] `mvn spring-boot:run` against local MySQL 8 (`database/schema.sql`, `pom.xml`, `src/main/java/com/onlineexam/`)
