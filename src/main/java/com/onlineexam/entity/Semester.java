package com.onlineexam.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "semesters")
public class Semester {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private int semesterNumber;

    @Column(nullable = false, unique = true, length = 40)
    private String label;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public int getSemesterNumber() { return semesterNumber; }
    public void setSemesterNumber(int semesterNumber) { this.semesterNumber = semesterNumber; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
}
