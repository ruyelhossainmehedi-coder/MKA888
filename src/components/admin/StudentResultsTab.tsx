import { useEffect, useState, type FormEvent } from 'react';
import { Edit3, Plus, Trash2, UserPlus } from 'lucide-react';
import {
  deleteStudent,
  deleteStudentResultDoc,
  formatFriendlyFirestoreError,
  listStudentResultsForStaff,
  listStudents,
  registerStudent,
  saveStudentResultDoc,
  updateStudent,
  updateStudentResultStatus,
  type FirestoreResultSubject,
  type FirestoreStudent,
  type FirestoreStudentResult,
} from '../../services/firestoreService';
import {
  calculateResultSummary,
  calculateSubjectGrade,
  CLASS_OPTIONS,
  getClassLabel,
  type GradeLevel,
  type Language,
  type ResultSearchQuery,
  type SectionId,
} from '../../types/portal';

interface StudentResultsTabProps {
  language: Language;
  isSuperAdmin: boolean;
}

const DEFAULT_PRIMARY_SUBJECTS: FirestoreResultSubject[] = [
  { code: '101', subjectEn: 'Bangla', subjectBn: 'বাংলা', marks: '', grade: '--', point: '--' },
  { code: '102', subjectEn: 'English', subjectBn: 'ইংরেজি', marks: '', grade: '--', point: '--' },
  { code: '103', subjectEn: 'Mathematics', subjectBn: 'গণিত', marks: '', grade: '--', point: '--' },
  { code: '104', subjectEn: 'Bangladesh & Global Studies', subjectBn: 'বাংলাদেশ ও বিশ্বপরিচয়', marks: '', grade: '--', point: '--' },
  { code: '105', subjectEn: 'Primary Science', subjectBn: 'প্রাথমিক বিজ্ঞান', marks: '', grade: '--', point: '--' },
  { code: '106', subjectEn: 'Religion & Moral Education', subjectBn: 'ধর্ম ও নৈতিক শিক্ষা', marks: '', grade: '--', point: '--' },
];

export function StudentResultsTab({ language, isSuperAdmin }: StudentResultsTabProps) {
  const isBn = language === 'bn';
  const [subTab, setSubTab] = useState<'students' | 'results'>(() => {
    try {
      const saved = window.localStorage.getItem('mka_results_tab_sub');
      return saved === 'students' ? 'students' : 'results';
    } catch {
      return 'results';
    }
  });
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [students, setStudents] = useState<FirestoreStudent[]>([]);
  const [results, setResults] = useState<FirestoreStudentResult[]>([]);

  // Student registration form (draft persisted until saved or canceled)
  const [editingStudentId, setEditingStudentId] = useState<string | null>(() => {
    try {
      const raw = window.localStorage.getItem('mka_draft_student_form');
      return raw ? (JSON.parse(raw) as { editingId?: string | null }).editingId ?? null : null;
    } catch {
      return null;
    }
  });
  const [studentForm, setStudentForm] = useState(() => {
    const fallback = {
      academicYear: '2026',
      grade: '5' as GradeLevel,
      section: 'A' as SectionId,
      rollNumber: '',
      studentName: '',
      guardianName: '',
    };
    try {
      const raw = window.localStorage.getItem('mka_draft_student_form');
      if (raw) {
        const parsed = JSON.parse(raw) as { form?: typeof fallback };
        if (parsed.form) return { ...fallback, ...parsed.form };
      }
    } catch {
      // ignore
    }
    return fallback;
  });

  // Result form (draft persisted until saved or canceled)
  const [editingResultId, setEditingResultId] = useState<string | null>(() => {
    try {
      const raw = window.localStorage.getItem('mka_draft_result_editor');
      return raw ? (JSON.parse(raw) as { editingId?: string | null }).editingId ?? null : null;
    } catch {
      return null;
    }
  });
  const [resultForm, setResultForm] = useState(() => {
    const fallback = {
      academicYear: '2026',
      examType: 'Annual' as ResultSearchQuery['examType'],
      grade: '5' as GradeLevel,
      section: 'A' as SectionId,
      rollNumber: '',
      studentName: '',
      groupLabel: 'Primary',
      status: 'draft' as FirestoreStudentResult['status'],
    };
    try {
      const raw = window.localStorage.getItem('mka_draft_result_editor');
      if (raw) {
        const parsed = JSON.parse(raw) as { form?: typeof fallback };
        if (parsed.form) return { ...fallback, ...parsed.form };
      }
    } catch {
      // ignore
    }
    return fallback;
  });
  const [subjects, setSubjects] = useState<FirestoreResultSubject[]>(() => {
    try {
      const raw = window.localStorage.getItem('mka_draft_result_editor');
      if (raw) {
        const parsed = JSON.parse(raw) as { subjects?: FirestoreResultSubject[] };
        if (Array.isArray(parsed.subjects) && parsed.subjects.length > 0) return parsed.subjects;
      }
    } catch {
      // ignore
    }
    return DEFAULT_PRIMARY_SUBJECTS.map((s) => ({ ...s }));
  });

  useEffect(() => {
    try {
      window.localStorage.setItem('mka_results_tab_sub', subTab);
    } catch {
      // ignore
    }
  }, [subTab]);

  useEffect(() => {
    try {
      if (editingResultId || resultForm.rollNumber || resultForm.studentName) {
        window.localStorage.setItem(
          'mka_draft_result_editor',
          JSON.stringify({ editingId: editingResultId, form: resultForm, subjects }),
        );
      } else {
        window.localStorage.removeItem('mka_draft_result_editor');
      }
    } catch {
      // ignore
    }
  }, [editingResultId, resultForm, subjects]);

  useEffect(() => {
    try {
      if (editingStudentId || studentForm.rollNumber || studentForm.studentName) {
        window.localStorage.setItem(
          'mka_draft_student_form',
          JSON.stringify({ editingId: editingStudentId, form: studentForm }),
        );
      } else {
        window.localStorage.removeItem('mka_draft_student_form');
      }
    } catch {
      // ignore
    }
  }, [editingStudentId, studentForm]);

  const loadAll = async () => {
    try {
      const [stu, res] = await Promise.all([listStudents(), listStudentResultsForStaff()]);
      setStudents(stu);
      setResults(
        res.sort((a, b) => {
          const gradeCmp = a.grade.localeCompare(b.grade);
          if (gradeCmp !== 0) return gradeCmp;
          return a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true });
        }),
      );
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatFriendlyFirestoreError(err, isBn),
      });
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const summary = calculateResultSummary(subjects);

  const handleSaveStudent = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      if (editingStudentId) {
        await updateStudent(editingStudentId, {
          studentName: studentForm.studentName,
          guardianName: studentForm.guardianName,
        });
        setFeedback({
          type: 'ok',
          text: isBn ? 'শিক্ষার্থীর তথ্য হালনাগাদ হয়েছে।' : 'Student record updated.',
        });
      } else {
        await registerStudent(studentForm);
        setFeedback({
          type: 'ok',
          text: isBn
            ? 'শিক্ষার্থী সফলভাবে নিবন্ধিত হয়েছে।'
            : 'Student registered without duplicates.',
        });
      }
      setEditingStudentId(null);
      setStudentForm((p) => ({ ...p, rollNumber: '', studentName: '', guardianName: '' }));
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save student.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSubjectMarksChange = (idx: number, marks: string) => {
    const calc = calculateSubjectGrade(marks);
    setSubjects((prev) =>
      prev.map((row, i) =>
        i === idx ? { ...row, marks, grade: calc.grade, point: calc.point } : row,
      ),
    );
  };

  const handleSaveResult = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    const cleanedSubjects = subjects
      .filter((s) => s.subjectEn.trim() || s.subjectBn.trim())
      .map((s) => {
        const calc = calculateSubjectGrade(s.marks);
        return {
          ...s,
          grade: s.marks.trim() !== '' ? calc.grade : s.grade || '--',
          point: s.marks.trim() !== '' ? calc.point : s.point || '--',
        };
      });
    const finalSummary = calculateResultSummary(cleanedSubjects);

    try {
      const savePayload = {
        rollNumber: resultForm.rollNumber.trim().toUpperCase(),
        examType: resultForm.examType,
        academicYear: resultForm.academicYear.trim(),
        grade: resultForm.grade,
        section: resultForm.section,
        studentName: resultForm.studentName.trim(),
        groupLabel: resultForm.groupLabel || 'Primary',
        totalMarks: finalSummary.totalMarks,
        gpa: finalSummary.gpa,
        status: resultForm.status,
        subjects: cleanedSubjects,
      };
      const saved = await saveStudentResultDoc(savePayload, editingResultId ?? undefined);

      // Immediately update local UI so changes appear right away without waiting for reload
      setResults((prev) => {
        const filtered = prev.filter(
          (row) => row.id !== saved.id && (!saved.movedFromId || row.id !== saved.movedFromId),
        );
        const existingRow = prev.find(
          (row) => row.id === saved.id || (saved.movedFromId && row.id === saved.movedFromId),
        );
        const nextRow: FirestoreStudentResult = {
          id: saved.id,
          enteredBy: existingRow?.enteredBy || '',
          ...savePayload,
        };
        return [...filtered, nextRow].sort((a, b) => {
          const gradeCmp = a.grade.localeCompare(b.grade);
          if (gradeCmp !== 0) return gradeCmp;
          return a.rollNumber.localeCompare(b.rollNumber, undefined, { numeric: true });
        });
      });

      setFeedback({
        type: 'ok',
        text: isBn
          ? `ফলাফল সফলভাবে হালনাগাদ ও সংরক্ষিত হয়েছে (মোট নম্বর: ${finalSummary.totalMarks || '—'}, GPA: ${finalSummary.gpa})।`
          : `Result saved permanently (Total: ${finalSummary.totalMarks || '—'}, GPA: ${finalSummary.gpa}).`,
      });
      setEditingResultId(null);
      setResultForm((p) => ({ ...p, rollNumber: '', studentName: '', status: p.status }));
      setSubjects(DEFAULT_PRIMARY_SUBJECTS.map((s) => ({ ...s })));
      try {
        window.localStorage.removeItem('mka_draft_result_editor');
      } catch {
        // ignore
      }
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatFriendlyFirestoreError(err, isBn),
      });
    } finally {
      setBusy(false);
    }
  };

  const loadResultForEdit = (rec: FirestoreStudentResult) => {
    setSubTab('results');
    setEditingResultId(rec.id);
    setResultForm({
      academicYear: rec.academicYear,
      examType: rec.examType,
      grade: rec.grade,
      section: rec.section,
      rollNumber: rec.rollNumber,
      studentName: rec.studentName,
      groupLabel: rec.groupLabel,
      status: rec.status,
    });
    setSubjects(
      rec.subjects.length > 0
        ? rec.subjects.map((s) => ({ ...s }))
        : DEFAULT_PRIMARY_SUBJECTS.map((s) => ({ ...s })),
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1.5 p-1 bg-[#EFF4F0] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('results')}
          className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
            subTab === 'results' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
          }`}
        >
          {isBn ? 'ফলাফল ও নম্বরপত্র' : 'Marks & Exam Results'}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('students')}
          className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
            subTab === 'students' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
          }`}
        >
          {isBn ? `শিক্ষার্থী নিবন্ধন (${students.length})` : `Student Roster (${students.length})`}
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-lg border text-sm ${
            feedback.type === 'ok'
              ? 'bg-[#EFF4F0] border-[#14532D]/30 text-[#14532D]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* STUDENT ROSTER (Duplicate-Safe) */}
      {subTab === 'students' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveStudent}
            className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-3 h-fit"
          >
            <h3 className="font-display text-lg font-bold text-[#11221A]">
              {editingStudentId
                ? isBn
                  ? 'শিক্ষার্থীর তথ্য সম্পাদনা'
                  : 'Edit Student Info'
                : isBn
                  ? 'নতুন শিক্ষার্থী নিবন্ধন'
                  : 'Register Student'}
            </h3>
            <p className="text-xs text-[#455950]">
              {isBn
                ? 'একই শ্রেণি, শাখা, শিক্ষাবর্ষ ও রোল নম্বরের ডুপ্লিকেট এন্ট্রি স্বয়ংক্রিয়ভাবে প্রতিরোধ করা হয়।'
                : 'Duplicate entries for the same class, section, academic year, and roll are prevented.'}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                disabled={Boolean(editingStudentId)}
                value={studentForm.academicYear}
                onChange={(e) => setStudentForm((p) => ({ ...p, academicYear: e.target.value }))}
                className="px-3 py-2 text-sm tabular-nums border border-[#DCE5DF] rounded-lg disabled:bg-[#EFF4F0]"
                placeholder="2026"
              />
              <input
                required
                disabled={Boolean(editingStudentId)}
                value={studentForm.rollNumber}
                onChange={(e) => setStudentForm((p) => ({ ...p, rollNumber: e.target.value }))}
                className="px-3 py-2 text-sm font-mono border border-[#DCE5DF] rounded-lg disabled:bg-[#EFF4F0]"
                placeholder={isBn ? 'রোল নম্বর' : 'Roll No.'}
              />
              <select
                disabled={Boolean(editingStudentId)}
                value={studentForm.grade}
                onChange={(e) => setStudentForm((p) => ({ ...p, grade: e.target.value as GradeLevel }))}
                className="px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg disabled:bg-[#EFF4F0]"
              >
                {CLASS_OPTIONS.map((cls) => (
                  <option key={cls.value} value={cls.value}>{cls.label[language]}</option>
                ))}
              </select>
              <select
                disabled={Boolean(editingStudentId)}
                value={studentForm.section}
                onChange={(e) => setStudentForm((p) => ({ ...p, section: e.target.value as SectionId }))}
                className="px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg disabled:bg-[#EFF4F0]"
              >
                <option value="A">{isBn ? 'শাখা ক (A)' : 'Section A'}</option>
                <option value="B">{isBn ? 'শাখা খ (B)' : 'Section B'}</option>
              </select>
            </div>
            <input
              required
              value={studentForm.studentName}
              onChange={(e) => setStudentForm((p) => ({ ...p, studentName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              placeholder={isBn ? 'শিক্ষার্থীর পূর্ণ নাম *' : 'Student Full Name *'}
            />
            <input
              value={studentForm.guardianName}
              onChange={(e) => setStudentForm((p) => ({ ...p, guardianName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              placeholder={isBn ? 'অভিভাবকের নাম (ঐচ্ছিক)' : 'Guardian Name (Optional)'}
            />
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>
                  {editingStudentId
                    ? isBn
                      ? 'হালনাগাদ করুন'
                      : 'Update'
                    : isBn
                      ? 'নিবন্ধন করুন'
                      : 'Register'}
                </span>
              </button>
              {editingStudentId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingStudentId(null);
                    setStudentForm((p) => ({ ...p, rollNumber: '', studentName: '', guardianName: '' }));
                  }}
                  className="px-4 py-2 rounded-lg border border-[#DCE5DF] text-sm cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-xl divide-y divide-[#DCE5DF]">
            <div className="px-6 py-4 bg-[#F6F9F7] border-b border-[#DCE5DF]">
              <h3 className="font-display text-lg font-bold text-[#11221A]">
                {isBn ? 'নিবন্ধিত শিক্ষার্থী তালিকা (গোপনীয়)' : 'Registered Students (Private)'}
              </h3>
            </div>
            {students.length === 0 ? (
              <p className="p-6 text-sm text-[#455950]">
                {isBn ? 'কোনো শিক্ষার্থী এখনও নিবন্ধিত হয়নি।' : 'No students registered yet.'}
              </p>
            ) : (
              students.map((stu) => (
                <div key={stu.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#11221A]">
                      {stu.studentName} · <span className="font-mono text-xs">{stu.rollNumber}</span>
                    </p>
                    <p className="text-xs text-[#455950] tabular-nums">
                      {getClassLabel(stu.grade, language)} ({stu.section}) · {stu.academicYear}
                      {stu.guardianName ? ` · ${stu.guardianName}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSubTab('results');
                        setEditingResultId(null);
                        setResultForm((p) => ({
                          ...p,
                          academicYear: stu.academicYear,
                          grade: stu.grade,
                          section: stu.section,
                          rollNumber: stu.rollNumber,
                          studentName: stu.studentName,
                        }));
                      }}
                      className="px-2.5 py-1 text-xs border border-[#DCE5DF] rounded-md text-[#14532D] hover:bg-[#EFF4F0] cursor-pointer"
                    >
                      {isBn ? 'নম্বর দিন' : 'Enter Marks'}
                    </button>
                    <button
                      type="button"
                      aria-label="Edit student"
                      onClick={() => {
                        setEditingStudentId(stu.id);
                        setStudentForm({
                          academicYear: stu.academicYear,
                          grade: stu.grade,
                          section: stu.section,
                          rollNumber: stu.rollNumber,
                          studentName: stu.studentName,
                          guardianName: stu.guardianName,
                        });
                      }}
                      className="p-1.5 text-[#455950] hover:bg-[#EFF4F0] rounded-md cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        aria-label="Delete student"
                        onClick={async () => {
                          await deleteStudent(stu.id);
                          await loadAll();
                        }}
                        className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* MARKS & RESULTS */}
      {subTab === 'results' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveResult}
            className="lg:col-span-6 bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-lg font-bold text-[#11221A]">
                {editingResultId
                  ? isBn
                    ? 'ফলাফল ও নম্বর সম্পাদনা'
                    : 'Edit Result & Marks'
                  : isBn
                    ? 'বিষয়ভিত্তিক ফলাফল এন্ট্রি'
                    : 'Subject-Wise Marks Entry'}
              </h3>
              <span className="text-xs font-semibold text-[#14532D] tabular-nums">
                {isBn ? `মোট: ${summary.totalMarks || 0} · GPA: ${summary.gpa}` : `Total: ${summary.totalMarks || 0} · GPA: ${summary.gpa}`}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <select
                value={resultForm.examType}
                onChange={(e) =>
                  setResultForm((p) => ({ ...p, examType: e.target.value as ResultSearchQuery['examType'] }))
                }
                className="px-2.5 py-2 text-xs sm:text-sm bg-white border border-[#DCE5DF] rounded-lg"
              >
                <option value="Annual">{isBn ? 'বার্ষিক' : 'Annual'}</option>
                <option value="Half-Yearly">{isBn ? 'অর্ধবার্ষিক' : 'Half-Yearly'}</option>
                <option value="Pre-Test">{isBn ? 'প্রাক-নির্বাচনি' : 'Pre-Test'}</option>
                <option value="Test">{isBn ? 'নির্বাচনি' : 'Test'}</option>
              </select>
              <input
                required
                value={resultForm.academicYear}
                onChange={(e) => setResultForm((p) => ({ ...p, academicYear: e.target.value }))}
                className="px-2.5 py-2 text-xs sm:text-sm tabular-nums border border-[#DCE5DF] rounded-lg"
                placeholder="2026"
              />
              <select
                value={resultForm.grade}
                onChange={(e) => setResultForm((p) => ({ ...p, grade: e.target.value as GradeLevel }))}
                className="px-2.5 py-2 text-xs sm:text-sm bg-white border border-[#DCE5DF] rounded-lg"
              >
                {CLASS_OPTIONS.map((cls) => (
                  <option key={cls.value} value={cls.value}>{cls.label[language]}</option>
                ))}
              </select>
              <select
                value={resultForm.section}
                onChange={(e) => setResultForm((p) => ({ ...p, section: e.target.value as SectionId }))}
                className="px-2.5 py-2 text-xs sm:text-sm bg-white border border-[#DCE5DF] rounded-lg"
              >
                <option value="A">{isBn ? 'শাখা ক (A)' : 'Sec A'}</option>
                <option value="B">{isBn ? 'শাখা খ (B)' : 'Sec B'}</option>
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                required
                value={resultForm.rollNumber}
                onChange={(e) => setResultForm((p) => ({ ...p, rollNumber: e.target.value }))}
                className="px-3 py-2 text-sm font-mono border border-[#DCE5DF] rounded-lg"
                placeholder={isBn ? 'রোল নম্বর *' : 'Roll No. *'}
              />
              <input
                required
                value={resultForm.studentName}
                onChange={(e) => setResultForm((p) => ({ ...p, studentName: e.target.value }))}
                className="sm:col-span-2 px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                placeholder={isBn ? 'শিক্ষার্থীর নাম *' : 'Student Name *'}
              />
            </div>

            {/* Subject Rows */}
            <div className="space-y-2 pt-2 border-t border-[#DCE5DF]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#11221A]">
                  {isBn ? 'বিষয়সমূহ (নম্বর ০–১০০ দিলে গ্রেড স্বয়ংক্রিয়ভাবে হিসাব হবে)' : 'Subjects (Grade & GPA auto-calculate)'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setSubjects((p) => [
                      ...p,
                      {
                        code: String(101 + p.length),
                        subjectEn: '',
                        subjectBn: '',
                        marks: '',
                        grade: '--',
                        point: '--',
                      },
                    ])
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#14532D] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isBn ? 'বিষয় যোগ' : 'Add Subject'}</span>
                </button>
              </div>

              {subjects.map((sub, idx) => (
                <div key={`${sub.code}-${idx}`} className="grid grid-cols-12 gap-1.5 items-center">
                  <input
                    value={sub.code}
                    onChange={(e) =>
                      setSubjects((p) => p.map((r, i) => (i === idx ? { ...r, code: e.target.value } : r)))
                    }
                    className="col-span-2 px-2 py-1.5 text-xs font-mono border border-[#DCE5DF] rounded"
                    placeholder="Code"
                  />
                  <input
                    value={isBn ? sub.subjectBn : sub.subjectEn}
                    onChange={(e) => {
                      const val = e.target.value;
                      setSubjects((p) =>
                        p.map((r, i) =>
                          i === idx ? { ...r, subjectBn: isBn ? val : r.subjectBn || val, subjectEn: isBn ? r.subjectEn || val : val } : r,
                        ),
                      );
                    }}
                    className="col-span-5 px-2 py-1.5 text-xs border border-[#DCE5DF] rounded"
                    placeholder={isBn ? 'বিষয়' : 'Subject'}
                  />
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={sub.marks}
                    onChange={(e) => handleSubjectMarksChange(idx, e.target.value)}
                    className="col-span-2 px-2 py-1.5 text-xs tabular-nums border border-[#DCE5DF] rounded"
                    placeholder="0-100"
                  />
                  <span className="col-span-2 text-[11px] font-medium text-[#14532D] text-center tabular-nums">
                    {sub.grade} ({sub.point})
                  </span>
                  <button
                    type="button"
                    aria-label="Remove subject"
                    onClick={() => setSubjects((p) => p.filter((_, i) => i !== idx))}
                    className="col-span-1 flex justify-center text-red-600 hover:text-red-800 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#DCE5DF]">
              <select
                value={resultForm.status}
                onChange={(e) =>
                  setResultForm((p) => ({
                    ...p,
                    status: e.target.value as FirestoreStudentResult['status'],
                  }))
                }
                className="px-3 py-2 text-xs sm:text-sm bg-white border border-[#DCE5DF] rounded-lg"
              >
                <option value="draft">{isBn ? 'খসড়া (Draft)' : 'Draft'}</option>
                <option value="published">{isBn ? 'প্রকাশিত (Published)' : 'Published'}</option>
                <option value="withheld">{isBn ? 'স্থগিত (Withheld)' : 'Withheld'}</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
              >
                {editingResultId
                  ? isBn
                    ? 'ফলাফল হালনাগাদ করুন'
                    : 'Update Result'
                  : isBn
                    ? 'ফলাফল সংরক্ষণ করুন'
                    : 'Save Result'}
              </button>
              {editingResultId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingResultId(null);
                    setSubjects(DEFAULT_PRIMARY_SUBJECTS.map((s) => ({ ...s })));
                  }}
                  className="px-3 py-2 rounded-lg border border-[#DCE5DF] text-xs cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-6 bg-white border border-[#DCE5DF] rounded-xl divide-y divide-[#DCE5DF]">
            <div className="px-6 py-4 bg-[#F6F9F7] border-b border-[#DCE5DF]">
              <h3 className="font-display text-lg font-bold text-[#11221A]">
                {isBn ? `সংরক্ষিত ফলাফল (${results.length})` : `Saved Results (${results.length})`}
              </h3>
            </div>
            {results.length === 0 ? (
              <p className="p-6 text-sm text-[#455950]">
                {isBn ? 'কোনো ফলাফল রেকর্ড এখনও যুক্ত হয়নি।' : 'No student results saved yet.'}
              </p>
            ) : (
              results.map((r) => (
                <div key={r.id} className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#11221A]">
                      {r.studentName} · <span className="font-mono text-xs">{r.rollNumber}</span>
                    </p>
                    <p className="text-xs text-[#455950] tabular-nums">
                      {r.examType} {r.academicYear} · {getClassLabel(r.grade, language)} ({r.section}) ·{' '}
                      {r.totalMarks ? `${r.totalMarks} · ` : ''}GPA {r.gpa} ·{' '}
                      <span className="font-medium text-[#14532D] capitalize">{r.status}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadResultForEdit(r)}
                      className="px-2.5 py-1 text-xs border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
                    >
                      {isBn ? 'সম্পাদনা' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        setFeedback(null);
                        const nextStatus = r.status === 'published' ? 'withheld' : 'published';
                        try {
                          await updateStudentResultStatus(r.id, nextStatus);
                          setResults((prev) =>
                            prev.map((row) => (row.id === r.id ? { ...row, status: nextStatus } : row)),
                          );
                          setFeedback({
                            type: 'ok',
                            text:
                              nextStatus === 'published'
                                ? isBn
                                  ? `${r.studentName}-এর ফলাফল প্রকাশিত হয়েছে।`
                                  : `Published result for ${r.studentName}.`
                                : isBn
                                  ? `${r.studentName}-এর ফলাফল অপ্রকাশিত করা হয়েছে।`
                                  : `Unpublished result for ${r.studentName}.`,
                          });
                        } catch (err) {
                          setFeedback({
                            type: 'err',
                            text: formatFriendlyFirestoreError(err, isBn),
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="px-2.5 py-1 text-xs font-medium border border-[#14532D]/30 text-[#14532D] rounded-md hover:bg-[#EFF4F0] disabled:opacity-60 cursor-pointer"
                    >
                      {r.status === 'published'
                        ? isBn
                          ? 'অপ্রকাশিত করুন'
                          : 'Unpublish'
                        : isBn
                          ? 'প্রকাশ করুন'
                          : 'Publish'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label="Delete result"
                      onClick={async () => {
                        setBusy(true);
                        setFeedback(null);
                        try {
                          await deleteStudentResultDoc(r.id);
                          setResults((prev) => prev.filter((row) => row.id !== r.id));
                          setFeedback({
                            type: 'ok',
                            text: isBn
                              ? `${r.studentName}-এর ফলাফল মুছে ফেলা হয়েছে।`
                              : `Deleted result for ${r.studentName}.`,
                          });
                        } catch (err) {
                          setFeedback({
                            type: 'err',
                            text: formatFriendlyFirestoreError(err, isBn),
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="p-1.5 text-red-700 hover:bg-red-50 rounded-md disabled:opacity-60 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
