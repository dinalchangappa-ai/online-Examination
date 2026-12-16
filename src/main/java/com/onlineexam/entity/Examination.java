package com.onlineexam.entity;

import jakarta.persistence.*;
import jakarta.validation.constraints.Min;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "examinations", indexes = {
    @Index(name = "idx_exam_subject", columnList = "subject_id"),
    @Index(name = "idx_exam_window", columnList = "startTime, closingTime")
})
public class Examination {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 160)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ExamType examType;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "subject_id", nullable = false)
    private Subject subject;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "academic_year_id", nullable = false)
    private AcademicYear academicYear;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "created_by_faculty_id")
    private Faculty createdBy;

    @Column(nullable = false)
    private LocalDateTime startTime;

    @Column(nullable = false)
    private LocalDateTime closingTime;

    @Min(10)
    @Column(nullable = false)
    private int durationMinutes;

    @Min(value = 50, message = "An examination must contain a minimum of 50 total marks.")
    @Column(nullable = false)
    private int maximumMarks = 50;

    @Min(1)
    @Column(nullable = false)
    private int passingMarks = 20;

    @Column(nullable = false)
    private int targetQuestionCount = 10;

    @Column(nullable = false)
    private boolean randomizeQuestions = true;

    @Column(nullable = false)
    private boolean randomizeOptions = true;

    @Column(nullable = false)
    private boolean published = false;

    @Column(nullable = false)
    private boolean resultsPublished = false;

    @Column(length = 1000)
    private String instructions;

    @OneToMany(mappedBy = "examination", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<Question> questions = new ArrayList<>();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public ExamType getExamType() { return examType; }
    public void setExamType(ExamType examType) { this.examType = examType; }
    public Subject getSubject() { return subject; }
    public void setSubject(Subject subject) { this.subject = subject; }
    public AcademicYear getAcademicYear() { return academicYear; }
    public void setAcademicYear(AcademicYear academicYear) { this.academicYear = academicYear; }
    public Faculty getCreatedBy() { return createdBy; }
    public void setCreatedBy(Faculty createdBy) { this.createdBy = createdBy; }
    public LocalDateTime getStartTime() { return startTime; }
    public void setStartTime(LocalDateTime startTime) { this.startTime = startTime; }
    public LocalDateTime getClosingTime() { return closingTime; }
    public void setClosingTime(LocalDateTime closingTime) { this.closingTime = closingTime; }
    public int getDurationMinutes() { return durationMinutes; }
    public void setDurationMinutes(int durationMinutes) { this.durationMinutes = durationMinutes; }
    public int getMaximumMarks() { return maximumMarks; }
    public void setMaximumMarks(int maximumMarks) { this.maximumMarks = maximumMarks; }
    public int getPassingMarks() { return passingMarks; }
    public void setPassingMarks(int passingMarks) { this.passingMarks = passingMarks; }
    public int getTargetQuestionCount() { return targetQuestionCount; }
    public void setTargetQuestionCount(int targetQuestionCount) { this.targetQuestionCount = targetQuestionCount; }
    public boolean isRandomizeQuestions() { return randomizeQuestions; }
    public void setRandomizeQuestions(boolean randomizeQuestions) { this.randomizeQuestions = randomizeQuestions; }
    public boolean isRandomizeOptions() { return randomizeOptions; }
    public void setRandomizeOptions(boolean randomizeOptions) { this.randomizeOptions = randomizeOptions; }
    public boolean isPublished() { return published; }
    public void setPublished(boolean published) { this.published = published; }
    public boolean isResultsPublished() { return resultsPublished; }
    public void setResultsPublished(boolean resultsPublished) { this.resultsPublished = resultsPublished; }
    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }
    public List<Question> getQuestions() { return questions; }
    public void setQuestions(List<Question> questions) { this.questions = questions; }

    public int getTotalQuestionMarks() {
        return questions.stream().mapToInt(Question::getMarks).sum();
    }
}
