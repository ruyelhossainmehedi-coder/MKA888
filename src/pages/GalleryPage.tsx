import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { fetchGalleryItems } from '../services/dataService';
import type { GalleryCategory, GalleryItem, Language } from '../types/portal';
import { SafeImage } from '../components/SafeImage';

interface GalleryPageProps {
  language: Language;
}

const CATEGORIES: Array<{ id: GalleryCategory; label: { en: string; bn: string } }> = [
  { id: 'all', label: { en: 'All Photos', bn: 'সকল ছবি' } },
  { id: 'campus', label: { en: 'Campus Buildings', bn: 'ক্যাম্পাস ভবন' } },
  { id: 'academics', label: { en: 'Learning Spaces', bn: 'শিক্ষা কক্ষ' } },
  { id: 'grounds', label: { en: 'Field & Grounds', bn: 'মাঠ ও প্রাঙ্গণ' } },
];

const CATEGORY_LABELS: Record<Exclude<GalleryCategory, 'all'>, { en: string; bn: string }> = {
  campus: { en: 'Campus Buildings', bn: 'ক্যাম্পাস ভবন' },
  academics: { en: 'Learning Spaces', bn: 'শিক্ষা কক্ষ' },
  grounds: { en: 'Field & Grounds', bn: 'মাঠ ও প্রাঙ্গণ' },
};

const formatFigureLabel = (figureNumber: string, isBn: boolean) => {
  if (!isBn) return figureNumber;
  const digits = figureNumber.replace(/\D/g, '').replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
  return `চিত্র ${digits}`;
};

export function GalleryPage({ language }: GalleryPageProps) {
  const isBn = language === 'bn';
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [category, setCategory] = useState<GalleryCategory>('all');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchGalleryItems().then((data) => {
      if (active) setItems(data);
    });
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    return category === 'all' ? items : items.filter((item) => item.category === category);
  }, [items, category]);

  useEffect(() => {
    if (activeIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveIndex(null);
      if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev === null ? null : (prev + 1) % filtered.length));
      }
      if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) =>
          prev === null ? null : (prev - 1 + filtered.length) % filtered.length,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeIndex, filtered.length]);

  const activePhoto = activeIndex !== null ? filtered[activeIndex] : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="max-w-3xl mb-10">
        <p className="text-xs font-medium text-[#14532D] mb-2">
          {isBn ? 'ফটো গ্যালারি · প্রতীকী চিত্র' : 'Photo Gallery · Illustrative Campus Visuals'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#11221A] text-balance">
          {isBn ? 'বিদ্যালয় ফটো গ্যালারি' : 'School Photo Gallery'}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#455950] leading-relaxed">
          {isBn
            ? 'এই ছবিগুলো গ্যালারির কাঠামো প্রদর্শনের জন্য প্রতীকী চিত্র হিসেবে ব্যবহৃত হয়েছে। ভবিষ্যতে বিদ্যালয়ের নিজস্ব আলোকচিত্র এখানে যুক্ত করা যাবে।'
            : 'These curated architectural images serve as illustrative placeholders for the school gallery until official campus photographs are uploaded.'}
        </p>
      </div>

      {/* Category Filter */}
      <div className="pb-6 border-b border-[#DCE5DF]">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#EFF4F0] rounded-lg">
          {CATEGORIES.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setCategory(tab.id);
                setActiveIndex(null);
              }}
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
      </div>

      {/* Gallery Grid */}
      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
        {filtered.map((item, idx) => (
          <figure
            key={item.id}
            onClick={() => setActiveIndex(idx)}
            className="group cursor-pointer flex flex-col"
          >
            <div className="aspect-[4/3] overflow-hidden rounded-xl border border-[#DCE5DF] bg-[#EFF4F0]">
              <SafeImage
                src={item.imageSrc}
                alt={item.alt[language]}
                fallbackLabel={item.title[language]}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            </div>
            <figcaption className="mt-3">
              <p className="text-xs text-[#455950] tabular-nums">
                {formatFigureLabel(item.figureNumber, isBn)} ·{' '}
                <span>{CATEGORY_LABELS[item.category][language]}</span>
              </p>
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#11221A] group-hover:text-[#14532D] mt-0.5 transition-colors">
                {item.title[language]}
              </h2>
              <p className="text-xs sm:text-sm text-[#455950] mt-1 leading-relaxed">
                {item.caption[language]}
              </p>
            </figcaption>
          </figure>
        ))}
      </div>

      {/* Lightbox Modal */}
      {activePhoto && activeIndex !== null && (
        <div
          className="fixed inset-0 z-50 bg-[#0B1E13]/85 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.title[language]}
          onClick={() => setActiveIndex(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-white rounded-xl overflow-hidden border border-[#DCE5DF]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[16/10] bg-[#EFF4F0] relative">
              <SafeImage
                src={activePhoto.imageSrc}
                alt={activePhoto.alt[language]}
                fallbackLabel={activePhoto.title[language]}
                loading="eager"
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setActiveIndex(null)}
                aria-label={isBn ? 'বন্ধ করুন' : 'Close gallery viewer'}
                className="absolute top-3 right-3 p-2 rounded-lg bg-[#0B1E13]/70 text-white hover:bg-[#0B1E13] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>

              {filtered.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((activeIndex - 1 + filtered.length) % filtered.length)
                    }
                    aria-label={isBn ? 'আগের ছবি' : 'Previous photo'}
                    className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-lg bg-[#0B1E13]/70 text-white hover:bg-[#0B1E13] cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveIndex((activeIndex + 1) % filtered.length)}
                    aria-label={isBn ? 'পরবর্তী ছবি' : 'Next photo'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-lg bg-[#0B1E13]/70 text-white hover:bg-[#0B1E13] cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs text-[#455950] tabular-nums">
                  {formatFigureLabel(activePhoto.figureNumber, isBn)} · {activeIndex + 1} /{' '}
                  {filtered.length}
                </p>
                <h3 className="font-display text-lg font-bold text-[#11221A] mt-0.5">
                  {activePhoto.title[language]}
                </h3>
                <p className="text-sm text-[#455950] mt-1">{activePhoto.caption[language]}</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
