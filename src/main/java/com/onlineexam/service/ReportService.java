package com.onlineexam.service;

import com.onlineexam.entity.Result;
import com.onlineexam.repository.ResultRepository;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class ReportService {

    private final ResultRepository resultRepository;

    public ReportService(ResultRepository resultRepository) {
        this.resultRepository = resultRepository;
    }

    public String generateResultsCsv(Long examinationId) {
        List<Result> results = (examinationId != null)
                ? resultRepository.findByExaminationIdOrderByTotalMarksObtainedDesc(examinationId)
                : resultRepository.findAll();

        StringBuilder sb = new StringBuilder();
        sb.append("Registration No,Student Name,Course,Semester,Examination,Subject,Objective Marks,Descriptive Marks,Total Obtained,Maximum Marks,Percentage,Status,Published\n");
        for (Result r : results) {
            sb.append(escape(r.getStudent().getRegistrationNumber())).append(',')
              .append(escape(r.getStudent().getUser().getFullName())).append(',')
              .append(escape(r.getStudent().getCourse().getName())).append(',')
              .append(escape(r.getStudent().getSemester().getLabel())).append(',')
              .append(escape(r.getExamination().getTitle())).append(',')
              .append(escape(r.getExamination().getSubject().getName())).append(',')
              .append(r.getObjectiveMarks()).append(',')
              .append(r.getDescriptiveMarks()).append(',')
              .append(r.getTotalMarksObtained()).append(',')
              .append(r.getMaximumMarks()).append(',')
              .append(r.getPercentage()).append("%,")
              .append(r.isPassed() ? "PASS" : "FAIL").append(',')
              .append(r.isPublished() ? "Yes" : "Pending").append('\n');
        }
        return sb.toString();
    }

    private String escape(String val) {
        if (val == null) return "";
        String cleaned = val.replace("\"", "\"\"");
        return "\"" + cleaned + "\"";
    }
}
