package com.onlineexam.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "academic_years")
public class AcademicYear {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 32)
    private String yearLabel;

    @Column(nullable = false)
    private boolean currentYear = false;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getYearLabel() { return yearLabel; }
    public void setYearLabel(String yearLabel) { this.yearLabel = yearLabel; }
    public boolean isCurrentYear() { return currentYear; }
    public void setCurrentYear(boolean currentYear) { this.currentYear = currentYear; }
}
