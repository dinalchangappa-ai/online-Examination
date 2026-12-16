# ONLINE EXAMINATION SYSTEM
> **"Smart Assessments. Better Learning. Digital Examinations."**

A complete, multi-course full-stack **Online Examination System** built with **Java 17, Spring Boot 3, Spring Security, Spring Data JPA / Hibernate, Thymeleaf, Bootstrap 5, and MySQL 8** (plus an interactive live Node/Express/React preview server for instant browser demonstration).

---

## 1. Software Prerequisites (Local Java + MySQL Setup)
1. **Java Development Kit (JDK 17 or newer)** — [Adoptium / Eclipse Temurin](https://adoptium.net/)
2. **Apache Maven 3.9+** — `mvn -v`
3. **MySQL Server 8.0+** — Running on port `3306`
4. **IDE**: Visual Studio Code (Extension Pack for Java + Spring Boot Extension Pack) or IntelliJ IDEA

---

## 2. MySQL Database Configuration
1. Start your MySQL server and run the schema script:
   ```bash
   mysql -u root -p < database/schema.sql
   ```
2. Configure environment variables before starting Spring Boot (never hardcode production secrets in source files):
   ```bash
   export DB_URL="jdbc:mysql://localhost:3306/online_exam_db?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
   export DB_USERNAME="root"
   export DB_PASSWORD="your_mysql_password"
   ```
   *(On Windows PowerShell use `$env:DB_USERNAME="root"`, `$env:DB_PASSWORD="your_mysql_password"`.)*

---

## 3. Running & Testing the Java Spring Boot Application
1. **Run Automated Unit & Integration Tests (H2 MySQL-mode test profile):**
   ```bash
   mvn clean verify
   ```
2. **Start the Spring Boot Application (Embedded Tomcat on port 8080):**
   ```bash
   mvn spring-boot:run
   ```
3. **Open in Browser:**
   Navigate to `http://localhost:8080`

---

## 4. Demo Accounts (Seeded Automatically on First Boot)
All demo passwords are hashed with **BCrypt** on startup by `DataInitializer`:

| Role | Username | Password | Academic Profile |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `Admin@123` | System Administrator |
| **Faculty (CS)** | `faculty_cs` | `Faculty@123` | CSE / BCA / MCA Subjects |
| **Faculty (Mech)** | `faculty_mech` | `Faculty@123` | Diploma Mechanical / B.Com |
| **Student (Engg)** | `student_cse` | `Student@123` | Engineering · CSE · Semester 5 (`1CR22CS014`) |
| **Student (Diploma)** | `student_dip` | `Student@123` | Diploma · Mechanical · Semester 4 (`22DME041`) |
| **Student (BCA)** | `student_bca` | `Student@123` | Degree · BCA · Semester 3 (`23BCA019`) |
| **Student (B.Com)** | `student_bcom` | `Student@123` | Degree · B.Com · Semester 2 (`24BCM033`) |
| **Student (MCA)** | `student_mca` | `Student@123` | Postgraduate · MCA · Semester 1 (`25MCA007`) |

---

## 5. Key Rules & Architecture Highlights
- **Minimum 50-Mark Rule:** Backend validation (`ExamMarksValidator` + `@Min(50)` + SQL `CHECK (maximum_marks >= 50)`) rejects any examination below 50 marks with `"An examination must contain a minimum of 50 total marks."` and blocks publication until total question marks exactly equal maximum marks.
- **Server-Authoritative Exam Engine:** Enforces start/closing window, computes server-side `deadlineAt`, prevents duplicate attempts via unique `(examination_id, student_id)` constraint, supports Save Answer / Clear Answer / Mark for Review, and auto-submits when time expires.
- **Hybrid Evaluation & Publication Gating:** Objective questions (MCQ, True/False) are auto-evaluated on submission; descriptive questions (Short/Long Answer) are manually graded by faculty with bounds validation; students only view results and printable marksheets after faculty/admin publication.
