import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { Language, RouteId } from '../types/portal';
import { SchoolCrest } from './SchoolCrest';

interface HeaderProps {
  activeRoute: RouteId;
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigate: (route: RouteId) => void;
}

export function Header({ activeRoute, language, onLanguageChange, onNavigate }: HeaderProps) {
  const isBn = language === 'bn';
  const { accessStatus } = useAuth();
  const isAuthorized = accessStatus === 'authorized';
  const [mobileOpen, setMobileOpen] = useState(false);
  const [academicsOpen, setAcademicsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const isAcademicRoute =
    activeRoute === 'routines' || activeRoute === 'teachers' || activeRoute === 'results';

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setAcademicsOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setAcademicsOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutsideClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const navigateAndClose = (route: RouteId) => {
    onNavigate(route);
    setMobileOpen(false);
    setAcademicsOpen(false);
  };

  const navLinkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 border-b-2 ${
      active
        ? 'text-[#14532D] border-[#14532D]'
        : 'text-[#455950] border-transparent hover:text-[#11221A]'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DCE5DF]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand mark */}
        <button
          type="button"
          onClick={() => navigateAndClose('home')}
          className="inline-flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 cursor-pointer"
        >
          <SchoolCrest className="w-8 h-8 shrink-0" />
          <span className="font-display text-lg font-bold tracking-tight text-[#11221A]">
            MKA Official Portal
          </span>
        </button>

        {/* Zone 2: 5 concise single-line desktop nav items */}
        <nav
          aria-label={isBn ? 'প্রধান নেভিগেশন' : 'Primary navigation'}
          className="hidden lg:flex items-center gap-6"
        >
          <button
            type="button"
            onClick={() => navigateAndClose('home')}
            className={navLinkClass(activeRoute === 'home')}
          >
            {isBn ? 'হোম' : 'Home'}
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose('notices')}
            className={navLinkClass(activeRoute === 'notices')}
          >
            {isBn ? 'নোটিশ' : 'Notices'}
          </button>

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              aria-expanded={academicsOpen}
              aria-haspopup="menu"
              onClick={() => setAcademicsOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1 ${navLinkClass(isAcademicRoute)}`}
            >
              <span>{isBn ? 'একাডেমিক' : 'Academics'}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform ${academicsOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </button>

            {academicsOpen && (
              <div
                role="menu"
                className="absolute left-0 top-full mt-3 w-52 bg-white border border-[#DCE5DF] rounded-xl shadow-lg py-1.5 z-50"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => navigateAndClose('routines')}
                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                    activeRoute === 'routines'
                      ? 'bg-[#EFF4F0] text-[#14532D] font-semibold'
                      : 'text-[#11221A] hover:bg-[#F6F9F7]'
                  }`}
                >
                  {isBn ? 'ক্লাস রুটিন' : 'Class Routines'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => navigateAndClose('teachers')}
                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                    activeRoute === 'teachers'
                      ? 'bg-[#EFF4F0] text-[#14532D] font-semibold'
                      : 'text-[#11221A] hover:bg-[#F6F9F7]'
                  }`}
                >
                  {isBn ? 'শিক্ষক পরিচিতি' : 'Teachers'}
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => navigateAndClose('results')}
                  className={`w-full text-left px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                    activeRoute === 'results'
                      ? 'bg-[#EFF4F0] text-[#14532D] font-semibold'
                      : 'text-[#11221A] hover:bg-[#F6F9F7]'
                  }`}
                >
                  {isBn ? 'ফলাফল অনুসন্ধান' : 'Student Results'}
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigateAndClose('admission')}
            className={navLinkClass(activeRoute === 'admission')}
          >
            {isBn ? 'ভর্তি' : 'Admissions'}
          </button>

          <button
            type="button"
            onClick={() => navigateAndClose('gallery')}
            className={navLinkClass(activeRoute === 'gallery')}
          >
            {isBn ? 'গ্যালারি' : 'Gallery'}
          </button>
        </nav>

        {/* Zone 3: 1 primary CTA on desktop + mobile toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => navigateAndClose('login')}
            className="hidden lg:inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg bg-[#14532D] text-white hover:bg-[#0E3B20] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isAuthorized
              ? isBn
                ? 'ড্যাশবোর্ড'
                : 'Dashboard'
              : isBn
                ? 'পোর্টাল লগইন'
                : 'Portal Login'}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={
              mobileOpen
                ? isBn
                  ? 'মেনু বন্ধ করুন'
                  : 'Close navigation menu'
                : isBn
                  ? 'মেনু খুলুন'
                  : 'Open navigation menu'
            }
            className="lg:hidden p-2 rounded-lg text-[#11221A] hover:bg-[#EFF4F0] cursor-pointer"
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-white border-t border-[#DCE5DF] px-4 py-4">
          <nav className="flex flex-col divide-y divide-[#DCE5DF]" aria-label="Mobile navigation">
            {(
              [
                ['home', { en: 'Home', bn: 'হোম' }],
                ['notices', { en: 'Notices & News', bn: 'নোটিশ ও সংবাদ' }],
                ['routines', { en: 'Class Routines', bn: 'ক্লাস রুটিন' }],
                ['teachers', { en: 'Teachers & Staff', bn: 'শিক্ষকবৃন্দের তথ্য' }],
                ['results', { en: 'Student Result Search', bn: 'ফলাফল অনুসন্ধান' }],
                ['admission', { en: 'Online Admission', bn: 'অনলাইন ভর্তি আবেদন' }],
                ['gallery', { en: 'Photo Gallery', bn: 'ফটো গ্যালারি' }],
                ['login', isAuthorized ? { en: 'Staff Dashboard', bn: 'স্টাফ ড্যাশবোর্ড' } : { en: 'Teacher & Admin Login', bn: 'শিক্ষক ও অ্যাডমিন লগইন' }],
              ] as Array<[RouteId, { en: string; bn: string }]>
            ).map(([route, label]) => (
              <button
                key={route}
                type="button"
                onClick={() => navigateAndClose(route)}
                className={`py-3 text-left text-sm font-medium transition-colors cursor-pointer ${
                  activeRoute === route ? 'text-[#14532D] font-semibold' : 'text-[#11221A]'
                }`}
              >
                {label[language]}
              </button>
            ))}
          </nav>

          <div className="mt-4 pt-3 border-t border-[#DCE5DF] flex items-center justify-between">
            <span className="text-xs text-[#455950]">{isBn ? 'ভাষা:' : 'Language:'}</span>
            <div className="inline-flex rounded-md bg-[#EFF4F0] p-0.5">
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                  language === 'en' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('bn')}
                className={`px-3 py-1.5 text-xs font-medium rounded cursor-pointer ${
                  language === 'bn' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
                }`}
              >
                বাংলা
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
