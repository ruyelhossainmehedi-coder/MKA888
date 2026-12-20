import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CalendarDays, Camera, FileText, ShieldCheck, Users } from 'lucide-react';
import { CAMPUS_HERO_IMAGE, SAMPLE_GALLERY, SAMPLE_NOTICES, SCHOOL_CONTACT } from '../data/sampleData';
import { fetchLivePublishedTeachers, fetchSiteContent } from '../services/dataService';
import { getClassLabel, type Language, type RouteId, type SiteContent, type TeacherProfile } from '../types/portal';
import { SafeImage } from '../components/SafeImage';
import { SchoolCrest } from '../components/SchoolCrest';

interface HomePageProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigate: (route: RouteId) => void;
}

export function HomePage({ language, onLanguageChange, onNavigate }: HomePageProps) {
  const isBn = language === 'bn';
  const latestNotices = SAMPLE_NOTICES.slice(0, 4);
  const previewPhotos = SAMPLE_GALLERY.slice(1, 4);
  const [site, setSite] = useState<SiteContent | null>(null);
  const [liveTeachers, setLiveTeachers] = useState<TeacherProfile[]>([]);

  useEffect(() => {
    void fetchSiteContent().then(setSite);
    void fetchLivePublishedTeachers().then(setLiveTeachers);
  }, []);

  const heroTitle = site
    ? isBn
      ? site.heroTitleBn
      : site.heroTitleEn
    : isBn
      ? 'মিছিরা খাতুন একাডেমীর অফিসিয়াল ওয়েব পোর্টালে স্বাগতম'
      : 'Welcome to the Official Portal of Mishira Khatun Academy';

  const heroSubtitle = site
    ? isBn
      ? site.heroSubtitleBn
      : site.heroSubtitleEn
    : isBn
      ? 'শিক্ষার আলোয় আলোকিত আগামী গড়ার লক্ষ্যে এই ওয়েব পোর্টালে নোটিশ বোর্ড, ক্লাস রুটিন, শিক্ষক পরিচিতি, ফলাফল অনুসন্ধান, অনলাইন ভর্তি এবং ক্যাম্পাস গ্যালারির নমুনা সংস্করণ সাজানো হয়েছে।'
      : 'A clean, modern academic portal designed for students, guardians, and faculty in Bangladesh. Explore notices, weekly routines, faculty directories, admission preview forms, and illustrative campus photography.';

  const portalLinks: Array<{
    route: RouteId;
    title: { en: string; bn: string };
    desc: { en: string; bn: string };
    icon: typeof CalendarDays;
  }> = [
    {
      route: 'routines',
      title: { en: 'Class Routines', bn: 'ক্লাস রুটিন' },
      desc: {
        en: 'Weekly Sunday–Thursday timetables for Classes 1 through 5.',
        bn: 'প্রথম থেকে পঞ্চম শ্রেণির সাপ্তাহিক (রবি–বৃহঃ) সময়সূচি।',
      },
      icon: CalendarDays,
    },
    {
      route: 'teachers',
      title: { en: 'Teachers & Staff', bn: 'শিক্ষকবৃন্দের তথ্য' },
      desc: {
        en: 'Department directory of primary school faculty and office hours.',
        bn: 'বিভাগভিত্তিক শিক্ষকদের পরিচিতি ও দপ্তর সময়।',
      },
      icon: Users,
    },
    {
      route: 'results',
      title: { en: 'Student Result Search', bn: 'ফলাফল অনুসন্ধান' },
      desc: {
        en: 'Look up published results and print Bengali PDF marksheets.',
        bn: 'প্রকাশিত ফলাফল অনুসন্ধান ও বাংলা PDF নম্বরপত্র প্রিন্ট করুন।',
      },
      icon: BookOpen,
    },
    {
      route: 'admission',
      title: { en: 'Online Admission Form', bn: 'অনলাইন ভর্তি আবেদন' },
      desc: {
        en: 'Secure online application with document upload and receipt.',
        bn: 'ছবি ও কাগজপত্র আপলোডসহ নিরাপদ অনলাইন ভর্তি আবেদন।',
      },
      icon: FileText,
    },
    {
      route: 'gallery',
      title: { en: 'Photo Gallery', bn: 'ফটো গ্যালারি' },
      desc: {
        en: 'Curated photography of campus spaces and learning rooms.',
        bn: 'ক্যাম্পাস প্রাঙ্গণ, গ্রন্থাগার ও শ্রেণিকক্ষের চিত্র।',
      },
      icon: Camera,
    },
    {
      route: 'login',
      title: { en: 'Teacher & Admin Login', bn: 'শিক্ষক ও অ্যাডমিন লগইন' },
      desc: {
        en: 'Role-based academic management and Super Admin portal.',
        bn: 'শিক্ষক ব্যবস্থাপনা ও কেন্দ্রীয় সুপার অ্যাডমিন লগইন পাতা।',
      },
      icon: ShieldCheck,
    },
  ];

  return (
    <div>
      {/* Hero Banner */}
      <section className="bg-white border-b border-[#DCE5DF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div>
                <div className="flex items-center gap-4 mb-6">
                  {site?.logoUrl ? (
                    <img
                      src={site.logoUrl}
                      alt={isBn ? 'মিছিরা খাতুন একাডেমী' : 'Mishira Khatun Academy'}
                      className="w-14 h-14 object-contain rounded-lg border border-[#DCE5DF] shrink-0"
                    />
                  ) : (
                    <SchoolCrest className="w-14 h-14 shrink-0" />
                  )}
                  <div>
                    <p className="text-xs font-medium tracking-wide text-[#14532D]">
                      {isBn ? 'মিছিরা খাতুন একাডেমী · বাংলাদেশ' : 'Mishira Khatun Academy · Bangladesh'}
                    </p>
                    <p className="text-xs text-[#455950] mt-0.5 tabular-nums">
                      {site?.eiin || SCHOOL_CONTACT.eiinPlaceholder} ·{' '}
                      {site?.establishedYear || SCHOOL_CONTACT.establishedPlaceholder[language]}
                    </p>
                  </div>
                </div>

                <h1 className="font-display text-3xl sm:text-4xl lg:text-[2.85rem] font-bold leading-[1.18] tracking-tight text-[#11221A] text-balance">
                  {heroTitle}
                </h1>

                <p className="mt-5 text-base leading-relaxed text-[#455950] max-w-xl">
                  {heroSubtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('admission')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{isBn ? 'অনলাইন ভর্তি আবেদন' : 'Online Admission'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('notices')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#14532D]/30 bg-[#F6F9F7] text-[#14532D] text-sm font-medium hover:bg-[#EFF4F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{isBn ? 'নোটিশ বোর্ড দেখুন' : 'View Notice Board'}</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 flex flex-col">
              <div className="relative overflow-hidden rounded-xl border border-[#DCE5DF] bg-[#EFF4F0] aspect-[16/10] lg:aspect-auto lg:flex-1 lg:min-h-[360px]">
                <SafeImage
                  src={site?.heroImageUrl || CAMPUS_HERO_IMAGE}
                  alt={
                    isBn
                      ? 'সবুজ প্রাঙ্গণ ও গাছপালায় ঘেরা মিছিরা খাতুন একাডেমীর ভবন'
                      : 'White and green school campus building surrounded by lush trees'
                  }
                  fallbackLabel={SCHOOL_CONTACT.name[language]}
                  loading="eager"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1E13]/85 via-[#0B1E13]/40 to-transparent px-5 py-4">
                  <p className="text-xs font-medium text-white/95">
                    {isBn
                      ? 'মিছিরা খাতুন একাডেমী · সবুজ ও পরিচ্ছন্ন শিক্ষাবান্ধব পরিবেশ'
                      : 'Mishira Khatun Academy · Green & Academic Environment'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Operational Utility Ribbon */}
      <section className="bg-[#14532D] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs sm:text-sm">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-white/90">
            <span>
              {site
                ? isBn
                  ? site.officeHoursBn
                  : site.officeHoursEn
                : SCHOOL_CONTACT.officeHoursPlaceholder[language]}
            </span>
            <span aria-hidden="true" className="text-white/40">·</span>
            <span>{isBn ? 'প্রথম – পঞ্চম শ্রেণি' : 'Classes 1 – 5'}</span>
            <span aria-hidden="true" className="text-white/40">·</span>
            <button
              type="button"
              onClick={() => onNavigate('results')}
              className="underline underline-offset-4 hover:text-white cursor-pointer"
            >
              {isBn ? 'ফলাফল অনুসন্ধান' : 'Result Lookup'}
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0" role="group" aria-label="Language switch">
            <span className="text-white/75 text-xs">{isBn ? 'ভাষা:' : 'Language:'}</span>
            <div className="inline-flex rounded-md bg-white/10 p-0.5">
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  language === 'en' ? 'bg-white text-[#14532D]' : 'text-white/90 hover:text-white'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('bn')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                  language === 'bn' ? 'bg-white text-[#14532D]' : 'text-white/90 hover:text-white'
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Public Institutional Info & Latest Notices */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Academy Intro Column */}
          <div className="lg:col-span-5">
            <p className="text-xs font-medium text-[#14532D] mb-2">
              {isBn ? 'প্রতিষ্ঠানের পরিচিতি ও ইতিহাস' : 'Public School Information'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#11221A] text-balance">
              {isBn
                ? 'শৃঙ্খলা, নৈতিকতা ও মানসম্মত শিক্ষার অঙ্গীকার'
                : 'Grounded in Discipline, Ethics, and Thoughtful Education'}
            </h2>
            <p className="mt-4 text-sm sm:text-base leading-relaxed text-[#455950]">
              {site
                ? isBn
                  ? site.historyBn
                  : site.historyEn
                : isBn
                  ? 'মিছিরা খাতুন একাডেমী প্রথম থেকে পঞ্চম শ্রেণির শিক্ষার্থীদের জন্য একটি নিরাপদ ও শৃঙ্খলাবদ্ধ শিক্ষাপ্রতিষ্ঠান।'
                  : 'Mishira Khatun Academy offers primary education (Classes 1 to 5) in a respectful, well-organized learning atmosphere.'}
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#455950]">
              <strong className="text-[#11221A]">{isBn ? 'লক্ষ্য: ' : 'Objectives: '}</strong>
              {site ? (isBn ? site.objectivesBn : site.objectivesEn) : ''}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#455950]">
              <strong className="text-[#11221A]">{isBn ? 'সুযোগ-সুবিধা: ' : 'Facilities: '}</strong>
              {site ? (isBn ? site.facilitiesBn : site.facilitiesEn) : ''}
            </p>

            <dl className="mt-7 divide-y divide-[#DCE5DF] border-y border-[#DCE5DF] text-sm">
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#455950]">{isBn ? 'শ্রেণি পরিসর' : 'Grade Levels'}</dt>
                <dd className="font-medium text-[#11221A] tabular-nums">
                  {isBn ? 'প্রথম – পঞ্চম শ্রেণি' : 'Classes 1 – 5'}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#455950]">{isBn ? 'অফিসিয়াল ঠিকানা' : 'Address'}</dt>
                <dd className="font-medium text-[#11221A] text-right">
                  {site
                    ? isBn
                      ? site.addressBn
                      : site.addressEn
                    : SCHOOL_CONTACT.addressPlaceholder[language]}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#455950]">{isBn ? 'স্থানীয় এলাকা' : 'Local Area'}</dt>
                <dd className="font-medium text-[#11221A] text-right">
                  {site ? (isBn ? site.localAreaBn : site.localAreaEn) : '—'}
                </dd>
              </div>
              <div className="py-3 flex items-center justify-between gap-4">
                <dt className="text-[#455950]">{isBn ? 'যোগাযোগ' : 'Contact'}</dt>
                <dd className="font-medium text-[#11221A] tabular-nums text-right">
                  {site?.phone || SCHOOL_CONTACT.phonePlaceholder}
                </dd>
              </div>
            </dl>
          </div>

          {/* Latest Notices List */}
          <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-8">
            <div className="flex items-end justify-between gap-4 pb-5 border-b border-[#DCE5DF]">
              <div>
                <p className="text-xs font-medium text-[#14532D] mb-1">
                  {isBn ? 'সর্বশেষ সংবাদ ও বিজ্ঞপ্তি' : 'Latest News & Notice Board'}
                </p>
                <h2 className="font-display text-2xl font-bold text-[#11221A]">
                  {isBn ? 'সাম্প্রতিক নোটিশ বোর্ড' : 'Recent Announcements'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('notices')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14532D] hover:text-[#0E3B20] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>{isBn ? 'সকল নোটিশ' : 'All Notices'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="divide-y divide-[#DCE5DF]">
              {latestNotices.map((notice) => (
                <button
                  key={notice.id}
                  type="button"
                  onClick={() => onNavigate('notices')}
                  className="w-full text-left py-4 group flex flex-col gap-1.5 cursor-pointer"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#455950] tabular-nums">
                    <span className="font-medium text-[#14532D] capitalize">{notice.category}</span>
                    <span aria-hidden="true">·</span>
                    <span>{notice.date}</span>
                    {notice.pinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#9A6D20] font-medium">
                          {isBn ? 'পিন করা' : 'Pinned'}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>{notice.referenceCode}</span>
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-semibold text-[#11221A] group-hover:text-[#14532D] transition-colors">
                    {notice.title[language]}
                  </h3>
                  <p className="text-sm text-[#455950] line-clamp-2">{notice.summary[language]}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Portal Directory Section */}
      <section className="bg-white border-y border-[#DCE5DF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-[#14532D] mb-2">
              {isBn ? 'পোর্টাল সেবাসমূহ' : 'Portal Directory'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#11221A] text-balance">
              {isBn
                ? 'প্রয়োজনীয় একাডেমিক ও প্রশাসনিক বিভাগসমূহ'
                : 'Essential Academic and Administrative Pages'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {portalLinks.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  className="text-left p-6 rounded-xl border border-[#DCE5DF] bg-[#F6F9F7] hover:bg-white hover:border-[#14532D]/40 transition-colors flex flex-col justify-between gap-5 cursor-pointer group"
                >
                  <div>
                    <Icon className="w-5 h-5 text-[#14532D] mb-4" aria-hidden="true" />
                    <h3 className="font-display text-lg font-semibold text-[#11221A] group-hover:text-[#14532D] transition-colors">
                      {item.title[language]}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#455950]">{item.desc[language]}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14532D]">
                    <span>{isBn ? 'প্রবেশ করুন' : 'Open Section'}</span>
                    <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Dedicated Homepage Section: শিক্ষক পরিচিতি (Teacher Introduction) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16 border-b border-[#DCE5DF]">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#14532D] mb-1.5">
              {isBn ? 'মিছিরা খাতুন একাডেমী · সম্মানিত শিক্ষকবৃন্দ' : 'Mishira Khatun Academy · Faculty'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#11221A]">
              {isBn ? 'শিক্ষক পরিচিতি' : 'Teacher Introduction'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('teachers')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14532D] hover:text-[#0E3B20] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isBn ? 'সকল শিক্ষক দেখুন' : 'View All Teachers'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {liveTeachers.length === 0 ? (
          <div className="bg-white border border-[#DCE5DF] rounded-xl p-8 text-center">
            <p className="text-sm text-[#455950]">
              {isBn
                ? 'প্রধান শিক্ষক / শিক্ষক প্যানেল থেকে অনুমোদিত শিক্ষক প্রোফাইল প্রকাশ করলে তা এখানে স্বয়ংক্রিয়ভাবে প্রদর্শিত হবে।'
                : 'Approved active teacher profiles published from the Teacher/Headteacher panel will appear here automatically.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('teachers')}
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#14532D] border border-[#DCE5DF] rounded-lg hover:bg-[#EFF4F0] cursor-pointer"
            >
              <span>{isBn ? 'শিক্ষক পাতা দেখুন' : 'Open Teachers Page'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {liveTeachers.map((teacher) => (
              <article
                key={teacher.id}
                className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="aspect-[4/3] bg-[#EFF4F0] overflow-hidden flex items-center justify-center border-b border-[#DCE5DF]">
                  {teacher.photoUrl ? (
                    <img
                      src={teacher.photoUrl}
                      alt={teacher.displayName[language]}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-[#14532D] text-white font-display text-xl font-bold flex items-center justify-center">
                      {teacher.initials}
                    </div>
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col gap-1.5">
                  <h3 className="font-display text-base font-bold text-[#11221A] leading-snug">
                    {teacher.displayName[language]}
                  </h3>
                  <p className="text-xs font-medium text-[#14532D]">{teacher.roleTitle[language]}</p>
                  {teacher.subjects.length > 0 && (
                    <p className="text-xs text-[#455950] mt-1">
                      <span className="font-semibold text-[#11221A]">
                        {isBn ? 'বিষয়: ' : 'Subjects: '}
                      </span>
                      {teacher.subjects.map((s) => s[language]).join(', ')}
                    </p>
                  )}
                  {teacher.assignedClasses && teacher.assignedClasses.length > 0 && (
                    <p className="text-xs text-[#455950]">
                      <span className="font-semibold text-[#11221A]">
                        {isBn ? 'শ্রেণি: ' : 'Classes: '}
                      </span>
                      {teacher.assignedClasses.map((g) => getClassLabel(g, language)).join(', ')}
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Gallery Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-[#14532D] mb-1.5">
              {isBn ? 'ক্যাম্পাস গ্যালারি' : 'Campus Preview'}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#11221A]">
              {isBn ? 'প্রতীকী বিদ্যালয় প্রাঙ্গণ চিত্র' : 'Illustrative School Spaces'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('gallery')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14532D] hover:text-[#0E3B20] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>{isBn ? 'সম্পূর্ণ গ্যালারি দেখুন' : 'View Full Gallery'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {previewPhotos.map((photo) => (
            <figure
              key={photo.id}
              onClick={() => onNavigate('gallery')}
              className="group cursor-pointer"
            >
              <div className="aspect-[4/3] overflow-hidden rounded-xl border border-[#DCE5DF] bg-[#EFF4F0]">
                <SafeImage
                  src={photo.imageSrc}
                  alt={photo.alt[language]}
                  fallbackLabel={photo.title[language]}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <figcaption className="mt-3">
                <p className="text-xs text-[#455950] tabular-nums">
                  {photo.figureNumber} · {photo.category}
                </p>
                <p className="font-display text-base font-semibold text-[#11221A] group-hover:text-[#14532D] mt-0.5 transition-colors">
                  {photo.title[language]}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </section>
    </div>
  );
}
