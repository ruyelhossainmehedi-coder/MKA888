import { useEffect, useState, type FormEvent } from 'react';
import { Download, Eye, Info, Printer, Search } from 'lucide-react';
import { searchSampleResult } from '../services/dataService';
import {
  CLASS_OPTIONS,
  getClassLabel,
  type GradeLevel,
  type Language,
  type ResultSearchQuery,
  type SampleResultRecord,
  type SectionId,
} from '../types/portal';
import { SchoolCrest } from '../components/SchoolCrest';

interface ResultsPageProps {
  language: Language;
}

const EXAM_TYPES: Array<{ id: ResultSearchQuery['examType']; bn: string }> = [
  { id: 'Annual', bn: 'বার্ষিক পরীক্ষা' },
  { id: 'Half-Yearly', bn: 'অর্ধবার্ষিক পরীক্ষা' },
  { id: 'Pre-Test', bn: 'প্রাক-নির্বাচনি পরীক্ষা' },
  { id: 'Test', bn: 'নির্বাচনি পরীক্ষা' },
];

const EXAM_LABEL_MAP: Record<ResultSearchQuery['examType'], { en: string; bn: string }> = {
  Annual: { en: 'Annual Examination', bn: 'বার্ষিক পরীক্ষা' },
  'Half-Yearly': { en: 'Half-Yearly Examination', bn: 'অর্ধবার্ষিক পরীক্ষা' },
  'Pre-Test': { en: 'Pre-Test Examination', bn: 'প্রাক-নির্বাচনি পরীক্ষা' },
  Test: { en: 'Test Examination', bn: 'নির্বাচনি পরীক্ষা' },
};

const toBanglaDigits = (val: string) =>
  val.replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

const RESULT_QUERY_STORAGE_KEY = 'mka_result_search_query';

const DEFAULT_RESULT_QUERY: ResultSearchQuery = {
  examType: 'Annual',
  academicYear: '2026',
  grade: '5',
  section: 'A',
  rollNumber: '',
};

export function ResultsPage({ language }: ResultsPageProps) {
  const isBn = language === 'bn';
  const [query, setQuery] = useState<ResultSearchQuery>(() => {
    try {
      const raw = window.sessionStorage.getItem(RESULT_QUERY_STORAGE_KEY);
      if (raw) return { ...DEFAULT_RESULT_QUERY, ...(JSON.parse(raw) as Partial<ResultSearchQuery>) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_RESULT_QUERY;
  });
  const [hasSearched, setHasSearched] = useState(false);
  const [result, setResult] = useState<SampleResultRecord | null>(null);
  const [showMarksheet, setShowMarksheet] = useState(false);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    try {
      window.sessionStorage.setItem(RESULT_QUERY_STORAGE_KEY, JSON.stringify(query));
    } catch {
      // ignore storage errors
    }
  }, [query]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!query.rollNumber.trim()) {
      setErrorMsg(
        isBn
          ? 'অনুগ্রহ করে শিক্ষার্থীর রোল নম্বর অথবা নমুনা কোড (যেমন: SAMPLE-101) লিখুন।'
          : 'Please enter a roll number or sample code (for example: SAMPLE-101).',
      );
      return;
    }
    setSearching(true);
    try {
      const found = await searchSampleResult(query);
      setResult(found);
      setShowMarksheet(false);
      setHasSearched(true);
    } finally {
      setSearching(false);
    }
  };

  const loadSample = async (samplePreset: ResultSearchQuery) => {
    setQuery(samplePreset);
    setErrorMsg('');
    setSearching(true);
    try {
      const found = await searchSampleResult(samplePreset);
      setResult(found);
      setShowMarksheet(true);
      setHasSearched(true);
    } finally {
      setSearching(false);
    }
  };

  const handleReset = () => {
    setQuery({
      examType: 'Annual',
      academicYear: '2026',
      grade: '5',
      section: 'A',
      rollNumber: '',
    });
    setResult(null);
    setShowMarksheet(false);
    setHasSearched(false);
    setErrorMsg('');
  };

  const computedTotalMarks =
    result?.totalMarks ||
    result?.subjects
      .reduce((acc, sub) => acc + (Number.isNaN(Number(sub.sampleMarks)) ? 0 : Number(sub.sampleMarks)), 0)
      .toString() ||
    '--';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="no-print max-w-3xl mb-8">
        <p className="text-xs font-medium text-[#14532D] mb-2">
          {isBn ? 'ফলাফল অনুসন্ধান · প্রথম – পঞ্চম শ্রেণি' : 'Student Result Search · Classes 1–5'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#11221A] text-balance">
          {isBn ? 'শিক্ষার্থী ফলাফল অনুসন্ধান' : 'Student Result Search'}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#455950] leading-relaxed">
          {isBn
            ? 'শ্রেণি, শাখা, শিক্ষাবর্ষ, পরীক্ষা এবং রোল নম্বর দিয়ে কেবল আনুষ্ঠানিকভাবে প্রকাশিত ফলাফল অনুসন্ধান করা যাবে। গোপনীয়তা রক্ষার্থে অপ্রকাশিত ফলাফল ও সম্পূর্ণ তালিকা জনসাধারণের জন্য বন্ধ রয়েছে।'
            : 'Search officially published results using class, section, year, examination, and roll number. Unpublished results and bulk listings remain protected.'}
        </p>
      </div>

      {/* Sample Demo Codes */}
      <div className="no-print mb-8 p-4 rounded-xl border border-[#DCE5DF] bg-[#EFF4F0] flex items-start gap-3 text-sm text-[#11221A]">
        <Info className="w-5 h-5 text-[#14532D] shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-semibold">
            {isBn ? 'নম্বরপত্র প্রিভিউ নির্দেশিকা' : 'Marksheet Preview & Privacy Notice'}
          </p>
          <p className="mt-1 text-xs sm:text-sm text-[#455950]">
            {isBn
              ? 'শিক্ষক প্যানেল থেকে ফলাফল প্রকাশ করা হলে তা রোল নম্বর দিয়ে সরাসরি পাওয়া যাবে। প্রিন্ট ও PDF ডিজাইন যাচাই করতে নিচের নমুনা কোড ব্যবহার করুন।'
              : 'Live results published by teachers appear immediately by roll lookup. Use the sample codes below to preview the printable PDF marksheet layout.'}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() =>
                void loadSample({
                  examType: 'Annual',
                  academicYear: '2026',
                  grade: '5',
                  section: 'A',
                  rollNumber: 'SAMPLE-101',
                })
              }
              className="px-3 py-1.5 text-xs font-mono bg-white border border-[#DCE5DF] rounded-md text-[#14532D] hover:border-[#14532D] cursor-pointer"
            >
              {isBn ? 'SAMPLE-101 (পঞ্চম শ্রেণি · বার্ষিক)' : 'SAMPLE-101 (Class 5 · Annual)'}
            </button>
            <button
              type="button"
              onClick={() =>
                void loadSample({
                  examType: 'Half-Yearly',
                  academicYear: '2026',
                  grade: '3',
                  section: 'A',
                  rollNumber: 'SAMPLE-102',
                })
              }
              className="px-3 py-1.5 text-xs font-mono bg-white border border-[#DCE5DF] rounded-md text-[#14532D] hover:border-[#14532D] cursor-pointer"
            >
              {isBn ? 'SAMPLE-102 (তৃতীয় শ্রেণি · অর্ধবার্ষিক)' : 'SAMPLE-102 (Class 3 · Half-Yearly)'}
            </button>
          </div>
        </div>
      </div>

      {/* Search Form */}
      <form
        onSubmit={handleSubmit}
        className="no-print bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-8"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label htmlFor="result-exam" className="block text-xs font-semibold text-[#11221A] mb-1.5">
              {isBn ? 'পরীক্ষা' : 'Examination'}
            </label>
            <select
              id="result-exam"
              value={query.examType}
              onChange={(e) =>
                setQuery((prev) => ({
                  ...prev,
                  examType: e.target.value as ResultSearchQuery['examType'],
                }))
              }
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
            >
              {EXAM_TYPES.map((exam) => (
                <option key={exam.id} value={exam.id}>
                  {isBn ? exam.bn : exam.id}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="result-year" className="block text-xs font-semibold text-[#11221A] mb-1.5">
              {isBn ? 'শিক্ষাবর্ষ' : 'Academic Year'}
            </label>
            <select
              id="result-year"
              value={query.academicYear}
              onChange={(e) => setQuery((prev) => ({ ...prev, academicYear: e.target.value }))}
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#DCE5DF] rounded-lg tabular-nums focus:outline-none focus:border-[#14532D]"
            >
              <option value="2026">2026</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
            </select>
          </div>

          <div>
            <label htmlFor="result-grade" className="block text-xs font-semibold text-[#11221A] mb-1.5">
              {isBn ? 'শ্রেণি' : 'Class'}
            </label>
            <select
              id="result-grade"
              value={query.grade}
              onChange={(e) =>
                setQuery((prev) => ({ ...prev, grade: e.target.value as GradeLevel }))
              }
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
            >
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls.value} value={cls.value}>
                  {cls.label[language]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="result-section" className="block text-xs font-semibold text-[#11221A] mb-1.5">
              {isBn ? 'শাখা' : 'Section'}
            </label>
            <select
              id="result-section"
              value={query.section}
              onChange={(e) =>
                setQuery((prev) => ({ ...prev, section: e.target.value as SectionId }))
              }
              className="w-full px-3 py-2.5 text-sm bg-white border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
            >
              <option value="A">{isBn ? 'শাখা ক (A)' : 'Section A'}</option>
              <option value="B">{isBn ? 'শাখা খ (B)' : 'Section B'}</option>
            </select>
          </div>

          <div>
            <label htmlFor="result-roll" className="block text-xs font-semibold text-[#11221A] mb-1.5">
              {isBn ? 'রোল নম্বর' : 'Roll Number'}
            </label>
            <input
              id="result-roll"
              type="text"
              value={query.rollNumber}
              onChange={(e) => setQuery((prev) => ({ ...prev, rollNumber: e.target.value }))}
              placeholder="e.g. 101"
              className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
            />
          </div>
        </div>

        {errorMsg && <p className="mt-3 text-sm text-red-700 font-medium">{errorMsg}</p>}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Search className="w-4 h-4" />
            <span>
              {searching
                ? isBn
                  ? 'অনুসন্ধান চলছে...'
                  : 'Searching...'
                : isBn
                  ? 'ফলাফল অনুসন্ধান করুন'
                  : 'Search Result'}
            </span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="px-4 py-2.5 rounded-lg border border-[#DCE5DF] bg-white text-sm font-medium text-[#455950] hover:text-[#11221A] hover:bg-[#F6F9F7] cursor-pointer"
          >
            {isBn ? 'রিসেট' : 'Reset'}
          </button>
        </div>
      </form>

      {/* No Result State */}
      {hasSearched && !result && (
        <div className="mt-8 bg-white border border-[#DCE5DF] rounded-xl p-8 text-center">
          <h2 className="font-display text-xl font-bold text-[#11221A]">
            {isBn ? 'প্রকাশিত ফলাফল পাওয়া যায়নি' : 'No Published Result Found'}
          </h2>
          <p className="mt-2 text-sm text-[#455950] max-w-lg mx-auto">
            {isBn
              ? 'প্রদত্ত শ্রেণি, শাখা, শিক্ষাবর্ষ ও রোল নম্বরের কোনো প্রকাশিত ফলাফল পাওয়া যায়নি। ফলাফল অপ্রকাশিত থাকলে তা এখানে প্রদর্শিত হবে না।'
              : 'No officially published result matches that class, section, year, exam, and roll number.'}
          </p>
        </div>
      )}

      {/* Matching Record Summary Gate before revealing full marksheet */}
      {result && !showMarksheet && (
        <div className="mt-8 bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#14532D]">
              {result.isSamplePlaceholder
                ? isBn
                  ? 'নমুনা রেকর্ড পাওয়া গেছে'
                  : 'Sample Preview Record Found'
                : isBn
                  ? 'প্রকাশিত ফলাফল পাওয়া গেছে'
                  : 'Published Result Found'}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#11221A] mt-1">
              {result.studentLabel[language]}
            </h2>
            <p className="text-sm text-[#455950] mt-1 tabular-nums">
              {getClassLabel(result.grade, language)} ({result.section || query.section}) ·{' '}
              {isBn ? `রোল: ${result.sampleRoll}` : `Roll: ${result.sampleRoll}`} ·{' '}
              {EXAM_LABEL_MAP[result.examType][language]} {result.academicYear}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowMarksheet(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            <span>{isBn ? 'সম্পূর্ণ নম্বরপত্র দেখুন' : 'View Marksheet'}</span>
          </button>
        </div>
      )}

      {/* Full Vector Bengali Printable PDF Marksheet */}
      {result && showMarksheet && (
        <div className="print-container mt-8 bg-white border-2 border-[#14532D]/30 rounded-xl overflow-hidden">
          <div className="px-6 py-7 bg-[#F6F9F7] border-b border-[#DCE5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <SchoolCrest className="w-16 h-16 shrink-0" />
              <div>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#11221A]">
                  {isBn ? 'মিছিরা খাতুন একাডেমী' : 'Mishira Khatun Academy'}
                </h2>
                {result.isSamplePlaceholder && (
                  <p className="text-[11px] font-medium text-[#9A6D20] mt-1">
                    {isBn
                      ? 'নমুনা প্রিভিউ — প্রকৃত ফলাফল নয়'
                      : 'Sample Preview Only — Not an Official Record'}
                  </p>
                )}
              </div>
            </div>

            <div className="no-print flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#14532D] rounded-lg hover:bg-[#0E3B20] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>{isBn ? 'PDF ডাউনলোড' : 'Download PDF'}</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#14532D] bg-white border border-[#DCE5DF] rounded-lg hover:bg-[#EFF4F0] cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>{isBn ? 'প্রিন্ট' : 'Print'}</span>
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-10">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-3.5 pb-6 border-b border-[#DCE5DF] text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-[#455950]">{isBn ? 'শিক্ষার্থীর নাম:' : 'Student Name:'}</dt>
                <dd className="font-bold text-[#11221A] text-right">
                  {result.studentLabel[language]}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#455950]">{isBn ? 'রোল নম্বর:' : 'Roll Number:'}</dt>
                <dd className="font-mono font-semibold text-[#11221A] tabular-nums">
                  {result.sampleRoll}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#455950]">{isBn ? 'শ্রেণি ও শাখা:' : 'Class & Section:'}</dt>
                <dd className="font-medium text-[#11221A] text-right">
                  {getClassLabel(result.grade, language)} · {isBn ? 'শাখা' : 'Sec'}{' '}
                  {result.section || query.section}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#455950]">{isBn ? 'পরীক্ষা ও সাল:' : 'Exam & Year:'}</dt>
                <dd className="font-medium text-[#11221A] text-right tabular-nums">
                  {EXAM_LABEL_MAP[result.examType][language]},{' '}
                  {isBn ? toBanglaDigits(result.academicYear) : result.academicYear}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#455950]">{isBn ? 'মোট নম্বর:' : 'Total Marks:'}</dt>
                <dd className="font-bold text-[#11221A] tabular-nums">
                  {isBn && computedTotalMarks !== '--'
                    ? toBanglaDigits(computedTotalMarks)
                    : computedTotalMarks}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#455950]">{isBn ? 'জিপিএ (GPA):' : 'GPA:'}</dt>
                <dd className="font-bold text-[#14532D] tabular-nums">
                  {result.gpaPlaceholder}
                </dd>
              </div>
            </dl>

            <div className="mt-6 overflow-x-auto">
              <table className="w-full min-w-[520px] border-collapse text-sm border border-[#DCE5DF]">
                <thead>
                  <tr className="bg-[#EFF4F0] border-b border-[#DCE5DF] text-left text-xs text-[#11221A]">
                    <th className="py-3 px-4 font-semibold border-r border-[#DCE5DF]">
                      {isBn ? 'কোড' : 'Code'}
                    </th>
                    <th className="py-3 px-4 font-semibold border-r border-[#DCE5DF]">
                      {isBn ? 'বিষয়' : 'Subject'}
                    </th>
                    <th className="py-3 px-4 font-semibold text-right border-r border-[#DCE5DF]">
                      {isBn ? 'প্রাপ্ত নম্বর' : 'Marks'}
                    </th>
                    <th className="py-3 px-4 font-semibold text-center border-r border-[#DCE5DF]">
                      {isBn ? 'লেটার গ্রেড' : 'Grade'}
                    </th>
                    <th className="py-3 px-4 font-semibold text-right">
                      {isBn ? 'গ্রেড পয়েন্ট' : 'Grade Point'}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE5DF]">
                  {result.subjects.map((sub, idx) => (
                    <tr key={`${sub.code}-${idx}`}>
                      <td className="py-3 px-4 font-mono text-xs text-[#455950] tabular-nums border-r border-[#DCE5DF]">
                        {sub.code}
                      </td>
                      <td className="py-3 px-4 font-medium text-[#11221A] border-r border-[#DCE5DF]">
                        {sub.subject[language]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#11221A] tabular-nums border-r border-[#DCE5DF]">
                        {isBn && sub.sampleMarks && sub.sampleMarks !== '--'
                          ? toBanglaDigits(sub.sampleMarks)
                          : sub.sampleMarks}
                      </td>
                      <td className="py-3 px-4 text-center font-semibold text-[#14532D] border-r border-[#DCE5DF]">
                        {sub.sampleGrade}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-[#455950] tabular-nums">
                        {sub.samplePoint}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="no-print mt-6 text-[11px] text-[#455950] text-center">
              {isBn
                ? 'টিপস: বাংলা ফন্ট নিখুঁত রাখতে "PDF ডাউনলোড" বোতামে ক্লিক করে Destination হিসেবে "Save as PDF" নির্বাচন করুন।'
                : 'Tip: Click "Download PDF" and select "Save as PDF" for crisp vector Bengali typography.'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
