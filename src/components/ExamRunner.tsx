import React, { useCallback, useEffect, useState } from 'react';
import { Clock, Flag, ChevronLeft, ChevronRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiFetch } from '../api';
import type { Question } from '../types';

interface ExamRunnerProps {
  token: string;
  attemptId: number;
  onSubmitted: () => void;
  onExit: () => void;
}

interface AnswerState {
  selectedOptionId: number | null;
  answerText: string;
  markedForReview: boolean;
}

export const ExamRunner: React.FC<ExamRunnerProps> = ({ token, attemptId, onSubmitted, onExit }) => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exam, setExam] = useState<{
    title: string;
    subject_name: string;
    subject_code: string;
    maximum_marks: number;
    instructions?: string;
  } | null>(null);
  const [student, setStudent] = useState<{ full_name: string; registration_number: string } | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [answers, setAnswers] = useState<Record<number, AnswerState>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const submitExam = useCallback(async (autoTimeout: boolean) => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiFetch(`/api/student/attempts/${attemptId}/submit`, token, {
        method: 'POST',
        body: JSON.stringify({ autoTimeout }),
      });
      onSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission error');
      setSubmitting(false);
    }
  }, [attemptId, onSubmitted, submitting, token]);

  useEffect(() => {
    apiFetch<{
      exam: { title: string; subject_name: string; subject_code: string; maximum_marks: number; instructions?: string };
      student: { full_name: string; registration_number: string };
      remainingSeconds: number;
      questions: Question[];
      savedAnswers: Array<{ question_id: number; selected_option_id: number | null; answer_text: string | null; marked_for_review: number }>;
    }>(`/api/student/attempts/${attemptId}`, token)
      .then((data) => {
        setExam(data.exam);
        setStudent(data.student);
        setRemainingSeconds(data.remainingSeconds);
        setQuestions(data.questions);
        const initAns: Record<number, AnswerState> = {};
        for (const q of data.questions) {
          initAns[q.id] = { selectedOptionId: null, answerText: '', markedForReview: false };
        }
        for (const sa of data.savedAnswers) {
          initAns[sa.question_id] = {
            selectedOptionId: sa.selected_option_id,
            answerText: sa.answer_text ?? '',
            markedForReview: sa.marked_for_review === 1,
          };
        }
        setAnswers(initAns);
        setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Failed to load examination');
        setLoading(false);
      });
  }, [attemptId, token]);

  useEffect(() => {
    if (loading || error || remainingSeconds <= 0) return;
    const interval = setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          void submitExam(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [error, loading, remainingSeconds, submitExam]);

  const persistCurrent = async (qId: number, nextState: AnswerState, clearAnswer = false) => {
    setAnswers((prev) => ({ ...prev, [qId]: nextState }));
    try {
      await apiFetch(`/api/student/attempts/${attemptId}/save`, token, {
        method: 'POST',
        body: JSON.stringify({
          questionId: qId,
          selectedOptionId: clearAnswer ? null : nextState.selectedOptionId,
          answerText: clearAnswer ? null : nextState.answerText,
          markForReview: nextState.markedForReview,
          clearAnswer,
        }),
      });
      setSaveNotice(clearAnswer ? 'Answer cleared' : 'Answer saved');
      setTimeout(() => setSaveNotice(null), 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save answer');
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-slate-600">Loading examination session...</div>;
  }

  if (error || !exam || !student || questions.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 max-w-md w-full space-y-4">
          <div className="flex items-center gap-2 text-red-700 font-semibold">
            <AlertCircle className="w-5 h-5" />
            <span>Examination Notice</span>
          </div>
          <p className="text-sm text-slate-600">{error || 'Unable to load examination questions.'}</p>
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-2 bg-[#0F2942] text-white text-xs font-semibold rounded-lg"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentIdx];
  const currentAns = answers[currentQ.id] || { selectedOptionId: null, answerText: '', markedForReview: false };
  const mins = String(Math.floor(remainingSeconds / 60)).padStart(2, '0');
  const secs = String(remainingSeconds % 60).padStart(2, '0');
  const isUrgent = remainingSeconds < 300;

  const answeredCount = questions.filter((q) => {
    const a = answers[q.id];
    return a && (a.selectedOptionId !== null || a.answerText.trim().length > 0);
  }).length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Examination Header */}
      <header className="bg-[#0F2942] text-white px-6 py-3.5 border-b border-white/10">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-base sm:text-lg font-bold">
              {exam.title}
            </h1>
            <div className="text-xs text-sky-100/80 font-mono-num">
              {exam.subject_code} · {exam.subject_name} · {student.full_name} ({student.registration_number}) · Max Marks: {exam.maximum_marks}
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div
              className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-mono-num text-sm font-bold ${
                isUrgent ? 'bg-red-600 text-white' : 'bg-white/10 text-white'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span>{mins}:{secs}</span>
            </div>
            <button
              type="button"
              onClick={() => setConfirmOpen(true)}
              className="px-4 py-2 bg-white text-[#0F2942] text-xs font-bold rounded-lg hover:bg-sky-50 transition-colors whitespace-nowrap"
            >
              Submit Examination
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-6 grid lg:grid-cols-12 gap-6">
        {/* Question Area */}
        <section className="lg:col-span-9 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-6 border-b border-slate-100 text-xs text-slate-500">
              <span>
                Question {currentIdx + 1} of {questions.length} · {currentQ.question_type.replace('_', ' ')} · {currentQ.topic}
              </span>
              <span className="font-mono-num font-bold text-[#0F2942]">
                {currentQ.marks} {currentQ.marks === 1 ? 'Mark' : 'Marks'}
              </span>
            </div>

            <h2 className="font-display text-lg sm:text-xl font-semibold text-slate-900 mb-6 leading-relaxed">
              {currentQ.question_text}
            </h2>

            {currentQ.question_type === 'MCQ' || currentQ.question_type === 'TRUE_FALSE' ? (
              <div className="space-y-3">
                {currentQ.options.map((opt) => {
                  const selected = currentAns.selectedOptionId === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-center gap-3 p-4 rounded-lg border cursor-pointer transition-colors ${
                        selected
                          ? 'border-[#0284C7] bg-sky-50/70 text-[#0F2942]'
                          : 'border-slate-200 hover:border-slate-300 bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q_${currentQ.id}`}
                        checked={selected}
                        onChange={() => {
                          const next = { ...currentAns, selectedOptionId: opt.id };
                          void persistCurrent(currentQ.id, next, false);
                        }}
                        className="accent-[#0F2942] w-4 h-4"
                      />
                      <span className="text-sm font-medium">{opt.option_text}</span>
                    </label>
                  );
                })}
              </div>
            ) : (
              <div>
                <textarea
                  rows={currentQ.question_type === 'LONG_ANSWER' ? 8 : 5}
                  value={currentAns.answerText}
                  onChange={(e) =>
                    setAnswers((prev) => ({
                      ...prev,
                      [currentQ.id]: { ...currentAns, answerText: e.target.value },
                    }))
                  }
                  placeholder="Write your descriptive answer here..."
                  className="w-full p-4 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-[#0284C7]"
                />
              </div>
            )}
          </div>

          <div className="mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIdx === 0}
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                disabled={currentIdx === questions.length - 1}
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {saveNotice && (
                <span className="inline-flex items-center gap-1 text-xs text-emerald-700 font-medium mr-2">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{saveNotice}</span>
                </span>
              )}
              <button
                type="button"
                onClick={() =>
                  void persistCurrent(
                    currentQ.id,
                    { ...currentAns, markedForReview: !currentAns.markedForReview },
                    false
                  )
                }
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border ${
                  currentAns.markedForReview
                    ? 'bg-amber-50 border-amber-400 text-amber-800'
                    : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Flag className="w-3.5 h-3.5" />
                <span>{currentAns.markedForReview ? 'Marked for Review' : 'Mark for Review'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void persistCurrent(
                    currentQ.id,
                    { selectedOptionId: null, answerText: '', markedForReview: false },
                    true
                  )
                }
                className="px-3.5 py-2 text-xs font-semibold border border-red-200 text-red-700 rounded-lg hover:bg-red-50"
              >
                Clear Answer
              </button>
              <button
                type="button"
                onClick={() => void persistCurrent(currentQ.id, currentAns, false)}
                className="px-4 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C]"
              >
                Save Answer
              </button>
            </div>
          </div>
        </section>

        {/* Right Question Navigation Panel */}
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-5 space-y-5 h-fit">
          <div>
            <h3 className="font-display text-sm font-bold text-[#0F2942]">Question Navigator</h3>
            <p className="text-xs text-slate-500 mt-0.5 font-mono-num">
              {answeredCount} / {questions.length} Answered
            </p>
          </div>
          <div className="grid grid-cols-5 gap-2">
            {questions.map((q, idx) => {
              const a = answers[q.id];
              const isAnswered = a && (a.selectedOptionId !== null || a.answerText.trim().length > 0);
              const isReview = a?.markedForReview;
              const isActive = idx === currentIdx;

              let styleClass = 'bg-white border-slate-200 text-slate-700';
              if (isReview) styleClass = 'bg-amber-50 border-amber-400 text-amber-900';
              else if (isAnswered) styleClass = 'bg-sky-50 border-[#0284C7] text-[#0F2942]';

              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-10 rounded-lg border text-xs font-mono-num font-bold transition-transform ${styleClass} ${
                    isActive ? 'ring-2 ring-[#0F2942]' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
          <div className="pt-4 border-t border-slate-100 space-y-2 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span>Answered</span>
              <span className="w-4 h-4 rounded bg-sky-50 border border-[#0284C7]" />
            </div>
            <div className="flex items-center justify-between">
              <span>Marked for Review</span>
              <span className="w-4 h-4 rounded bg-amber-50 border border-amber-400" />
            </div>
            <div className="flex items-center justify-between">
              <span>Unanswered</span>
              <span className="w-4 h-4 rounded bg-white border border-slate-200" />
            </div>
          </div>
        </aside>
      </main>

      {/* Final Submission Confirmation Dialog */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[#0F2942]">Confirm Final Submission</h3>
            <p className="text-sm text-slate-600">
              You have answered <strong className="font-mono-num">{answeredCount}</strong> out of{' '}
              <strong className="font-mono-num">{questions.length}</strong> questions. Once submitted, you cannot re-open this examination.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 text-xs font-semibold border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
              >
                Continue Exam
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void submitExam(false)}
                className="px-4 py-2 text-xs font-semibold bg-[#0F2942] text-white rounded-lg hover:bg-[#163A5C]"
              >
                {submitting ? 'Submitting...' : 'Confirm Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
