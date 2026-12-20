import campusHeroImage from '../assets/images/campus_hero_1797701927719.jpg';
import galleryClassroomImage from '../assets/images/gallery_classroom_1797701926148.jpg';
import galleryCorridorImage from '../assets/images/gallery_corridor_1797701928231.jpg';
import galleryLibraryImage from '../assets/images/gallery_library_1797701928239.jpg';
import galleryPlaygroundImage from '../assets/images/gallery_playground_1797701928779.jpg';
import galleryScienceLabImage from '../assets/images/gallery_science_lab_1797701926001.jpg';
import type {
  ClassRoutine,
  GalleryItem,
  NoticeItem,
  SampleResultRecord,
  SchoolContactInfo,
  TeacherProfile,
} from '../types/portal';

/**
 * STRICT PLACEHOLDER NOTICE:
 * All records below are clearly labeled sample placeholders created solely
 * to demonstrate layout, navigation, and bilingual typography for the
 * MKA Official Portal frontend preview. No real school identifiers,
 * teacher identities, or student records are represented here.
 */

export const CAMPUS_HERO_IMAGE = campusHeroImage;

export const SCHOOL_CONTACT: SchoolContactInfo = {
  name: {
    en: 'Mishira Khatun Academy',
    bn: 'মিছিরা খাতুন একাডেমী',
  },
  shortName: 'MKA Official Portal',
  eiinPlaceholder: 'EIIN: [Sample Placeholder]',
  addressPlaceholder: {
    en: '[Sample Village/Road, Upazila, District, Bangladesh]',
    bn: '[নমুনা গ্রাম/সড়ক, উপজেলা, জেলা, বাংলাদেশ]',
  },
  phonePlaceholder: '+880 1XXX-XXXXXX (Sample)',
  emailPlaceholder: 'info@mka-placeholder.edu.bd',
  officeHoursPlaceholder: {
    en: 'Sun – Thu · 09:00 – 16:00 (Sample)',
    bn: 'রবি – বৃহঃ · সকাল ০৯:০০ – বিকাল ০৪:০০ (নমুনা)',
  },
  establishedPlaceholder: {
    en: 'Established: [Year Placeholder]',
    bn: 'স্থাপিত: [নমুনা সাল]',
  },
};

export const SAMPLE_NOTICES: NoticeItem[] = [
  {
    id: 'notice-01',
    referenceCode: 'MKA/SAMPLE/2026-01',
    category: 'academic',
    date: '2026-12-15',
    pinned: true,
    title: {
      en: '[Sample] Academic Calendar Overview for the Upcoming Session',
      bn: '[নমুনা] আসন্ন শিক্ষাবর্ষের একাডেমিক ক্যালেন্ডার সংক্রান্ত বিজ্ঞপ্তি',
    },
    summary: {
      en: 'Placeholder announcement illustrating how important pinned school circulars and academic session dates will appear once connected to the database.',
      bn: 'ডেটাবেস যুক্ত হলে বিদ্যালয়ের গুরুত্বপূর্ণ ও পিন করা একাডেমিক বিজ্ঞপ্তি কীভাবে প্রদর্শিত হবে তার নমুনা বিবরণ।',
    },
    body: [
      {
        en: 'This is a clearly labeled sample notice demonstrating the reading layout for official Mishira Khatun Academy circulars. No real dates, fees, or directives are published in this frontend preview.',
        bn: 'এটি মিছিরা খাতুন একাডেমীর ওয়েবসাইটের নোটিশ পড়ার কাঠামো প্রদর্শনের জন্য তৈরি একটি নমুনা বিজ্ঞপ্তি। এখানে কোনো প্রকৃত তারিখ, ফি বা প্রাতিষ্ঠানিক নির্দেশনা অন্তর্ভুক্ত নয়।',
      },
      {
        en: 'Once Firebase Firestore is connected, authorized administrators will be able to publish, pin, archive, and attach official PDF circulars to each notice entry.',
        bn: 'ভবিষ্যতে Firebase Firestore যুক্ত করা হলে অনুমোদিত অ্যাডমিনরা এখান থেকে বিজ্ঞপ্তি প্রকাশ, পিন, সংরক্ষণ ও আনুষ্ঠানিক পিডিএফ সংযুক্ত করতে পারবেন।',
      },
    ],
    isSamplePlaceholder: true,
  },
  {
    id: 'notice-02',
    referenceCode: 'MKA/SAMPLE/2026-02',
    category: 'exam',
    date: '2026-12-12',
    pinned: true,
    title: {
      en: '[Sample] Examination Schedule & Seating Plan Preview',
      bn: '[নমুনা] পরীক্ষার সময়সূচি ও আসনবিন্যাস সংক্রান্ত নমুনা নোটিশ',
    },
    summary: {
      en: 'Sample exam board notice demonstrating how routine updates, room guidelines, and candidate instructions are structured.',
      bn: 'পরীক্ষার সময়সূচি, কক্ষ নির্দেশিকা ও শিক্ষার্থীদের প্রয়োজনীয় তথ্য কীভাবে উপস্থাপন করা হবে তার নমুনা।',
    },
    body: [
      {
        en: 'Placeholder notice for Half-Yearly, Annual, or Test Examination announcements. Actual examination dates and seat plans will be published officially by the academy administration.',
        bn: 'অর্ধবার্ষিক, বার্ষিক বা নির্বাচনি পরীক্ষার বিজ্ঞপ্তির জন্য নমুনা কাঠামো। প্রকৃত পরীক্ষার সময়সূচি ও আসনবিন্যাস বিদ্যালয় কর্তৃপক্ষ যথাসময়ে প্রকাশ করবে।',
      },
    ],
    isSamplePlaceholder: true,
  },
  {
    id: 'notice-03',
    referenceCode: 'MKA/SAMPLE/2026-03',
    category: 'events',
    date: '2026-12-08',
    title: {
      en: '[Sample] Annual Cultural & Science Fair Announcement',
      bn: '[নমুনা] বার্ষিক সাংস্কৃতিক অনুষ্ঠান ও বিজ্ঞান মেলার নমুনা বিজ্ঞপ্তি',
    },
    summary: {
      en: 'Example event notice highlighting co-curricular activities, student club participation, and campus assembly schedules.',
      bn: 'সহপাঠ্যক্রমিক কার্যক্রম, বিজ্ঞান ক্লাব ও সাংস্কৃতিক অনুষ্ঠানের বিজ্ঞপ্তির নমুনা।',
    },
    body: [
      {
        en: 'This placeholder entry shows how campus events, debate tournaments, and parent-teacher gatherings will be announced in the news feed.',
        bn: 'ক্যাম্পাসের অনুষ্ঠান, বিতর্ক প্রতিযোগিতা এবং অভিভাবক সমাবেশের সংবাদ এই বিভাগে প্রদর্শিত হবে।',
      },
    ],
    isSamplePlaceholder: true,
  },
  {
    id: 'notice-04',
    referenceCode: 'MKA/SAMPLE/2026-04',
    category: 'academic',
    date: '2026-12-04',
    title: {
      en: '[Sample] Online Admission Window Notice (Preview Only)',
      bn: '[নমুনা] অনলাইন ভর্তি আবেদন সংক্রান্ত নমুনা বিজ্ঞপ্তি',
    },
    summary: {
      en: 'Illustrative notice informing prospective guardians about the admission inquiry workflow and preview form.',
      bn: 'নতুন ভর্তি আবেদন প্রক্রিয়া এবং প্রিভিউ ফর্ম সম্পর্কে অভিভাবকদের জন্য নমুনা তথ্য।',
    },
    body: [
      {
        en: 'Guardians may explore the Online Admission page to inspect the planned input fields and validation flow. No personal or student data is submitted or stored in this preview.',
        bn: 'অভিভাবকবৃন্দ অনলাইন ভর্তি পাতাটি দেখে প্রস্তাবিত ফর্মের কাঠামো যাচাই করতে পারবেন। এই প্রিভিউতে কোনো ব্যক্তিগত বা শিক্ষার্থীর তথ্য সংরক্ষণ করা হয় না।',
      },
    ],
    isSamplePlaceholder: true,
  },
  {
    id: 'notice-05',
    referenceCode: 'MKA/SAMPLE/2026-05',
    category: 'holiday',
    date: '2026-11-28',
    title: {
      en: '[Sample] Scheduled Academic Holiday Notice',
      bn: '[নমুনা] নির্ধারিত সরকারি ছুটি সংক্রান্ত নমুনা বিজ্ঞপ্তি',
    },
    summary: {
      en: 'Placeholder holiday announcement showing how campus closure notices and reopening dates are displayed cleanly.',
      bn: 'বিদ্যালয় ছুটি ও পুনরায় খোলার তারিখ প্রদর্শনের নমুনা বিজ্ঞপ্তি।',
    },
    body: [
      {
        en: 'Sample placeholder entry. Official academic holiday schedules follow the annual government calendar issued by the Ministry of Education, Bangladesh.',
        bn: 'এটি একটি নমুনা বিজ্ঞপ্তি। প্রকৃত ছুটির তালিকা বাংলাদেশ শিক্ষা মন্ত্রণালয়ের বার্ষিক ছুটির ক্যালেন্ডার অনুযায়ী প্রকাশিত হবে।',
      },
    ],
    isSamplePlaceholder: true,
  },
  {
    id: 'notice-06',
    referenceCode: 'MKA/SAMPLE/2026-06',
    category: 'events',
    date: '2026-11-20',
    title: {
      en: '[Sample] Library Reading Week & Book Fair Update',
      bn: '[নমুনা] গ্রন্থাগার পাঠ-সপ্তাহ ও বই প্রদর্শনী (নমুনা)',
    },
    summary: {
      en: 'Sample announcement inviting classes to participate in reading sessions and literary reviews.',
      bn: 'পাঠাভ্যাস বৃদ্ধি ও সাহিত্য আলোচনার নমুনা অনুষ্ঠান বিজ্ঞপ্তি।',
    },
    body: [
      {
        en: 'Placeholder entry demonstrating archived news items and filterable category listings.',
        bn: 'সংরক্ষিত সংবাদ ও বিভাগভিত্তিক তালিকা প্রদর্শনের জন্য নমুনা তথ্য।',
      },
    ],
    isSamplePlaceholder: true,
  },
];

const buildSampleDaySchedule = (
  grade: string,
  section: string,
  shiftSeed: number,
) => {
  const subjects: Array<{ en: string; bn: string }> = [
    { en: 'Bangla', bn: 'বাংলা' },
    { en: 'English', bn: 'ইংরেজি' },
    { en: 'Elementary Mathematics', bn: 'প্রাথমিক গণিত' },
    { en: 'Elementary Science', bn: 'প্রাথমিক বিজ্ঞান' },
    { en: 'Bangladesh & Global Studies', bn: 'বাংলাদেশ ও বিশ্বপরিচয়' },
    { en: 'Religion & Moral Ed.', bn: 'ধর্ম ও নৈতিক শিক্ষা' },
    { en: 'Drawing & Craft', bn: 'চারু ও কারুকলা' },
  ];

  const pick = (offset: number) => subjects[(offset + shiftSeed) % subjects.length];
  const room = `Room [Sample ${grade}${section}]`;

  return [
    {
      periodNumber: 1,
      timeRange: '09:30 – 10:15',
      subject: pick(0),
      roomLabel: room,
      teacherLabel: `Sample Teacher ${String(((shiftSeed + 0) % 6) + 1).padStart(2, '0')}`,
    },
    {
      periodNumber: 2,
      timeRange: '10:15 – 11:00',
      subject: pick(1),
      roomLabel: room,
      teacherLabel: `Sample Teacher ${String(((shiftSeed + 1) % 6) + 1).padStart(2, '0')}`,
    },
    {
      periodNumber: 3,
      timeRange: '11:00 – 11:45',
      subject: pick(2),
      roomLabel: room,
      teacherLabel: `Sample Teacher ${String(((shiftSeed + 2) % 6) + 1).padStart(2, '0')}`,
    },
    {
      periodNumber: 0,
      timeRange: '11:45 – 12:15',
      subject: { en: 'Tiffin Break', bn: 'টিফিন বিরতি' },
      roomLabel: '—',
      teacherLabel: '—',
      isBreak: true,
    },
    {
      periodNumber: 4,
      timeRange: '12:15 – 13:00',
      subject: pick(3),
      roomLabel: room,
      teacherLabel: `Sample Teacher ${String(((shiftSeed + 3) % 6) + 1).padStart(2, '0')}`,
    },
    {
      periodNumber: 5,
      timeRange: '13:00 – 13:45',
      subject: pick(4),
      roomLabel: room,
      teacherLabel: `Sample Teacher ${String(((shiftSeed + 4) % 6) + 1).padStart(2, '0')}`,
    },
    {
      periodNumber: 6,
      timeRange: '13:45 – 14:30',
      subject: pick(5),
      roomLabel: room,
      teacherLabel: `Sample Teacher ${String(((shiftSeed + 5) % 6) + 1).padStart(2, '0')}`,
    },
  ];
};

export const SAMPLE_ROUTINES: ClassRoutine[] = (['1', '2', '3', '4', '5'] as const).flatMap(
  (grade, gIdx) =>
    (['A', 'B'] as const).map((section, sIdx) => ({
      id: `routine-${grade}-${section}`,
      grade,
      section,
      academicYear: '2026 (Sample)',
      classTeacherPlaceholder: {
        en: `Sample Class Teacher (${grade}-${section})`,
        bn: `নমুনা শ্রেণি শিক্ষক (${grade}-${section})`,
      },
      roomPlaceholder: `Room [Placeholder ${grade}0${sIdx + 1}]`,
      days: {
        Sunday: buildSampleDaySchedule(grade, section, gIdx + sIdx),
        Monday: buildSampleDaySchedule(grade, section, gIdx + sIdx + 1),
        Tuesday: buildSampleDaySchedule(grade, section, gIdx + sIdx + 2),
        Wednesday: buildSampleDaySchedule(grade, section, gIdx + sIdx + 3),
        Thursday: buildSampleDaySchedule(grade, section, gIdx + sIdx + 4),
      },
      isSamplePlaceholder: true as const,
    })),
);

export const SAMPLE_TEACHERS: TeacherProfile[] = [
  {
    id: 'teacher-01',
    code: 'MKA-F01',
    initials: 'প্র',
    displayName: { en: 'Sample Teacher Profile 01', bn: 'নমুনা শিক্ষক প্রোফাইল ০১' },
    roleTitle: { en: 'Headteacher (Placeholder)', bn: 'প্রধান শিক্ষক (নমুনা পদবি)' },
    assignedClasses: ['4', '5'],
    teachingSubjects: ['বাংলাদেশ ও বিশ্বপরিচয়', 'বাংলা'],
    qualificationPlaceholder: {
      en: '[Academic Degree Placeholder]',
      bn: '[শিক্ষাগত যোগ্যতা নমুনা]',
    },
    subjects: [
      { en: 'Bangladesh & Global Studies', bn: 'বাংলাদেশ ও বিশ্বপরিচয়' },
      { en: 'Bangla', bn: 'বাংলা' },
    ],
    officeHoursPlaceholder: {
      en: 'Sun–Thu · 10:00–13:00 (Sample)',
      bn: 'রবি–বৃহঃ · ১০:০০–১৩:০০ (নমুনা)',
    },
    emailPlaceholder: '',
    isSamplePlaceholder: true,
  },
  {
    id: 'teacher-02',
    code: 'MKA-F02',
    initials: 'শ২',
    displayName: { en: 'Sample Teacher Profile 02', bn: 'নমুনা শিক্ষক প্রোফাইল ০২' },
    roleTitle: { en: 'Assistant Headteacher (Placeholder)', bn: 'সহকারী প্রধান শিক্ষক (নমুনা পদবি)' },
    assignedClasses: ['3', '4', '5'],
    teachingSubjects: ['প্রাথমিক বিজ্ঞান', 'গণিত'],
    qualificationPlaceholder: {
      en: '[Academic Degree Placeholder]',
      bn: '[শিক্ষাগত যোগ্যতা নমুনা]',
    },
    subjects: [
      { en: 'Primary Science', bn: 'প্রাথমিক বিজ্ঞান' },
      { en: 'Mathematics', bn: 'গণিত' },
    ],
    officeHoursPlaceholder: {
      en: 'Sun–Thu · 11:00–14:00 (Sample)',
      bn: 'রবি–বৃহঃ · ১১:০০–১৪:০০ (নমুনা)',
    },
    emailPlaceholder: '',
    isSamplePlaceholder: true,
  },
  {
    id: 'teacher-03',
    code: 'MKA-F03',
    initials: 'শ৩',
    displayName: { en: 'Sample Teacher Profile 03', bn: 'নমুনা শিক্ষক প্রোফাইল ০৩' },
    roleTitle: { en: 'Senior Teacher (Placeholder)', bn: 'সিনিয়র শিক্ষক (নমুনা পদবি)' },
    assignedClasses: ['1', '2', '3'],
    teachingSubjects: ['বাংলা'],
    qualificationPlaceholder: {
      en: '[Academic Degree Placeholder]',
      bn: '[শিক্ষাগত যোগ্যতা নমুনা]',
    },
    subjects: [{ en: 'Bangla', bn: 'বাংলা' }],
    officeHoursPlaceholder: {
      en: 'Sun–Wed · 10:30–12:30 (Sample)',
      bn: 'রবি–বুধ · ১০:৩০–১২:৩০ (নমুনা)',
    },
    emailPlaceholder: '',
    isSamplePlaceholder: true,
  },
  {
    id: 'teacher-04',
    code: 'MKA-F04',
    initials: 'শ৪',
    displayName: { en: 'Sample Teacher Profile 04', bn: 'নমুনা শিক্ষক প্রোফাইল ০৪' },
    roleTitle: { en: 'Assistant Teacher (Placeholder)', bn: 'সহকারী শিক্ষক (নমুনা পদবি)' },
    assignedClasses: ['1', '2', '3', '4', '5'],
    teachingSubjects: ['ইংরেজি'],
    qualificationPlaceholder: {
      en: '[Academic Degree Placeholder]',
      bn: '[শিক্ষাগত যোগ্যতা নমুনা]',
    },
    subjects: [{ en: 'English', bn: 'ইংরেজি' }],
    officeHoursPlaceholder: {
      en: 'Mon–Thu · 11:30–13:30 (Sample)',
      bn: 'সোম–বৃহঃ · ১১:৩০–১৩:৩০ (নমুনা)',
    },
    emailPlaceholder: '',
    isSamplePlaceholder: true,
  },
  {
    id: 'teacher-05',
    code: 'MKA-F05',
    initials: 'শ৫',
    displayName: { en: 'Sample Teacher Profile 05', bn: 'নমুনা শিক্ষক প্রোফাইল ০৫' },
    roleTitle: { en: 'Assistant Teacher (Placeholder)', bn: 'সহকারী শিক্ষক (নমুনা পদবি)' },
    assignedClasses: ['1', '2', '3'],
    teachingSubjects: ['গণিত'],
    qualificationPlaceholder: {
      en: '[Academic Degree Placeholder]',
      bn: '[শিক্ষাগত যোগ্যতা নমুনা]',
    },
    subjects: [{ en: 'Mathematics', bn: 'গণিত' }],
    officeHoursPlaceholder: {
      en: 'Sun–Thu · 12:00–14:00 (Sample)',
      bn: 'রবি–বৃহঃ · ১২:০০–১৪:০০ (নমুনা)',
    },
    emailPlaceholder: '',
    isSamplePlaceholder: true,
  },
  {
    id: 'teacher-06',
    code: 'MKA-F06',
    initials: 'শ৬',
    displayName: { en: 'Sample Teacher Profile 06', bn: 'নমুনা শিক্ষক প্রোফাইল ০৬' },
    roleTitle: { en: 'Assistant Teacher (Placeholder)', bn: 'সহকারী শিক্ষক (নমুনা পদবি)' },
    assignedClasses: ['3', '4', '5'],
    teachingSubjects: ['প্রাথমিক বিজ্ঞান', 'ধর্ম ও নৈতিক শিক্ষা'],
    qualificationPlaceholder: {
      en: '[Academic Degree Placeholder]',
      bn: '[শিক্ষাগত যোগ্যতা নমুনা]',
    },
    subjects: [
      { en: 'Primary Science', bn: 'প্রাথমিক বিজ্ঞান' },
      { en: 'Religion & Moral Education', bn: 'ধর্ম ও নৈতিক শিক্ষা' },
    ],
    officeHoursPlaceholder: {
      en: 'Sun–Thu · 09:30–11:30 (Sample)',
      bn: 'রবি–বৃহঃ · ০৯:৩০–১১:৩০ (নমুনা)',
    },
    emailPlaceholder: '',
    isSamplePlaceholder: true,
  },
];

export const SAMPLE_RESULTS: SampleResultRecord[] = [
  {
    sampleRoll: 'SAMPLE-101',
    registrationPlaceholder: 'REG-PLACEHOLDER-001',
    examType: 'Annual',
    academicYear: '2026',
    grade: '5',
    section: 'A',
    studentLabel: {
      en: '[Sample Student Name Placeholder]',
      bn: '[নমুনা শিক্ষার্থীর নাম]',
    },
    groupLabel: { en: 'Primary · Section A', bn: 'প্রাথমিক · শাখা ক' },
    gpaPlaceholder: 'X.XX (Sample)',
    statusLabel: {
      en: 'Preview Format Only — Not an Official Result',
      bn: 'শুধুমাত্র নমুনা ফরম্যাট — প্রকৃত ফলাফল নয়',
    },
    subjects: [
      {
        code: '101',
        subject: { en: 'Bangla (Sample)', bn: 'বাংলা (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
      {
        code: '102',
        subject: { en: 'English (Sample)', bn: 'ইংরেজি (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
      {
        code: '103',
        subject: { en: 'Mathematics (Sample)', bn: 'গণিত (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
      {
        code: '104',
        subject: { en: 'Bangladesh & Global Studies (Sample)', bn: 'বাংলাদেশ ও বিশ্বপরিচয় (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
      {
        code: '105',
        subject: { en: 'Primary Science (Sample)', bn: 'প্রাথমিক বিজ্ঞান (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
      {
        code: '106',
        subject: { en: 'Religion & Moral Education (Sample)', bn: 'ধর্ম ও নৈতিক শিক্ষা (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
    ],
    isSamplePlaceholder: true,
  },
  {
    sampleRoll: 'SAMPLE-102',
    registrationPlaceholder: 'REG-PLACEHOLDER-002',
    examType: 'Half-Yearly',
    academicYear: '2026',
    grade: '3',
    section: 'A',
    studentLabel: {
      en: '[Sample Student Name Placeholder]',
      bn: '[নমুনা শিক্ষার্থীর নাম]',
    },
    groupLabel: { en: 'Primary · Section A', bn: 'প্রাথমিক · শাখা ক' },
    gpaPlaceholder: 'X.XX (Sample)',
    statusLabel: {
      en: 'Preview Format Only — Not an Official Result',
      bn: 'শুধুমাত্র নমুনা ফরম্যাট — প্রকৃত ফলাফল নয়',
    },
    subjects: [
      {
        code: '101',
        subject: { en: 'Bangla (Sample)', bn: 'বাংলা (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
      {
        code: '102',
        subject: { en: 'English (Sample)', bn: 'ইংরেজি (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
      {
        code: '103',
        subject: { en: 'Mathematics (Sample)', bn: 'গণিত (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
      {
        code: '105',
        subject: { en: 'Primary Science (Sample)', bn: 'প্রাথমিক বিজ্ঞান (নমুনা)' },
        sampleMarks: '--',
        sampleGrade: '--',
        samplePoint: '-.--',
      },
    ],
    isSamplePlaceholder: true,
  },
];

export const SAMPLE_GALLERY: GalleryItem[] = [
  {
    id: 'gal-01',
    figureNumber: 'Fig. 01',
    category: 'campus',
    imageSrc: CAMPUS_HERO_IMAGE,
    title: {
      en: 'Main Academic Building (Illustrative)',
      bn: 'প্রধান একাডেমিক ভবন (প্রতীকী ছবি)',
    },
    caption: {
      en: 'Representative architectural visual for the front courtyard and shaded verandas.',
      bn: 'সবুজ প্রাঙ্গণ ও বারান্দাসহ একাডেমিক ভবনের প্রতীকী চিত্র।',
    },
    alt: {
      en: 'Illustrative white and green academic building surrounded by lush green courtyard lawn and trees',
      bn: 'সবুজ মাঠ ও গাছপালায় ঘেরা সাদা ও সবুজ রঙের প্রতীকী বিদ্যালয় ভবন',
    },
    isIllustrativePlaceholder: true,
  },
  {
    id: 'gal-02',
    figureNumber: 'Fig. 02',
    category: 'academics',
    imageSrc: galleryLibraryImage,
    title: {
      en: 'Reading Room & Library (Illustrative)',
      bn: 'পাঠকক্ষ ও গ্রন্থাগার (প্রতীকী ছবি)',
    },
    caption: {
      en: 'Daylit study space designed for quiet reading, literature circles, and exam preparation.',
      bn: 'প্রাকৃতিক আলোয় সমৃদ্ধ নীরব পাঠকক্ষ ও বইয়ের সংগ্রহের প্রতীকী ছবি।',
    },
    alt: {
      en: 'Illustrative bright school library with wooden bookshelves and study tables overlooking trees',
      bn: 'কাঠের বইয়ের তাক ও পড়ার টেবিলসহ আলোকিত গ্রন্থাগার',
    },
    isIllustrativePlaceholder: true,
  },
  {
    id: 'gal-03',
    figureNumber: 'Fig. 03',
    category: 'academics',
    imageSrc: galleryScienceLabImage,
    title: {
      en: 'Science Laboratory (Illustrative)',
      bn: 'বিজ্ঞান গবেষণাগার (প্রতীকী ছবি)',
    },
    caption: {
      en: 'Representative science room setting for elementary science and environmental studies.',
      bn: 'প্রাথমিক বিজ্ঞান ও পরিবেশ পরিচিতি পাঠদানের প্রতীকী চিত্র।',
    },
    alt: {
      en: 'Illustrative clean primary school science room with microscopes and glassware on dark benches',
      bn: 'মাইক্রোস্কোপ ও কাচের যন্ত্রপাতিসহ পরিপাটি বিজ্ঞান গবেষণাগার',
    },
    isIllustrativePlaceholder: true,
  },
  {
    id: 'gal-04',
    figureNumber: 'Fig. 04',
    category: 'grounds',
    imageSrc: galleryPlaygroundImage,
    title: {
      en: 'Campus Field & Grounds (Illustrative)',
      bn: 'খেলার মাঠ ও প্রাঙ্গণ (প্রতীকী ছবি)',
    },
    caption: {
      en: 'Open green playing field framed by brick walkways and shade trees for morning assembly and sports.',
      bn: 'প্রাত্যহিক সমাবেশ ও ক্রীড়া কার্যক্রমের জন্য সবুজ মাঠের প্রতীকী ছবি।',
    },
    alt: {
      en: 'Illustrative lush green school playground with brick pathway at golden afternoon hour',
      bn: 'পড়ন্ত বিকেলে ইটের পথ ও গাছপালায় ঘেরা সবুজ খেলার মাঠ',
    },
    isIllustrativePlaceholder: true,
  },
  {
    id: 'gal-05',
    figureNumber: 'Fig. 05',
    category: 'academics',
    imageSrc: galleryClassroomImage,
    title: {
      en: 'Sunlit Classroom Interior (Illustrative)',
      bn: 'আলোকিত শ্রেণিকক্ষ (প্রতীকী ছবি)',
    },
    caption: {
      en: 'Ventilated wooden-bench classroom layout representing everyday academic instruction.',
      bn: 'পর্যাপ্ত আলো-বাতাসযুক্ত ও পরিপাটি শ্রেণিকক্ষের প্রতীকী চিত্র।',
    },
    alt: {
      en: 'Illustrative sunlit Bangladeshi classroom with wooden desks, louvered windows, and green chalkboard',
      bn: 'কাঠের বেঞ্চ, খড়খড়ি জানালা ও সবুজ ব্ল্যাকবোর্ডসহ আলোকিত শ্রেণিকক্ষ',
    },
    isIllustrativePlaceholder: true,
  },
  {
    id: 'gal-06',
    figureNumber: 'Fig. 06',
    category: 'campus',
    imageSrc: galleryCorridorImage,
    title: {
      en: 'Veranda Colonnade (Illustrative)',
      bn: 'ক্যাম্পাস বারান্দা ও করিডোর (প্রতীকী ছবি)',
    },
    caption: {
      en: 'Shaded colonnaded walkway connecting academic wings beside the courtyard garden.',
      bn: 'বাগানঘেরা ছায়াময় করিডোর ও একাডেমিক ভবনের সংযোগ পথের প্রতীকী ছবি।',
    },
    alt: {
      en: 'Illustrative white colonnaded school corridor with green railings overlooking a sunny garden',
      bn: 'সবুজ রেলিং ও বাগানঘেরা সাদা স্তম্ভযুক্ত বিদ্যালয়ের বারান্দা',
    },
    isIllustrativePlaceholder: true,
  },
];
