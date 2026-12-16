package com.onlineexam.dto;

import com.onlineexam.entity.ExamType;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;

public class ExaminationDto {
    @NotBlank(message = "Examination title is required")
    private String title;

    @NotNull(message = "Examination type is required")
    private ExamType examType;

    @NotNull(message = "Subject is required")
    private Long subjectId;

    @NotNull(message = "Academic year is required")
    private Long academicYearId;

    @NotNull(message = "Start time is required")
    private LocalDateTime startTime;

    @NotNull(message = "Closing time is required")
    private LocalDateTime closingTime;

    @Min(value = 10, message = "Duration must be at least 10 minutes")
    private int durationMinutes = 60;

    @Min(value = 50, message = "An examination must contain a minimum of 50 total marks.")
    private int maximumMarks = 50;

    @Min(value = 1, message = "Passing marks must be positive")
    private int passingMarks = 20;

    private int targetQuestionCount = 10;
    private boolean randomizeQuestions = true;
    private boolean randomizeOptions = true;
    private String instructions;

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public ExamType getExamType() { return examType; }
    public void setExamType(ExamType examType) { this.examType = examType; }
    public Long getSubjectId() { return subjectId; }
    public void setSubjectId(Long subjectId) { this.subjectId = subjectId; }
    public Long getAcademicYearId() { return academicYearId; }
    public void setAcademicYearId(Long academicYearId) { this.academicYearId = academicYearId; }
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
    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }
}
