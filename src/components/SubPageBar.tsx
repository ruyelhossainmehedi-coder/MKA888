import { ArrowLeft } from 'lucide-react';
import type { Language, RouteId } from '../types/portal';

interface SubPageBarProps {
  activeRoute: Exclude<RouteId, 'home'>;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigateHome: () => void;
}

const ROUTE_TITLES: Record<Exclude<RouteId, 'home'>, { en: string; bn: string }> = {
  notices: { en: 'Notices & News', bn: 'নোটিশ ও সংবাদ' },
  routines: { en: 'Class Routines', bn: 'ক্লাস রুটিন' },
  teachers: { en: 'Teachers & Staff', bn: 'শিক্ষক ও কর্মকর্তা' },
  results: { en: 'Student Result Search', bn: 'শিক্ষার্থী ফলাফল অনুসন্ধান' },
  admission: { en: 'Online Admission', bn: 'অনলাইন ভর্তি আবেদন' },
  gallery: { en: 'Photo Gallery', bn: 'ফটো গ্যালারি' },
  login: { en: 'Teacher & Admin Login', bn: 'শিক্ষক ও অ্যাডমিন লগইন' },
};

export function SubPageBar({
  activeRoute,
  language,
  onLanguageChange,
  onNavigateHome,
}: SubPageBarProps) {
  const isBn = language === 'bn';

  return (
    <div className="no-print bg-white border-b border-[#DCE5DF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onNavigateHome}
            className="inline-flex items-center gap-1.5 font-medium text-[#14532D] hover:text-[#0E3B20] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isBn ? 'হোম পেজে ফিরুন' : 'Back to Home'}</span>
          </button>
          <span aria-hidden="true" className="text-[#DCE5DF]">/</span>
          <span className="text-[#455950] truncate">{ROUTE_TITLES[activeRoute][language]}</span>
        </div>

        <div className="flex items-center gap-2 shrink-0" role="group" aria-label={isBn ? 'ভাষা পরিবর্তন' : 'Language switch'}>
          <span className="hidden sm:inline text-xs text-[#455950]">
            {isBn ? 'ভাষা:' : 'Language:'}
          </span>
          <div className="inline-flex rounded-md bg-[#EFF4F0] p-0.5">
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              aria-pressed={language === 'en'}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                language === 'en'
                  ? 'bg-white text-[#14532D] shadow-sm'
                  : 'text-[#455950] hover:text-[#11221A]'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => onLanguageChange('bn')}
              aria-pressed={language === 'bn'}
              className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                language === 'bn'
                  ? 'bg-white text-[#14532D] shadow-sm'
                  : 'text-[#455950] hover:text-[#11221A]'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
