import React from 'react';
import { Printer, X } from 'lucide-react';
import type { ExamResult } from '../types';

interface MarksheetModalProps {
  student: {
    full_name: string;
    registration_number: string;
    course_name: string;
    branch_name: string;
    semester_label: string;
    year_label: string;
  };
  result: ExamResult;
  onClose: () => void;
}

export const MarksheetModal: React.FC<MarksheetModalProps> = ({ student, result, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full p-6 sm:p-8 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4 mb-6">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2942]">
              ONLINE EXAMINATION SYSTEM — OFFICIAL MARKSHEET
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Smart Assessments. Better Learning. Digital Examinations.
            </p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F2942] text-white text-xs font-semibold rounded-lg hover:bg-[#163A5C]"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Marksheet</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg border border-slate-200"
              aria-label="Close marksheet"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-3 text-sm mb-6 bg-slate-50 p-4 rounded-lg border border-slate-200">
          <div><span className="text-slate-500">Student Name:</span> <strong className="text-slate-900">{student.full_name}</strong></div>
          <div><span className="text-slate-500">Registration No:</span> <strong className="font-mono-num text-slate-900">{student.registration_number}</strong></div>
          <div><span className="text-slate-500">Program:</span> <strong className="text-slate-900">{student.course_name} · {student.branch_name}</strong></div>
          <div><span className="text-slate-500">Term:</span> <strong className="text-slate-900">{student.semester_label} ({student.year_label})</strong></div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm border border-slate-200">
            <thead className="bg-slate-100 text-xs text-slate-600 uppercase">
              <tr>
                <th className="p-3 text-left border-b border-slate-200">Examination</th>
                <th className="p-3 text-left border-b border-slate-200">Subject</th>
                <th className="p-3 text-right border-b border-slate-200">Objective</th>
                <th className="p-3 text-right border-b border-slate-200">Descriptive</th>
                <th className="p-3 text-right border-b border-slate-200">Total</th>
                <th className="p-3 text-right border-b border-slate-200">Percentage</th>
                <th className="p-3 text-center border-b border-slate-200">Result</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="p-3 font-medium text-slate-900">{result.exam_title}</td>
                <td className="p-3 text-slate-700">{result.subject_code} · {result.subject_name}</td>
                <td className="p-3 text-right font-mono-num">{result.objective_marks}</td>
                <td className="p-3 text-right font-mono-num">{result.descriptive_marks}</td>
                <td className="p-3 text-right font-mono-num font-bold text-[#0F2942]">
                  {result.total_marks_obtained} / {result.maximum_marks}
                </td>
                <td className="p-3 text-right font-mono-num">{result.percentage}%</td>
                <td className={`p-3 text-center font-bold ${result.passed ? 'text-emerald-700' : 'text-red-700'}`}>
                  {result.passed ? 'PASS' : 'FAIL'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-200 flex justify-between text-xs text-slate-500">
          <span>Passing Marks: {result.passing_marks ?? 20}</span>
          <span>Published Statement · ONLINE EXAMINATION SYSTEM</span>
        </div>
      </div>
    </div>
  );
};
