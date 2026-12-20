import { useEffect, useMemo, useState } from 'react';
import { Clock, Search } from 'lucide-react';
import { fetchTeachers } from '../services/dataService';
import {
  CLASS_OPTIONS,
  getClassLabel,
  type GradeLevel,
  type Language,
  type TeacherProfile,
} from '../types/portal';

interface TeachersPageProps {
  language: Language;
}

export function TeachersPage({ language }: TeachersPageProps) {
  const isBn = language === 'bn';
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [classFilter, setClassFilter] = useState<'all' | GradeLevel>('all');
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    let active = true;
    fetchTeachers().then((items) => {
      if (active) setTeachers(items);
    });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return teachers.filter((t) => {
      const classOk =
        classFilter === 'all' ||
        (t.assignedClasses && t.assignedClasses.includes(classFilter));
      const queryOk =
        !q ||
        t.displayName.en.toLowerCase().includes(q) ||
        t.displayName.bn.toLowerCase().includes(q) ||
        t.roleTitle.en.toLowerCase().includes(q) ||
        t.roleTitle.bn.toLowerCase().includes(q) ||
        t.subjects.some(
          (s) => s.en.toLowerCase().includes(q) || s.bn.toLowerCase().includes(q),
        );
      return classOk && queryOk;
    });
  }, [teachers, classFilter, searchTerm]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="max-w-3xl mb-10">
        <p className="text-xs font-medium text-[#14532D] mb-2">
          {isBn
            ? 'মিছিরা খাতুন একাডেমী · প্রথম – পঞ্চম শ্রেণি'
            : 'Mishira Khatun Academy · Classes 1–5'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#11221A] text-balance">
          {isBn ? 'শিক্ষক পরিচিতি ও শিক্ষকবৃন্দের তথ্য' : 'Teacher Introduction & Faculty Profiles'}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#455950] leading-relaxed">
          {isBn
            ? 'বিদ্যালয়ের অনুমোদিত শিক্ষকদের অফিসিয়াল নাম, পদবি, পাঠদানের শ্রেণি এবং প্রাথমিক বিষয়সমূহ। কোনো ব্যক্তিগত Gmail বা অ্যাকাউন্ট আইডি এখানে প্রদর্শিত হয় না।'
            : 'Official teacher names, designations, assigned primary classes (1–5), and subjects. Personal emails and Firebase UIDs are never exposed publicly.'}
        </p>
      </div>

      {/* Filters by Primary Class (1–5 ONLY — No Science/Commerce/Arts groups) */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-[#DCE5DF]">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFF4F0] rounded-lg">
          <button
            type="button"
            onClick={() => setClassFilter('all')}
            className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              classFilter === 'all'
                ? 'bg-white text-[#14532D] shadow-sm'
                : 'text-[#455950] hover:text-[#11221A]'
            }`}
          >
            {isBn ? 'সকল শ্রেণি' : 'All Classes'}
          </button>
          {CLASS_OPTIONS.map((cls) => (
            <button
              key={cls.value}
              type="button"
              onClick={() => setClassFilter(cls.value)}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                classFilter === cls.value
                  ? 'bg-white text-[#14532D] shadow-sm'
                  : 'text-[#455950] hover:text-[#11221A]'
              }`}
            >
              {cls.label[language]}
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-[#455950] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isBn ? 'নাম, পদবি বা বিষয় খুঁজুন...' : 'Search name, role, or subject...'}
            aria-label={isBn ? 'শিক্ষক খুঁজুন' : 'Search teachers'}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
          />
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="mt-8 bg-white border border-[#DCE5DF] rounded-xl p-10 text-center">
          <p className="font-display text-lg font-semibold text-[#11221A]">
            {isBn ? 'কোনো শিক্ষক প্রোফাইল পাওয়া যায়নি' : 'No matching teacher profiles found'}
          </p>
          <button
            type="button"
            onClick={() => {
              setClassFilter('all');
              setSearchTerm('');
            }}
            className="mt-4 px-4 py-2 text-sm font-medium text-[#14532D] border border-[#DCE5DF] rounded-lg hover:bg-[#EFF4F0] cursor-pointer"
          >
            {isBn ? 'সকল শ্রেণি দেখুন' : 'Show All Classes'}
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {filtered.map((teacher) => (
            <article
              key={teacher.id}
              className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden flex flex-col justify-between"
            >
              <div>
                <div className="aspect-[4/3] bg-[#EFF4F0] overflow-hidden flex items-center justify-center border-b border-[#DCE5DF]">
                  {teacher.photoUrl ? (
                    <img
                      src={teacher.photoUrl}
                      alt={teacher.displayName[language]}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div
                      className="w-16 h-16 rounded-full bg-[#14532D] text-white font-display font-bold text-xl flex items-center justify-center shrink-0"
                      aria-hidden="true"
                    >
                      {teacher.initials}
                    </div>
                  )}
                </div>

                <div className="p-5">
                  {teacher.isSamplePlaceholder && (
                    <p className="text-[11px] text-[#9A6D20] font-medium mb-1">
                      {isBn ? 'নমুনা প্রোফাইল' : 'Sample Placeholder'}
                    </p>
                  )}
                  <h2 className="font-display text-lg font-bold text-[#11221A] leading-snug">
                    {teacher.displayName[language]}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-[#14532D]">
                    {teacher.roleTitle[language]}
                  </p>

                  {teacher.bio && teacher.bio[language] && (
                    <p className="mt-2.5 text-xs text-[#455950] leading-relaxed line-clamp-3">
                      {teacher.bio[language]}
                    </p>
                  )}

                  <dl className="mt-4 pt-3 border-t border-[#DCE5DF] space-y-2 text-xs text-[#455950]">
                    {teacher.assignedClasses && teacher.assignedClasses.length > 0 && (
                      <div>
                        <dt className="text-[#11221A] font-medium">
                          {isBn ? 'পাঠদানের শ্রেণি' : 'Classes'}
                        </dt>
                        <dd className="mt-0.5">
                          {teacher.assignedClasses
                            .map((g) => getClassLabel(g, language))
                            .join(', ')}
                        </dd>
                      </div>
                    )}
                    {teacher.subjects.length > 0 && (
                      <div>
                        <dt className="text-[#11221A] font-medium">
                          {isBn ? 'বিষয়সমূহ' : 'Subjects'}
                        </dt>
                        <dd className="mt-0.5">
                          {teacher.subjects.map((s) => s[language]).join(', ')}
                        </dd>
                      </div>
                    )}
                    {teacher.qualificationPlaceholder[language] && (
                      <div>
                        <dt className="text-[#11221A] font-medium">
                          {isBn ? 'যোগ্যতা' : 'Qualification'}
                        </dt>
                        <dd className="mt-0.5">{teacher.qualificationPlaceholder[language]}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              {teacher.officeHoursPlaceholder[language] && (
                <div className="px-5 py-3 border-t border-[#DCE5DF] text-xs text-[#455950] flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#14532D] shrink-0" />
                  <span className="tabular-nums">{teacher.officeHoursPlaceholder[language]}</span>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
