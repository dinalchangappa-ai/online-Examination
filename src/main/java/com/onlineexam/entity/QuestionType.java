package com.onlineexam.entity;

public enum QuestionType {
    MCQ("Multiple Choice Question"),
    TRUE_FALSE("True / False"),
    SHORT_ANSWER("Short Answer"),
    LONG_ANSWER("Long Answer");

    private final String displayName;

    QuestionType(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public boolean isObjective() {
        return this == MCQ || this == TRUE_FALSE;
    }
}
