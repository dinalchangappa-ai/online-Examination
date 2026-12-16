package com.onlineexam.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "branches", uniqueConstraints = {
    @UniqueConstraint(name = "uk_branch_course_code", columnNames = {"course_id", "code"})
})
public class Branch {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 120)
    private String name;

    @Column(nullable = false, length = 24)
    private String code;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "course_id", nullable = false)
    private Course course;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "department_id")
    private Department department;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public Course getCourse() { return course; }
    public void setCourse(Course course) { this.course = course; }
    public Department getDepartment() { return department; }
    public void setDepartment(Department department) { this.department = department; }
}
