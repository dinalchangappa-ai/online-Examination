package com.onlineexam.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "results", uniqueConstraints = {
    @UniqueConstraint(name = "uk_result_attempt", columnNames = {"attempt_id"})
})
public class Result {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "attempt_id", nullable = false, unique = true)
    private ExamAttempt attempt;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "examination_id", nullable = false)
    private Examination examination;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "student_id", nullable = false)
    private Student student;

    @Column(nullable = false)
    private double objectiveMarks = 0.0;

    @Column(nullable = false)
    private double descriptiveMarks = 0.0;

    @Column(nullable = false)
    private double totalMarksObtained = 0.0;

    @Column(nullable = false)
    private int maximumMarks;

    @Column(nullable = false)
    private double percentage = 0.0;

    @Column(nullable = false)
    private boolean passed = false;

    @Column(nullable = false)
    private boolean descriptiveFullyGraded = false;

    @Column(nullable = false)
    private boolean published = false;

    private LocalDateTime publishedAt;

    @Column(nullable = false)
    private LocalDateTime calculatedAt = LocalDateTime.now();

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public ExamAttempt getAttempt() { return attempt; }
    public void setAttempt(ExamAttempt attempt) { this.attempt = attempt; }
    public Examination getExamination() { return examination; }
    public void setExamination(Examination examination) { this.examination = examination; }
    public Student getStudent() { return student; }
    public void setStudent(Student student) { this.student = student; }
    public double getObjectiveMarks() { return objectiveMarks; }
    public void setObjectiveMarks(double objectiveMarks) { this.objectiveMarks = objectiveMarks; }
    public double getDescriptiveMarks() { return descriptiveMarks; }
    public void setDescriptiveMarks(double descriptiveMarks) { this.descriptiveMarks = descriptiveMarks; }
    public double getTotalMarksObtained() { return totalMarksObtained; }
    public void setTotalMarksObtained(double totalMarksObtained) { this.totalMarksObtained = totalMarksObtained; }
    public int getMaximumMarks() { return maximumMarks; }
    public void setMaximumMarks(int maximumMarks) { this.maximumMarks = maximumMarks; }
    public double getPercentage() { return percentage; }
    public void setPercentage(double percentage) { this.percentage = percentage; }
    public boolean isPassed() { return passed; }
    public void setPassed(boolean passed) { this.passed = passed; }
    public boolean isDescriptiveFullyGraded() { return descriptiveFullyGraded; }
    public void setDescriptiveFullyGraded(boolean descriptiveFullyGraded) { this.descriptiveFullyGraded = descriptiveFullyGraded; }
    public boolean isPublished() { return published; }
    public void setPublished(boolean published) { this.published = published; }
    public LocalDateTime getPublishedAt() { return publishedAt; }
    public void setPublishedAt(LocalDateTime publishedAt) { this.publishedAt = publishedAt; }
    public LocalDateTime getCalculatedAt() { return calculatedAt; }
    public void setCalculatedAt(LocalDateTime calculatedAt) { this.calculatedAt = calculatedAt; }
}
