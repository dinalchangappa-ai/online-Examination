package com.onlineexam.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "courses")
public class Course {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 120)
    private String name;

    @Column(nullable = false, unique = true, length = 30)
    private String code;

    @Column(nullable = false, length = 40)
    private String programCategory;

    @Column(nullable = false)
    private int durationSemesters;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getProgramCategory() { return programCategory; }
    public void setProgramCategory(String programCategory) { this.programCategory = programCategory; }
    public int getDurationSemesters() { return durationSemesters; }
    public void setDurationSemesters(int durationSemesters) { this.durationSemesters = durationSemesters; }
}
