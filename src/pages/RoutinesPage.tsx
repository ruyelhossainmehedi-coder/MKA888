import { useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { fetchClassRoutine } from '../services/dataService';
import { CLASS_OPTIONS, getClassLabel, type ClassRoutine, type GradeLevel, type Language, type SchoolDay, type SectionId } from '../types/portal';

interface RoutinesPageProps {
  language: Language;
}

const SECTIONS: SectionId[] = ['A', 'B'];
const DAYS: Array<{ id: SchoolDay; bn: string }> = [
  { id: 'Sunday', bn: 'রবিবার' },
  { id: 'Monday', bn: 'সোমবার' },
  { id: 'Tuesday', bn: 'মঙ্গলবার' },
  { id: 'Wednesday', bn: 'বুধবার' },
  { id: 'Thursday', bn: 'বৃহস্পতিবার' },
];

const toBanglaDigits = (value: string | number) =>
  String(value).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);

const localizeTeacherLabel = (label: string, isBn: boolean) =>
  isBn
    ? label.replace('Sample Teacher', 'নমুনা শিক্ষক').replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])
    : label;

const localizeRoomLabel = (label: string, isBn: boolean) =>
  isBn
    ? label
        .replace('Room [Placeholder', 'কক্ষ [নমুনা')
        .replace('Room [Sample', 'কক্ষ [নমুনা')
        .replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)])
    : label;

export function RoutinesPage({ language }: RoutinesPageProps) {
  const isBn = language === 'bn';
  const [grade, setGrade] = useState<GradeLevel>('1');
  const [section, setSection] = useState<SectionId>('A');
  const [routine, setRoutine] = useState<ClassRoutine | undefined>(undefined);

  useEffect(() => {
    let active = true;
    fetchClassRoutine(grade, section).then((result) => {
      if (active) setRoutine(result);
    });
    return () => {
      active = false;
    };
  }, [grade, section]);

  const timeHeaders = routine?.days.Sunday.map((p) => ({
    label: p.isBreak
      ? isBn
        ? 'বিরতি'
        : 'Break'
      : isBn
        ? `পিরিয়ড ${toBanglaDigits(p.periodNumber)}`
        : `Period ${p.periodNumber}`,
    time: isBn ? toBanglaDigits(p.timeRange) : p.timeRange,
    isBreak: Boolean(p.isBreak),
  }));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-[#14532D] mb-2">
            {isBn ? 'একাডেমিক সময়সূচি · নমুনা' : 'Academic Timetable · Sample Placeholder'}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#11221A] text-balance">
            {isBn ? 'সাপ্তাহিক ক্লাস রুটিন' : 'Weekly Class Routines'}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#455950] leading-relaxed">
            {isBn
              ? 'নিচের শ্রেণি ও শাখা নির্বাচন করে রবি থেকে বৃহস্পতিবারের নমুনা সময়সূচি দেখুন।'
              : 'Select a class and section below to view the illustrative Sunday–Thursday weekly timetable.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="no-print self-start md:self-auto inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#14532D] bg-white border border-[#DCE5DF] rounded-lg hover:bg-[#EFF4F0] hover:border-[#14532D] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          <span>{isBn ? 'রুটিন প্রিন্ট করুন' : 'Print Routine'}</span>
        </button>
      </div>

      {/* Filters */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-[#DCE5DF]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-[#11221A]">
            {isBn ? 'শ্রেণি:' : 'Class:'}
          </span>
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFF4F0] rounded-lg">
            {CLASS_OPTIONS.map((cls) => (
              <button
                key={cls.value}
                type="button"
                onClick={() => setGrade(cls.value)}
                className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  grade === cls.value
                    ? 'bg-white text-[#14532D] shadow-sm'
                    : 'text-[#455950] hover:text-[#11221A]'
                }`}
              >
                {cls.label[language]}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-sm font-medium text-[#11221A]">
            {isBn ? 'শাখা:' : 'Section:'}
          </span>
          <div className="inline-flex items-center gap-1 p-1 bg-[#EFF4F0] rounded-lg">
            {SECTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSection(s)}
                className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  section === s ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950] hover:text-[#11221A]'
                }`}
              >
                {isBn ? (s === 'A' ? 'ক' : 'খ') : `Section ${s}`}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Routine Table */}
      {routine && timeHeaders && (
        <div className="print-container mt-6 bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-[#DCE5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F6F9F7]">
            <div>
              <h2 className="font-display text-xl font-bold text-[#11221A]">
                {isBn
                  ? `${getClassLabel(routine.grade, 'bn')} · শাখা ${routine.section === 'A' ? 'ক' : 'খ'} (নমুনা রুটিন)`
                  : `${getClassLabel(routine.grade, 'en')} · Section ${routine.section} (Sample Routine)`}
              </h2>
              <p className="text-xs text-[#455950] mt-1">
                {routine.classTeacherPlaceholder[language]} ·{' '}
                {localizeRoomLabel(routine.roomPlaceholder, isBn)} ·{' '}
                {isBn
                  ? `${toBanglaDigits('2026')} (নমুনা)`
                  : routine.academicYear}
              </p>
            </div>
            <p className="text-xs font-medium text-[#9A6D20]">
              {isBn ? 'নমুনা প্লেসহোল্ডার সময়সূচি' : 'Sample Placeholder Schedule'}
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-[#DCE5DF] bg-white">
                  <th className="py-3.5 px-4 text-left font-semibold text-[#11221A] w-32 border-r border-[#DCE5DF]">
                    {isBn ? 'বার / সময়' : 'Day / Time'}
                  </th>
                  {timeHeaders.map((header, idx) => (
                    <th
                      key={idx}
                      className={`py-3.5 px-3 text-left font-semibold border-r last:border-r-0 border-[#DCE5DF] ${
                        header.isBreak ? 'bg-[#EFF4F0] text-[#455950] w-24' : 'text-[#11221A]'
                      }`}
                    >
                      <div className="text-xs font-semibold">{header.label}</div>
                      <div className="text-[11px] font-normal text-[#455950] mt-0.5 tabular-nums">
                        {header.time}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE5DF]">
                {DAYS.map((day) => (
                  <tr key={day.id} className="hover:bg-[#F6F9F7]/60 transition-colors">
                    <td className="py-4 px-4 font-semibold text-[#14532D] border-r border-[#DCE5DF] whitespace-nowrap">
                      {isBn ? day.bn : day.id}
                    </td>
                    {routine.days[day.id].map((slot, idx) => (
                      <td
                        key={idx}
                        className={`py-3.5 px-3 align-top border-r last:border-r-0 border-[#DCE5DF] ${
                          slot.isBreak ? 'bg-[#EFF4F0] text-[#455950]' : ''
                        }`}
                      >
                        <div
                          className={`font-medium leading-snug ${
                            slot.isBreak ? 'text-xs' : 'text-[#11221A]'
                          }`}
                        >
                          {slot.subject[language]}
                        </div>
                        {!slot.isBreak && (
                          <div className="text-xs text-[#455950] mt-1">
                            {localizeTeacherLabel(slot.teacherLabel, isBn)}
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
