import { Clock, Mail, MapPin, Phone } from 'lucide-react';
import { SCHOOL_CONTACT } from '../data/sampleData';
import type { Language, RouteId } from '../types/portal';
import { SchoolCrest } from './SchoolCrest';

interface FooterProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  onNavigate: (route: RouteId) => void;
}

export function Footer({ language, onLanguageChange, onNavigate }: FooterProps) {
  const isBn = language === 'bn';

  return (
    <footer className="no-print bg-[#0E3B20] text-white border-t border-[#14532D]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Academy Identity */}
          <div className="lg:col-span-4">
            <div className="flex items-center gap-3 mb-4">
              <SchoolCrest className="w-11 h-11 shrink-0" inverted />
              <div>
                <p className="font-display text-lg font-bold leading-tight">
                  {SCHOOL_CONTACT.name[language]}
                </p>
                <p className="text-xs text-white/75 mt-0.5">{SCHOOL_CONTACT.shortName}</p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-white/80 max-w-sm">
              {isBn
                ? 'বাংলাদেশের শিক্ষার্থীদের জন্য একটি পরিচ্ছন্ন ও আধুনিক ডিজিটাল স্কুল পোর্টাল কাঠামো। সকল ঠিকানা ও যোগাযোগের তথ্য নমুনা প্লেসহোল্ডার।'
                : 'A modern, responsive school portal design for Mishira Khatun Academy, Bangladesh. Contact details shown here are labeled placeholders.'}
            </p>
            <p className="mt-4 text-xs text-white/70 tabular-nums">
              {SCHOOL_CONTACT.eiinPlaceholder} · {SCHOOL_CONTACT.establishedPlaceholder[language]}
            </p>
          </div>

          {/* Portal Navigation */}
          <div className="lg:col-span-2">
            <h2 className="font-display text-sm font-semibold text-white mb-4">
              {isBn ? 'প্রধান পাতা' : 'Portal Pages'}
            </h2>
            <ul className="space-y-2.5 text-sm text-white/80">
              {(
                [
                  ['home', { en: 'Home', bn: 'হোম' }],
                  ['notices', { en: 'Notice Board', bn: 'নোটিশ বোর্ড' }],
                  ['routines', { en: 'Class Routines', bn: 'ক্লাস রুটিন' }],
                  ['teachers', { en: 'Teachers', bn: 'শিক্ষক পরিচিতি' }],
                ] as Array<[RouteId, { en: string; bn: string }]>
              ).map(([route, label]) => (
                <li key={route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(route)}
                    className="hover:text-white underline-offset-4 hover:underline cursor-pointer"
                  >
                    {label[language]}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Services & Access */}
          <div className="lg:col-span-2">
            <h2 className="font-display text-sm font-semibold text-white mb-4">
              {isBn ? 'সেবাসমূহ' : 'Services'}
            </h2>
            <ul className="space-y-2.5 text-sm text-white/80">
              {(
                [
                  ['results', { en: 'Result Search', bn: 'ফলাফল অনুসন্ধান' }],
                  ['admission', { en: 'Online Admission', bn: 'অনলাইন ভর্তি' }],
                  ['gallery', { en: 'Photo Gallery', bn: 'ফটো গ্যালারি' }],
                  ['login', { en: 'Portal Login', bn: 'পোর্টাল লগইন' }],
                ] as Array<[RouteId, { en: string; bn: string }]>
              ).map(([route, label]) => (
                <li key={route}>
                  <button
                    type="button"
                    onClick={() => onNavigate(route)}
                    className="hover:text-white underline-offset-4 hover:underline cursor-pointer"
                  >
                    {label[language]}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact Placeholders */}
          <div className="lg:col-span-4">
            <h2 className="font-display text-sm font-semibold text-white mb-4">
              {isBn ? 'যোগাযোগের তথ্য (নমুনা)' : 'Contact Information (Placeholder)'}
            </h2>
            <ul className="space-y-3 text-sm text-white/85">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-white/70 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{SCHOOL_CONTACT.addressPlaceholder[language]}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-white/70 shrink-0" aria-hidden="true" />
                <span className="tabular-nums">{SCHOOL_CONTACT.phonePlaceholder}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-white/70 shrink-0" aria-hidden="true" />
                <span>{SCHOOL_CONTACT.emailPlaceholder}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-white/70 shrink-0" aria-hidden="true" />
                <span>{SCHOOL_CONTACT.officeHoursPlaceholder[language]}</span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-white/75">
          <p>
            © {new Date().getFullYear()} {SCHOOL_CONTACT.name[language]}.{' '}
            {isBn
              ? 'সকল প্রদর্শিত তথ্য শুধুমাত্র নমুনা প্লেসহোল্ডার।'
              : 'All records shown are clearly labeled sample placeholders.'}
          </p>

          <div className="inline-flex items-center gap-2">
            <span>{isBn ? 'ভাষা:' : 'Language:'}</span>
            <button
              type="button"
              onClick={() => onLanguageChange('en')}
              className={`cursor-pointer ${
                language === 'en' ? 'text-white font-semibold underline underline-offset-4' : 'hover:text-white'
              }`}
            >
              English
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => onLanguageChange('bn')}
              className={`cursor-pointer ${
                language === 'bn' ? 'text-white font-semibold underline underline-offset-4' : 'hover:text-white'
              }`}
            >
              বাংলা
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
