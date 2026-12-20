import { useEffect, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { fetchNotices } from '../services/dataService';
import type { Language, NoticeCategory, NoticeItem } from '../types/portal';

interface NoticesPageProps {
  language: Language;
}

const CATEGORIES: Array<{ id: NoticeCategory; label: { en: string; bn: string } }> = [
  { id: 'all', label: { en: 'All', bn: 'সকল' } },
  { id: 'academic', label: { en: 'Academic', bn: 'একাডেমিক' } },
  { id: 'exam', label: { en: 'Examination', bn: 'পরীক্ষা' } },
  { id: 'events', label: { en: 'Events', bn: 'অনুষ্ঠান' } },
  { id: 'holiday', label: { en: 'Holidays', bn: 'ছুটি' } },
];

const CATEGORY_LABELS: Record<Exclude<NoticeCategory, 'all'>, { en: string; bn: string }> = {
  academic: { en: 'Academic', bn: 'একাডেমিক' },
  exam: { en: 'Examination', bn: 'পরীক্ষা' },
  events: { en: 'Events', bn: 'অনুষ্ঠান' },
  holiday: { en: 'Holidays', bn: 'ছুটি' },
};

export function NoticesPage({ language }: NoticesPageProps) {
  const isBn = language === 'bn';
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<NoticeCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedNotice, setSelectedNotice] = useState<NoticeItem | null>(null);

  useEffect(() => {
    let active = true;
    fetchNotices().then((items) => {
      if (active) {
        setNotices(items);
        setLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedNotice) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedNotice(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedNotice]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return notices.filter((item) => {
      const catOk = category === 'all' || item.category === category;
      const queryOk =
        !q ||
        item.title.en.toLowerCase().includes(q) ||
        item.title.bn.toLowerCase().includes(q) ||
        item.referenceCode.toLowerCase().includes(q) ||
        item.summary.en.toLowerCase().includes(q) ||
        item.summary.bn.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [notices, category, searchTerm]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="max-w-3xl mb-10">
        <p className="text-xs font-medium text-[#14532D] mb-2">
          {isBn ? 'সংবাদ ও বিজ্ঞপ্তি · নমুনা বোর্ড' : 'News & Notice Board · Sample Placeholder'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#11221A] text-balance">
          {isBn ? 'সর্বশেষ নোটিশ ও প্রাতিষ্ঠানিক ঘোষণা' : 'Latest News and Notice Board'}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#455950] leading-relaxed">
          {isBn
            ? 'এখানে প্রদর্শিত সকল বিজ্ঞপ্তি শুধুমাত্র কাঠামো প্রদর্শনের জন্য নমুনা হিসেবে রাখা হয়েছে। ভবিষ্যতে ডেটাবেস যুক্ত হলে প্রকৃত নোটিশ প্রকাশিত হবে।'
            : 'All announcements listed below are clearly labeled sample placeholders illustrating the board layout prior to database integration.'}
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#DCE5DF]">
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFF4F0] rounded-lg"
          role="tablist"
          aria-label={isBn ? 'নোটিশ বিভাগ' : 'Notice categories'}
        >
          {CATEGORIES.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={category === tab.id}
              onClick={() => setCategory(tab.id)}
              className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                category === tab.id
                  ? 'bg-white text-[#14532D] shadow-sm'
                  : 'text-[#455950] hover:text-[#11221A]'
              }`}
            >
              {tab.label[language]}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#455950] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isBn ? 'নোটিশ খুঁজুন...' : 'Search notices...'}
            aria-label={isBn ? 'নোটিশ খুঁজুন' : 'Search notices'}
            className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
          />
        </div>
      </div>

      {/* List */}
      <div className="bg-white border border-[#DCE5DF] rounded-xl mt-6 divide-y divide-[#DCE5DF]">
        {loading ? (
          <div className="p-8 text-sm text-[#455950]">
            {isBn ? 'নমুনা নোটিশ লোড হচ্ছে...' : 'Loading sample notices...'}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="font-display text-lg font-semibold text-[#11221A]">
              {isBn ? 'কোনো নোটিশ পাওয়া যায়নি' : 'No matching notices found'}
            </p>
            <p className="mt-1 text-sm text-[#455950]">
              {isBn
                ? 'অনুগ্রহ করে অন্য বিভাগ বা ভিন্ন শব্দ দিয়ে পুনরায় অনুসন্ধান করুন।'
                : 'Try selecting another category or clearing your search term.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setSearchTerm('');
              }}
              className="mt-4 px-4 py-2 text-sm font-medium text-[#14532D] border border-[#14532D]/30 rounded-lg hover:bg-[#EFF4F0] cursor-pointer"
            >
              {isBn ? 'ফিল্টার রিসেট করুন' : 'Reset Filters'}
            </button>
          </div>
        ) : (
          filtered.map((item) => (
            <article
              key={item.id}
              className="p-6 hover:bg-[#F6F9F7]/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#455950] tabular-nums">
                  <span className="font-medium text-[#14532D]">
                    {CATEGORY_LABELS[item.category][language]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.date}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.referenceCode}</span>
                  {item.pinned && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#9A6D20]">
                        {isBn ? 'পিন করা নমুনা' : 'Pinned Sample'}
                      </span>
                    </>
                  )}
                </div>
                <h2 className="mt-1.5 font-display text-lg sm:text-xl font-semibold text-[#11221A]">
                  {item.title[language]}
                </h2>
                <p className="mt-1.5 text-sm text-[#455950] leading-relaxed">{item.summary[language]}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotice(item)}
                className="self-start sm:self-center px-4 py-2 text-sm font-medium text-[#14532D] border border-[#DCE5DF] bg-white rounded-lg hover:border-[#14532D] hover:bg-[#EFF4F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isBn ? 'বিস্তারিত পড়ুন' : 'Read Notice'}
              </button>
            </article>
          ))
        )}
      </div>

      {/* Notice Reader Modal */}
      {selectedNotice && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1E13]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="notice-modal-title"
          onClick={() => setSelectedNotice(null)}
        >
          <div
            className="bg-white border border-[#DCE5DF] rounded-xl max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#DCE5DF]">
              <div>
                <p className="text-xs text-[#455950] tabular-nums">
                  {selectedNotice.referenceCode} · {selectedNotice.date} ·{' '}
                  <span className="text-[#14532D] font-medium">
                    {CATEGORY_LABELS[selectedNotice.category][language]}
                  </span>
                </p>
                <h3
                  id="notice-modal-title"
                  className="mt-1.5 font-display text-xl sm:text-2xl font-bold text-[#11221A]"
                >
                  {selectedNotice.title[language]}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
                className="p-2 rounded-lg text-[#455950] hover:bg-[#EFF4F0] hover:text-[#11221A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-5 space-y-4 text-sm sm:text-base leading-relaxed text-[#455950]">
              {selectedNotice.body.map((paragraph, index) => (
                <p key={index}>{paragraph[language]}</p>
              ))}
            </div>

            <div className="mt-6 pt-4 border-t border-[#DCE5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[#455950]">
                {isBn
                  ? 'নমুনা বিজ্ঞপ্তি — এটি কোনো অফিসিয়াল নির্দেশনা নয়।'
                  : 'Sample placeholder entry — not an official directive.'}
              </p>
              <button
                type="button"
                onClick={() => setSelectedNotice(null)}
                className="px-4 py-2 text-sm font-medium bg-[#14532D] text-white rounded-lg hover:bg-[#0E3B20] cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
