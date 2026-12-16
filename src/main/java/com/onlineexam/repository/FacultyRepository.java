package com.onlineexam.repository;

import com.onlineexam.entity.Faculty;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface FacultyRepository extends JpaRepository<Faculty, Long> {
    Optional<Faculty> findByUserUsername(String username);
    Optional<Faculty> findByEmployeeCode(String employeeCode);
}
