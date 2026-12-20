/**
 * Core data types for MKA Official Portal (Mishira Khatun Academy, Bangladesh).
 * Structured cleanly so future Firebase Firestore collections and Firebase Auth
 * can replace the frontend placeholder service with minimal refactoring.
 */

export type Language = 'en' | 'bn';

export type RouteId =
  | 'home'
  | 'notices'
  | 'routines'
  | 'teachers'
  | 'results'
  | 'admission'
  | 'gallery'
  | 'login';

export interface LocalizedText {
  en: string;
  bn: string;
}

export type NoticeCategory = 'all' | 'academic' | 'exam' | 'events' | 'holiday';

export interface NoticeItem {
  id: string;
  referenceCode: string;
  category: Exclude<NoticeCategory, 'all'>;
  date: string;
  pinned?: boolean;
  title: LocalizedText;
  summary: LocalizedText;
  body: LocalizedText[];
  isSamplePlaceholder: true;
}

export type GradeLevel = '1' | '2' | '3' | '4' | '5';

export const CLASS_OPTIONS: ReadonlyArray<{
  value: GradeLevel;
  label: LocalizedText;
}> = [
  { value: '1', label: { bn: 'প্রথম শ্রেণি', en: 'Class 1' } },
  { value: '2', label: { bn: 'দ্বিতীয় শ্রেণি', en: 'Class 2' } },
  { value: '3', label: { bn: 'তৃতীয় শ্রেণি', en: 'Class 3' } },
  { value: '4', label: { bn: 'চতুর্থ শ্রেণি', en: 'Class 4' } },
  { value: '5', label: { bn: 'পঞ্চম শ্রেণি', en: 'Class 5' } },
];

export function getClassLabel(grade: GradeLevel, language: Language): string {
  const match = CLASS_OPTIONS.find((item) => item.value === grade);
  return match ? match.label[language] : language === 'bn' ? 'প্রথম শ্রেণি' : 'Class 1';
}

export type SectionId = 'A' | 'B';
export type SchoolDay = 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday';

export interface RoutinePeriod {
  periodNumber: number;
  timeRange: string;
  subject: LocalizedText;
  roomLabel: string;
  teacherLabel: string;
  isBreak?: boolean;
}

export interface ClassRoutine {
  id: string;
  grade: GradeLevel;
  section: SectionId;
  academicYear: string;
  classTeacherPlaceholder: LocalizedText;
  roomPlaceholder: string;
  days: Record<SchoolDay, RoutinePeriod[]>;
  isSamplePlaceholder: true;
}

export const PRIMARY_SUBJECT_DEFAULTS: ReadonlyArray<{
  code: string;
  nameBn: string;
  nameEn: string;
}> = [
  { code: 'bangla', nameBn: 'বাংলা', nameEn: 'Bangla' },
  { code: 'english', nameBn: 'ইংরেজি', nameEn: 'English' },
  { code: 'math', nameBn: 'গণিত', nameEn: 'Mathematics' },
  { code: 'primary-science', nameBn: 'প্রাথমিক বিজ্ঞান', nameEn: 'Primary Science' },
  { code: 'bgs', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়', nameEn: 'Bangladesh & Global Studies' },
  { code: 'religion', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', nameEn: 'Religion & Moral Education' },
];

export interface SchoolSubject {
  id: string;
  nameBn: string;
  nameEn: string;
  order: number;
  enabled: boolean;
  updatedBy?: string;
}

export interface StaffAccessRequest {
  uid: string;
  email: string;
  gmailName: string;
  officialNameBn: string;
  officialNameEn: string;
  designationBn: string;
  requestedRole: 'teacher' | 'clerk';
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffInvitation {
  id: string;
  email: string;
  officialNameBn: string;
  officialNameEn: string;
  designationBn: string;
  role: 'teacher' | 'clerk';
  canManageContent: boolean;
  canManageResults: boolean;
  canManageAdmissions: boolean;
  status: 'invited' | 'linked' | 'revoked';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherProfile {
  id: string;
  code: string;
  initials: string;
  displayName: LocalizedText;
  roleTitle: LocalizedText;
  photoUrl?: string;
  bio?: LocalizedText;
  assignedClasses?: GradeLevel[];
  teachingSubjects?: string[];
  qualificationPlaceholder: LocalizedText;
  subjects: LocalizedText[];
  officeHoursPlaceholder: LocalizedText;
  emailPlaceholder: string;
  isSamplePlaceholder: boolean;
}

export interface ResultSubjectRow {
  code: string;
  subject: LocalizedText;
  sampleMarks: string;
  sampleGrade: string;
  samplePoint: string;
}

export interface SampleResultRecord {
  sampleRoll: string;
  registrationPlaceholder: string;
  examType: 'Half-Yearly' | 'Annual' | 'Pre-Test' | 'Test';
  academicYear: string;
  grade: GradeLevel;
  section?: SectionId;
  studentLabel: LocalizedText;
  groupLabel: LocalizedText;
  totalMarks?: string;
  gpaPlaceholder: string;
  statusLabel: LocalizedText;
  subjects: ResultSubjectRow[];
  isSamplePlaceholder: boolean;
  isPublished?: boolean;
}

export interface ResultSearchQuery {
  examType: 'Half-Yearly' | 'Annual' | 'Pre-Test' | 'Test';
  academicYear: string;
  grade: GradeLevel;
  section: SectionId;
  rollNumber: string;
}

export type DynamicFieldType = 'text' | 'textarea' | 'number' | 'date' | 'tel' | 'email' | 'select';

export interface AdmissionFormField {
  id: string;
  fieldKey: string;
  labelBn: string;
  labelEn: string;
  fieldType: DynamicFieldType;
  options?: string[];
  required: boolean;
  enabled: boolean;
  order: number;
  updatedBy?: string;
}

export interface AdmissionFormData {
  applicantName: string;
  applicantNameBn: string;
  applicantNameEn: string;
  dateOfBirth: string;
  applyingClass: GradeLevel;
  birthRegNo: string;
  previousSchool: string;
  fatherName: string;
  fatherNameBn: string;
  fatherNameEn: string;
  motherName: string;
  motherNameBn: string;
  motherNameEn: string;
  guardianName: string;
  guardianNameBn: string;
  guardianNameEn: string;
  guardianRelation: 'Father' | 'Mother' | 'Legal Guardian';
  contactPhonePlaceholder: string;
  contactEmailPlaceholder: string;
  village: string;
  ward: string;
  union: string;
  postOffice: string;
  upazila: string;
  district: string;
  addressPlaceholder: string;
  photoUrl: string;
  photoPath: string;
  documentUrl: string;
  documentPath: string;
  formVersion: number;
  customFields: Record<string, string>;
  notes: string;
}

export interface AdmissionPreviewReceipt {
  applicationId: string;
  previewReference: string;
  submittedAt: string;
  applyingClass: GradeLevel;
  applicantName: string;
  applicantNameBn: string;
  applicantNameEn: string;
  guardianName: string;
  birthRegNo: string;
  status: 'pending';
  storedInDatabase: boolean;
  hasPhoto: boolean;
  hasDocument: boolean;
}

export interface SiteContent {
  schoolNameBn: string;
  schoolNameEn: string;
  heroTitleBn: string;
  heroTitleEn: string;
  heroSubtitleBn: string;
  heroSubtitleEn: string;
  logoUrl: string;
  heroImageUrl: string;
  establishedYear: string;
  eiin: string;
  historyBn: string;
  historyEn: string;
  objectivesBn: string;
  objectivesEn: string;
  facilitiesBn: string;
  facilitiesEn: string;
  addressBn: string;
  addressEn: string;
  localAreaBn: string;
  localAreaEn: string;
  phone: string;
  email: string;
  officeHoursBn: string;
  officeHoursEn: string;
  admissionFormVersion: number;
}

export type ActivityAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'publish'
  | 'unpublish'
  | 'approve'
  | 'reject'
  | 'disable'
  | 'reactivate';

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorName: string;
  action: ActivityAction;
  targetCollection: string;
  targetId: string;
  previousValue: string;
  updatedValue: string;
  createdAt?: { toDate?: () => Date } | unknown;
}

export type GalleryCategory = 'all' | 'campus' | 'academics' | 'grounds';

export interface GalleryItem {
  id: string;
  figureNumber: string;
  category: Exclude<GalleryCategory, 'all'>;
  imageSrc: string;
  title: LocalizedText;
  caption: LocalizedText;
  alt: LocalizedText;
  isIllustrativePlaceholder: boolean;
}

export interface SchoolContactInfo {
  name: LocalizedText;
  shortName: string;
  eiinPlaceholder: string;
  addressPlaceholder: LocalizedText;
  phonePlaceholder: string;
  emailPlaceholder: string;
  officeHoursPlaceholder: LocalizedText;
  establishedPlaceholder: LocalizedText;
}

export type PortalRole = 'teacher' | 'admin';

export interface AuthAttemptResult {
  authenticated: false;
  code: 'AUTH_NOT_CONNECTED';
  message: LocalizedText;
}

export function calculateSubjectGrade(marksRaw: string): { grade: string; point: string; numeric: number | null } {
  const num = Number(marksRaw);
  if (marksRaw.trim() === '' || Number.isNaN(num) || num < 0 || num > 100) {
    return { grade: '--', point: '--', numeric: null };
  }
  if (num >= 80) return { grade: 'A+', point: '5.00', numeric: num };
  if (num >= 70) return { grade: 'A', point: '4.00', numeric: num };
  if (num >= 60) return { grade: 'A-', point: '3.50', numeric: num };
  if (num >= 50) return { grade: 'B', point: '3.00', numeric: num };
  if (num >= 40) return { grade: 'C', point: '2.00', numeric: num };
  if (num >= 33) return { grade: 'D', point: '1.00', numeric: num };
  return { grade: 'F', point: '0.00', numeric: num };
}

export function calculateResultSummary(subjects: Array<{ marks: string; point: string }>): {
  totalMarks: string;
  gpa: string;
} {
  let total = 0;
  let validMarksCount = 0;
  let pointSum = 0;
  let validPointCount = 0;
  let hasFail = false;

  for (const s of subjects) {
    const m = Number(s.marks);
    if (s.marks.trim() !== '' && !Number.isNaN(m) && m >= 0) {
      total += m;
      validMarksCount += 1;
    }
    const p = Number(s.point);
    if (s.point.trim() !== '' && !Number.isNaN(p) && p >= 0) {
      pointSum += p;
      validPointCount += 1;
      if (p === 0) hasFail = true;
    }
  }

  return {
    totalMarks: validMarksCount > 0 ? String(Math.round(total)) : '',
    gpa: validPointCount > 0 ? (hasFail ? '0.00' : (pointSum / validPointCount).toFixed(2)) : '0.00',
  };
}
