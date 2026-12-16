package com.onlineexam.entity;

public enum ExamType {
    IA_1("Internal Assessment 1 (IA-1)"),
    IA_2("Internal Assessment 2 (IA-2)"),
    IA_3("Internal Assessment 3 (IA-3)"),
    UNIT_TEST("Unit Test"),
    MODEL_EXAM("Model Examination"),
    PRACTICE_EXAM("Practice Examination");

    private final String displayName;

    ExamType(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }
}
