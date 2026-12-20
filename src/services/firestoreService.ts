import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getBlob, getDownloadURL, ref as storageRef, uploadBytes } from 'firebase/storage';
import { auth, db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import type { StaffAccountRecord, StaffRole } from '../context/AuthContext';
import {
  PRIMARY_SUBJECT_DEFAULTS,
  type ActivityAction,
  type ActivityLog,
  type AdmissionFormData,
  type AdmissionFormField,
  type GradeLevel,
  type ResultSearchQuery,
  type SchoolSubject,
  type SectionId,
  type SiteContent,
  type StaffAccessRequest,
  type StaffInvitation,
} from '../types/portal';

// -----------------------------------------------------------------------------
// Validation helpers matching firebase-blueprint.json & firestore.rules verbatim
// -----------------------------------------------------------------------------
const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const YEAR_PATTERN = /^\d{4}$/;

const clamp = (value: string | undefined | null, max: number) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_UPLOAD_MIME = [...ALLOWED_IMAGE_MIME, 'application/pdf'];

export function formatStorageError(error: unknown, isBn = true): string {
  const raw = error instanceof Error ? error.message : String(error);
  const code = (error as { code?: string } | null)?.code ?? '';
  const serverResponse =
    (error as { customData?: { serverResponse?: string } } | null)?.customData?.serverResponse ?? '';
  const combined = `${code} ${raw} ${serverResponse}`.toLowerCase();

  if (
    code === 'storage/bucket-not-found' ||
    code === 'storage/project-not-found' ||
    combined.includes('404') ||
    combined.includes('not found') ||
    combined.includes('does not exist')
  ) {
    return isBn
      ? 'Firebase Storage বাকেট এখনো সক্রিয় (Enable) করা হয়নি (404)। Firebase Console → Storage → Get Started চালু করে storage.rules প্রকাশ করুন।'
      : 'Firebase Storage bucket is not initialized yet (404). Enable Storage in Firebase Console → Storage → Get Started and publish storage.rules.';
  }
  if (code === 'storage/unauthorized' || combined.includes('permission') || combined.includes('403')) {
    return isBn
      ? 'Firebase Storage-এ ফাইল আপলোড বা পড়ার অনুমতি পাওয়া যায়নি (storage/unauthorized)। Firebase Console-এ storage.rules প্রকাশ ও আপনার অনুমতি যাচাই করুন।'
      : 'Storage permission denied (storage/unauthorized). Publish storage.rules in Firebase Console and verify permissions.';
  }
  if (code === 'storage/canceled') {
    return isBn ? 'ফাইল আপলোড বাতিল হয়েছে।' : 'File upload was canceled.';
  }
  if (code === 'storage/retry-limit-exceeded') {
    return isBn
      ? 'নেটওয়ার্ক বা Storage সংযোগ সমস্যার কারণে আপলোড সম্পন্ন হয়নি। অনুগ্রহ করে আবার চেষ্টা করুন।'
      : 'Upload timed out due to network or Storage connection issues. Please try again.';
  }
  return isBn
    ? `ফাইল আপলোড করা যায়নি (${code || 'storage-error'})। অনুগ্রহ করে সঠিক JPG/PNG/WEBP/PDF ফাইল ব্যবহার করে পুনরায় চেষ্টা করুন।`
    : `Unable to upload file (${code || 'storage-error'}). Please verify the file format and try again.`;
}

export function formatFriendlyFirestoreError(error: unknown, isBn = true): string {
  const raw = error instanceof Error ? error.message : String(error);
  let innerError = raw;
  let operationType = '';
  let path = '';
  let userId: string | null | undefined;
  let emailVerified: boolean | null | undefined;

  if (raw.startsWith('{') && raw.includes('"operationType"')) {
    try {
      const parsed = JSON.parse(raw) as {
        error?: string;
        operationType?: string;
        path?: string | null;
        authInfo?: { userId?: string | null; emailVerified?: boolean | null };
      };
      innerError = parsed.error || raw;
      operationType = parsed.operationType || '';
      path = parsed.path || '';
      userId = parsed.authInfo?.userId;
      emailVerified = parsed.authInfo?.emailVerified;
    } catch {
      // keep raw
    }
  }

  const lower = innerError.toLowerCase();

  if (lower.includes('quota exceeded') || lower.includes('resource-exhausted')) {
    return isBn
      ? 'দৈনিক Firestore কোটা পূর্ণ হয়েছে। অনুগ্রহ করে পরে আবার চেষ্টা করুন।'
      : 'Daily Firestore quota exceeded. Please try again later.';
  }
  if (lower.includes('not-found') || lower.includes('no document to update')) {
    return isBn
      ? `সংশ্লিষ্ট রেকর্ডটি (${path || 'document'}) ডাটাবেসে পাওয়া যায়নি। পেজ রিলোড করে আবার চেষ্টা করুন।`
      : `Target record (${path || 'document'}) was not found. Reload and try again.`;
  }
  if (lower.includes('invalid-argument') || lower.includes('failed-precondition')) {
    return isBn
      ? `তথ্যের ধরন বা শর্ত সঠিক নয় (${path || 'Firestore'}): অনুগ্রহ করে সব ঘরের মান যাচাই করে আবার চেষ্টা করুন।`
      : `Invalid field data or precondition (${path || 'Firestore'}). Please verify all inputs and try again.`;
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('unavailable')) {
    return isBn
      ? 'সার্ভারের সাথে সংযোগ স্থাপন করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।'
      : 'Unable to reach Firebase right now. Check your internet connection and try again.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    if (path.startsWith('admissions') && operationType === 'create') {
      return isBn
        ? 'ভর্তি আবেদনের তথ্য Firestore নিরাপত্তা নিয়ম (validation/rules) অনুযায়ী গৃহীত হয়নি। অনুগ্রহ করে ১৭ ডিজিটের জন্মনিবন্ধন নম্বর, জন্ম তারিখ ও অভিভাবকের তথ্য যাচাই করুন এবং সর্বশেষ firestore.rules প্রকাশিত আছে কিনা দেখুন।'
        : 'Admission submission did not pass Firestore rules validation. Check required fields (17-digit birth registration, date of birth, guardian phone) and verify firestore.rules is deployed.';
    }
    if (path.startsWith('admissions') && operationType === 'update') {
      return isBn
        ? 'আবেদনের সাথে আপলোডকৃত ফাইলের তথ্য সংযুক্ত করতে অনুমতি পাওয়া যায়নি। আবেদনটি এখনো "pending" অবস্থায় আছে কিনা এবং firestore.rules প্রকাশিত কিনা যাচাই করুন।'
        : 'Unable to attach uploaded files to the pending admission record. Verify the application is still pending and firestore.rules is deployed.';
    }
    if (!userId) {
      return isBn
        ? 'এই কাজের জন্য অনুমোদিত গুগল অ্যাকাউন্ট দিয়ে লগইন করা প্রয়োজন।'
        : 'Authentication is required for this action. Please sign in with an authorized account.';
    }
    if (emailVerified === false) {
      return isBn
        ? 'আপনার ইমেইল যাচাইকৃত নয়। অনুগ্রহ করে যাচাইকৃত গুগল অ্যাকাউন্ট ব্যবহার করুন।'
        : 'Your Google account email must be verified to perform this action.';
    }
    const targetInfo = path ? ` (${operationType || 'write'}: ${path})` : '';
    return isBn
      ? `আপনার বর্তমান অ্যাকাউন্টের জন্য এই কাজের অনুমতি নেই${targetInfo}। অনুগ্রহ করে আপনার ভূমিকা ও firestore.rules যাচাই করুন।`
      : `Permission denied for this operation${targetInfo}. Please verify your staff role and deployed security rules.`;
  }

  return innerError;
}

const summarize = (val: unknown): string => {
  if (val === undefined || val === null) return '';
  if (typeof val === 'string') return val.slice(0, 1400);
  try {
    return JSON.stringify(val).slice(0, 1400);
  } catch {
    return String(val).slice(0, 1400);
  }
};

export function buildStudentDocId(
  academicYear: string,
  grade: GradeLevel,
  section: SectionId,
  rollNumber: string,
): string {
  const safeRoll = rollNumber.trim().toUpperCase().replace(/[^a-zA-Z0-9_-]/g, '');
  return `${academicYear.trim()}_${grade}_${section}_${safeRoll}`.slice(0, 128);
}

export function buildResultDocId(
  examType: ResultSearchQuery['examType'],
  academicYear: string,
  grade: GradeLevel,
  section: SectionId,
  rollNumber: string,
): string {
  const safeExam = examType.replace(/[^a-zA-Z0-9-]/g, '-');
  const safeRoll = rollNumber.trim().toUpperCase().replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safeExam}_${academicYear.trim()}_${grade}_${section}_${safeRoll}`.slice(0, 128);
}

export function buildLegacyResultDocId(
  examType: ResultSearchQuery['examType'],
  academicYear: string,
  grade: GradeLevel,
  rollNumber: string,
): string {
  const safeExam = examType.replace(/[^a-zA-Z0-9-]/g, '-');
  const safeRoll = rollNumber.trim().toUpperCase().replace(/[^a-zA-Z0-9_-]/g, '');
  return `${safeExam}_${academicYear.trim()}_${grade}_${safeRoll}`.slice(0, 128);
}

function makeDocId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  const ts = Date.now().toString(36).toUpperCase();
  return `${prefix}-${ts}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

// -----------------------------------------------------------------------------
// Immutable Audit Activity Logs (/activityLogs/{logId})
// -----------------------------------------------------------------------------
export async function writeActivityLog(input: {
  action: ActivityAction;
  targetCollection: string;
  targetId: string;
  previousValue?: unknown;
  updatedValue?: unknown;
}): Promise<void> {
  const actor = auth.currentUser;
  if (!actor) return;
  const logId = makeDocId('LOG');
  try {
    await setDoc(doc(db, 'activityLogs', logId), {
      actorUid: actor.uid,
      actorName: clamp(actor.displayName || actor.email || 'Staff User', 120),
      action: input.action,
      targetCollection: clamp(input.targetCollection, 64),
      targetId: clamp(input.targetId, 128),
      previousValue: summarize(input.previousValue),
      updatedValue: summarize(input.updatedValue),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Activity log write skipped:', err);
  }
}

export async function listActivityLogs(maxCount = 80): Promise<ActivityLog[]> {
  const path = 'activityLogs';
  try {
    const q = query(collection(db, path), limit(maxCount));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }))
      .sort((a, b) => {
        const ta = (a.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        const tb = (b.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ?? 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// -----------------------------------------------------------------------------
// Firebase Storage Uploads (Public assets, Teacher Photos & Private Admissions)
// -----------------------------------------------------------------------------
const safeFileName = (name: string) =>
  name
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);

export function createTeacherDocId(): string {
  return makeDocId('TCH');
}

export async function uploadPublicAsset(file: File, prefix = 'asset'): Promise<string> {
  if (!ALLOWED_UPLOAD_MIME.includes(file.type)) {
    throw new Error('Only JPG, PNG, WEBP, or PDF files are allowed.');
  }
  if (file.size === 0 || file.size > 5 * 1024 * 1024) {
    throw new Error('File must be between 1 byte and 5 MB.');
  }
  const path = `public/${prefix}_${Date.now()}_${safeFileName(file.name)}`;
  const fileRef = storageRef(storage, path);
  await uploadBytes(fileRef, file, { contentType: file.type });
  return getDownloadURL(fileRef);
}

export async function uploadTeacherProfilePhoto(
  teacherId: string,
  file: File,
): Promise<{ url: string; path: string }> {
  if (!ALLOWED_IMAGE_MIME.includes(file.type)) {
    throw new Error('Only JPG, PNG, or WEBP images are allowed for profile photos.');
  }
  if (file.size === 0 || file.size > 2 * 1024 * 1024) {
    throw new Error('Profile photograph must be 2 MB or smaller.');
  }
  const safeId = teacherId.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId) throw new Error('Invalid teacher profile ID.');
  const path = `teacherPhotos/${safeId}/photo_${Date.now()}_${safeFileName(file.name)}`;
  const fileRef = storageRef(storage, path);
  await uploadBytes(fileRef, file, { contentType: file.type });
  const url = await getDownloadURL(fileRef);
  return { url, path };
}

export async function updateTeacherPhotoUrl(teacherId: string, photoUrl: string): Promise<void> {
  const path = `teachers/${teacherId}`;
  try {
    await updateDoc(doc(db, 'teachers', teacherId), {
      photoUrl: clamp(photoUrl, 500),
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'update',
      targetCollection: 'teachers',
      targetId: teacherId,
      previousValue: 'photo_previous',
      updatedValue: { photoUpdated: true },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function uploadAdmissionFile(
  applicationId: string,
  file: File,
  kind: 'photo' | 'document',
): Promise<{ url: string; path: string }> {
  const allowed = kind === 'photo' ? ALLOWED_IMAGE_MIME : ALLOWED_UPLOAD_MIME;
  if (!allowed.includes(file.type)) {
    throw new Error(
      kind === 'photo'
        ? 'Only JPG, PNG, or WEBP images are allowed for student photograph.'
        : 'Only JPG, PNG, WEBP, or PDF files are allowed for documents.',
    );
  }
  if (file.size === 0 || file.size > 5 * 1024 * 1024) {
    throw new Error('File must be 5 MB or smaller.');
  }
  const path = `admissions/${applicationId}/${kind}_${Date.now()}_${safeFileName(file.name)}`;
  const fileRef = storageRef(storage, path);
  await uploadBytes(fileRef, file, { contentType: file.type });
  const url = await getDownloadURL(fileRef);
  return { url, path };
}

export async function getAdmissionFileBlobUrl(storagePath: string): Promise<string> {
  const fileRef = storageRef(storage, storagePath);
  const blob = await getBlob(fileRef);
  return URL.createObjectURL(blob);
}

// -----------------------------------------------------------------------------
// Public School Information & Settings (/siteContent/publicInfo)
// -----------------------------------------------------------------------------
export const DEFAULT_SITE_CONTENT: SiteContent = {
  schoolNameBn: 'মিছিরা খাতুন একাডেমী',
  schoolNameEn: 'Mishira Khatun Academy',
  heroTitleBn: 'মিছিরা খাতুন একাডেমীর অফিসিয়াল ওয়েব পোর্টালে স্বাগতম',
  heroTitleEn: 'Welcome to the Official Portal of Mishira Khatun Academy',
  heroSubtitleBn:
    'শিক্ষার আলোয় আলোকিত আগামী গড়ার লক্ষ্যে এই ওয়েব পোর্টালে নোটিশ বোর্ড, ক্লাস রুটিন, শিক্ষক পরিচিতি, ফলাফল অনুসন্ধান, অনলাইন ভর্তি এবং ক্যাম্পাস গ্যালারি সাজানো হয়েছে।',
  heroSubtitleEn:
    'A clean, modern academic portal designed for students, guardians, and faculty in Bangladesh. Explore notices, weekly routines, faculty directories, admission forms, and campus photography.',
  logoUrl: '',
  heroImageUrl: '',
  establishedYear: '',
  eiin: '',
  historyBn:
    'মিছিরা খাতুন একাডেমী প্রাথমিক স্তরের (প্রথম থেকে পঞ্চম শ্রেণি) শিক্ষার্থীদের জন্য একটি নিরাপদ, শৃঙ্খলাবদ্ধ ও মানবিক মূল্যবোধসমৃদ্ধ শিক্ষাপ্রতিষ্ঠান হিসেবে পরিচালিত হচ্ছে। (প্রতিষ্ঠানের প্রকৃত ইতিহাস শিক্ষক/অ্যাডমিন প্যানেল থেকে হালনাগাদযোগ্য।)',
  historyEn:
    'Mishira Khatun Academy operates as a primary school (Classes 1 to 5) committed to safe, disciplined, and values-oriented learning. (Official institutional history can be updated anytime from the Teacher/Admin panel.)',
  objectivesBn:
    'প্রাথমিক শিক্ষায় শক্তিশালী ভিত্তি গড়ে তোলা, ভাষা ও গণিতে দক্ষতা বৃদ্ধি, নৈতিক ও সামাজিক মূল্যবোধের চর্চা এবং প্রতিটি শিশুর সৃজনশীল বিকাশ নিশ্চিত করা।',
  objectivesEn:
    'Build strong foundations in literacy and numeracy, foster moral and civic values, and support the holistic creative development of every child in Classes 1 to 5.',
  facilitiesBn:
    'পর্যাপ্ত আলো-বাতাসযুক্ত শ্রেণিকক্ষ, শিশুদের উপযোগী গ্রন্থাগার কর্নার, খেলার মাঠ, নিরাপদ পানীয় জল ও স্যানিটেশন ব্যবস্থা এবং নিয়মিত সহ-শিক্ষা কার্যক্রম।',
  facilitiesEn:
    'Well-ventilated classrooms, primary reading library corner, open playground, safe drinking water and sanitation, and regular co-curricular activities.',
  addressBn: '[বিদ্যালয়ের প্রকৃত গ্রাম/সড়ক, ডাকঘর, উপজেলা, জেলা লিখুন]',
  addressEn: '[Enter official village/road, post office, upazila, district]',
  localAreaBn: '[স্থানীয় এলাকা ও ইউনিয়ন সংক্রান্ত তথ্য এখানে যুক্ত করুন]',
  localAreaEn: '[Add local community and union information here]',
  phone: '+880 1XXX-XXXXXX',
  email: 'info@mka-portal.example',
  officeHoursBn: 'রবি–বৃহঃ · সকাল ৯:০০ – বিকাল ৪:০০',
  officeHoursEn: 'Sun–Thu · 09:00 AM – 04:00 PM',
  admissionFormVersion: 1,
};

export async function getSiteContent(): Promise<SiteContent | null> {
  const path = 'siteContent/publicInfo';
  try {
    const snap = await getDoc(doc(db, 'siteContent', 'publicInfo'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<SiteContent>;
    return { ...DEFAULT_SITE_CONTENT, ...data };
  } catch {
    return null;
  }
}

export async function saveSiteContent(content: SiteContent): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const path = 'siteContent/publicInfo';
  const docRef = doc(db, 'siteContent', 'publicInfo');
  try {
    const prevSnap = await getDoc(docRef);
    const prevData = prevSnap.exists() ? prevSnap.data() : null;
    const payload = {
      schoolNameBn: clamp(content.schoolNameBn || 'মিছিরা খাতুন একাডেমী', 120),
      schoolNameEn: clamp(content.schoolNameEn || 'Mishira Khatun Academy', 120),
      heroTitleBn: clamp(content.heroTitleBn, 240),
      heroTitleEn: clamp(content.heroTitleEn, 240),
      heroSubtitleBn: clamp(content.heroSubtitleBn, 800),
      heroSubtitleEn: clamp(content.heroSubtitleEn, 800),
      logoUrl: clamp(content.logoUrl, 500),
      heroImageUrl: clamp(content.heroImageUrl, 500),
      establishedYear: clamp(content.establishedYear, 40),
      eiin: clamp(content.eiin, 60),
      historyBn: clamp(content.historyBn, 3000),
      historyEn: clamp(content.historyEn, 3000),
      objectivesBn: clamp(content.objectivesBn, 2000),
      objectivesEn: clamp(content.objectivesEn, 2000),
      facilitiesBn: clamp(content.facilitiesBn, 2000),
      facilitiesEn: clamp(content.facilitiesEn, 2000),
      addressBn: clamp(content.addressBn, 300),
      addressEn: clamp(content.addressEn, 300),
      localAreaBn: clamp(content.localAreaBn, 600),
      localAreaEn: clamp(content.localAreaEn, 600),
      phone: clamp(content.phone, 80),
      email: clamp(content.email, 160),
      officeHoursBn: clamp(content.officeHoursBn, 120),
      officeHoursEn: clamp(content.officeHoursEn, 120),
      admissionFormVersion: Number(content.admissionFormVersion) || 1,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    };
    await setDoc(docRef, payload);
    await writeActivityLog({
      action: prevData ? 'update' : 'create',
      targetCollection: 'siteContent',
      targetId: 'publicInfo',
      previousValue: prevData ? { heroTitleBn: prevData.heroTitleBn, addressBn: prevData.addressBn } : 'empty',
      updatedValue: { heroTitleBn: payload.heroTitleBn, addressBn: payload.addressBn, phone: payload.phone },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Staff Accounts (/staffUsers/{uid}) — Super Admin only management
// -----------------------------------------------------------------------------
export async function listStaffUsers(): Promise<StaffAccountRecord[]> {
  const path = 'staffUsers';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StaffAccountRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createOrUpdateStaffUser(input: {
  uid: string;
  email: string;
  displayName: string;
  officialNameBn?: string;
  officialNameEn?: string;
  gmailName?: string;
  designationBn?: string;
  teacherProfileId?: string;
  role: StaffRole;
  active: boolean;
  canManageContent?: boolean;
  canManageResults?: boolean;
  canManageAdmissions?: boolean;
  isNew: boolean;
}): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const cleanUid = input.uid.trim();
  if (!ID_PATTERN.test(cleanUid) || cleanUid.length > 128) {
    throw new Error('Invalid staff account identifier.');
  }
  const path = `staffUsers/${cleanUid}`;
  const docRef = doc(db, 'staffUsers', cleanUid);
  try {
    const prevSnap = await getDoc(docRef);
    const prev = prevSnap.exists() ? prevSnap.data() : null;
    const officialNameBn = clamp(input.officialNameBn || input.displayName, 120);
    const officialNameEn = clamp(input.officialNameEn || '', 120);
    const permFields = {
      canManageContent: input.canManageContent ?? true,
      canManageResults: input.canManageResults ?? (input.role !== 'clerk'),
      canManageAdmissions: input.canManageAdmissions ?? true,
    };
    const extraFields: Record<string, unknown> = {
      officialNameBn,
      officialNameEn,
      gmailName: clamp(input.gmailName ?? (prev?.gmailName as string) ?? '', 120),
      designationBn: clamp(input.designationBn ?? (prev?.designationBn as string) ?? '', 120),
    };
    if (input.teacherProfileId !== undefined) {
      extraFields.teacherProfileId = clamp(input.teacherProfileId, 128);
    }
    if (!prevSnap.exists() && input.isNew) {
      await setDoc(docRef, {
        uid: cleanUid,
        email: clamp(input.email.toLowerCase(), 160),
        displayName: clamp(officialNameBn || input.displayName, 120),
        role: input.role,
        active: Boolean(input.active),
        ...extraFields,
        ...permFields,
        updatedBy: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        email: clamp(input.email.toLowerCase(), 160),
        displayName: clamp(officialNameBn || input.displayName, 120),
        role: input.role,
        active: Boolean(input.active),
        ...extraFields,
        ...permFields,
        updatedBy: actorUid,
        updatedAt: serverTimestamp(),
      });
    }
    await writeActivityLog({
      action: prev ? 'update' : 'create',
      targetCollection: 'staffUsers',
      targetId: cleanUid,
      previousValue: prev ? { role: prev.role, active: prev.active, displayName: prev.displayName } : 'none',
      updatedValue: { role: input.role, active: input.active, displayName: officialNameBn, ...permFields },
    });
  } catch (error) {
    handleFirestoreError(error, input.isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function linkTeacherProfileToStaff(
  uid: string,
  teacherProfileId: string,
): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const path = `staffUsers/${uid}`;
  try {
    await updateDoc(doc(db, 'staffUsers', uid), {
      teacherProfileId: clamp(teacherProfileId, 128),
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'update',
      targetCollection: 'staffUsers',
      targetId: uid,
      previousValue: { teacherProfileId: 'previous' },
      updatedValue: { teacherProfileId },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resetStaffAccess(uid: string, role: StaffRole): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const path = `staffUsers/${uid}`;
  try {
    const defaults = {
      role,
      canManageContent: role !== 'clerk',
      canManageResults: role !== 'clerk',
      canManageAdmissions: true,
    };
    await updateDoc(doc(db, 'staffUsers', uid), {
      ...defaults,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'update',
      targetCollection: 'staffUsers',
      targetId: uid,
      previousValue: 'permissions_reset',
      updatedValue: defaults,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// -----------------------------------------------------------------------------
// Staff Access Requests (/staffAccessRequests/{uid}) — Auto-UID Google requests
// -----------------------------------------------------------------------------
export async function getMyStaffAccessRequest(uid: string): Promise<StaffAccessRequest | null> {
  try {
    const snap = await getDoc(doc(db, 'staffAccessRequests', uid));
    if (!snap.exists()) return null;
    return snap.data() as StaffAccessRequest;
  } catch {
    return null;
  }
}

export async function submitStaffAccessRequest(input: {
  officialNameBn: string;
  officialNameEn: string;
  designationBn: string;
  requestedRole: 'teacher' | 'clerk';
  note: string;
}): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.email || !current.emailVerified) {
    throw new Error('Verified Google Sign-In is required.');
  }
  const path = `staffAccessRequests/${current.uid}`;
  const docRef = doc(db, 'staffAccessRequests', current.uid);
  try {
    const existing = await getDoc(docRef);
    const base = {
      uid: current.uid,
      email: clamp(current.email.toLowerCase(), 160),
      gmailName: clamp(current.displayName || '', 120),
      officialNameBn: clamp(input.officialNameBn, 120),
      officialNameEn: clamp(input.officialNameEn, 120),
      designationBn: clamp(input.designationBn, 120),
      requestedRole: input.requestedRole,
      note: clamp(input.note, 500),
      status: 'pending' as const,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists() && existing.data().status === 'pending') {
      await updateDoc(docRef, {
        officialNameBn: base.officialNameBn,
        officialNameEn: base.officialNameEn,
        designationBn: base.designationBn,
        requestedRole: base.requestedRole,
        note: base.note,
        updatedAt: serverTimestamp(),
      });
    } else if (!existing.exists()) {
      await setDoc(docRef, { ...base, createdAt: serverTimestamp() });
    } else {
      throw new Error('Your previous request has already been reviewed by the Super Admin.');
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('already been reviewed')) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function listStaffAccessRequests(): Promise<StaffAccessRequest[]> {
  const path = 'staffAccessRequests';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StaffAccessRequest);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function approveStaffAccessRequest(
  req: StaffAccessRequest,
  options: {
    officialNameBn: string;
    officialNameEn: string;
    designationBn: string;
    role: StaffRole;
    canManageContent: boolean;
    canManageResults: boolean;
    canManageAdmissions: boolean;
    createTeacherProfile: boolean;
    matchedInvitationId?: string;
  },
): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  try {
    let teacherProfileId = '';
    if (options.createTeacherProfile && options.role === 'teacher') {
      const code = `MKA-${Date.now().toString(36).toUpperCase().slice(-4)}`;
      teacherProfileId = await createTeacherProfileDoc({
        code,
        initials: (options.officialNameBn.trim().slice(0, 2) || 'শি').slice(0, 4),
        displayNameBn: options.officialNameBn,
        displayNameEn: options.officialNameEn || options.officialNameBn,
        roleTitleBn: options.designationBn || 'সহকারী শিক্ষক',
        roleTitleEn: options.designationBn || 'Assistant Teacher',
        photoUrl: '',
        bioBn: '',
        bioEn: '',
        assignedClasses: [],
        teachingSubjects: [],
        qualificationBn: '',
        qualificationEn: '',
        subjectsBn: '',
        subjectsEn: '',
        officeHoursBn: 'রবি–বৃহঃ · ১০:০০–১৪:০০',
        officeHoursEn: 'Sun–Thu · 10:00–14:00',
        published: false,
      });
    }

    await createOrUpdateStaffUser({
      uid: req.uid,
      email: req.email,
      displayName: options.officialNameBn,
      officialNameBn: options.officialNameBn,
      officialNameEn: options.officialNameEn,
      gmailName: req.gmailName,
      designationBn: options.designationBn,
      teacherProfileId,
      role: options.role,
      active: true,
      canManageContent: options.canManageContent,
      canManageResults: options.role !== 'clerk' && options.canManageResults,
      canManageAdmissions: options.canManageAdmissions,
      isNew: true,
    });

    await updateDoc(doc(db, 'staffAccessRequests', req.uid), {
      officialNameBn: clamp(options.officialNameBn, 120),
      officialNameEn: clamp(options.officialNameEn, 120),
      designationBn: clamp(options.designationBn, 120),
      requestedRole: options.role === 'clerk' ? 'clerk' : 'teacher',
      status: 'approved',
      reviewedBy: actorUid,
      updatedAt: serverTimestamp(),
    });

    if (options.matchedInvitationId) {
      await updateDoc(doc(db, 'staffInvitations', options.matchedInvitationId), {
        status: 'linked',
        updatedAt: serverTimestamp(),
      });
    }

    await writeActivityLog({
      action: 'approve',
      targetCollection: 'staffAccessRequests',
      targetId: req.email,
      previousValue: { status: 'pending' },
      updatedValue: { status: 'approved', role: options.role, officialNameBn: options.officialNameBn },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `staffAccessRequests/${req.uid}`);
  }
}

export async function rejectStaffAccessRequest(uid: string, emailLabel: string): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  try {
    await updateDoc(doc(db, 'staffAccessRequests', uid), {
      status: 'rejected',
      reviewedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'reject',
      targetCollection: 'staffAccessRequests',
      targetId: emailLabel,
      previousValue: { status: 'pending' },
      updatedValue: { status: 'rejected' },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `staffAccessRequests/${uid}`);
  }
}

// -----------------------------------------------------------------------------
// Staff Gmail Invitations (/staffInvitations/{inviteId}) — Zero manual UID
// -----------------------------------------------------------------------------
export async function listStaffInvitations(): Promise<StaffInvitation[]> {
  const path = 'staffInvitations';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffInvitation, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createStaffInvitation(input: {
  email: string;
  officialNameBn: string;
  officialNameEn: string;
  designationBn: string;
  role: 'teacher' | 'clerk';
  canManageContent: boolean;
  canManageResults: boolean;
  canManageAdmissions: boolean;
}): Promise<string> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const id = makeDocId('INV');
  const path = `staffInvitations/${id}`;
  try {
    await setDoc(doc(db, 'staffInvitations', id), {
      email: clamp(input.email.toLowerCase(), 160),
      officialNameBn: clamp(input.officialNameBn, 120),
      officialNameEn: clamp(input.officialNameEn, 120),
      designationBn: clamp(input.designationBn, 120),
      role: input.role,
      canManageContent: Boolean(input.canManageContent),
      canManageResults: input.role !== 'clerk' && Boolean(input.canManageResults),
      canManageAdmissions: Boolean(input.canManageAdmissions),
      status: 'invited',
      createdBy: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'create',
      targetCollection: 'staffInvitations',
      targetId: input.email.toLowerCase(),
      previousValue: 'none',
      updatedValue: { officialNameBn: input.officialNameBn, role: input.role, status: 'invited' },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteStaffInvitation(id: string): Promise<void> {
  const path = `staffInvitations/${id}`;
  try {
    await deleteDoc(doc(db, 'staffInvitations', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Primary School Subjects (/schoolSubjects/{subjectId}) — Classes 1–5 ONLY
// -----------------------------------------------------------------------------
export async function listSchoolSubjects(): Promise<SchoolSubject[]> {
  try {
    const q = query(collection(db, 'schoolSubjects'), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return PRIMARY_SUBJECT_DEFAULTS.map((s, idx) => ({
        id: s.code,
        nameBn: s.nameBn,
        nameEn: s.nameEn,
        order: idx + 1,
        enabled: true,
      }));
    }
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<SchoolSubject, 'id'>) }))
      .sort((a, b) => a.order - b.order);
  } catch {
    return PRIMARY_SUBJECT_DEFAULTS.map((s, idx) => ({
      id: s.code,
      nameBn: s.nameBn,
      nameEn: s.nameEn,
      order: idx + 1,
      enabled: true,
    }));
  }
}

export async function saveSchoolSubject(input: {
  id?: string;
  nameBn: string;
  nameEn: string;
  order: number;
  enabled: boolean;
}): Promise<string> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const id = input.id || makeDocId('SBJ');
  const path = `schoolSubjects/${id}`;
  try {
    await setDoc(doc(db, 'schoolSubjects', id), {
      nameBn: clamp(input.nameBn, 120),
      nameEn: clamp(input.nameEn, 120),
      order: Number(input.order) || 1,
      enabled: Boolean(input.enabled),
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: input.id ? 'update' : 'create',
      targetCollection: 'schoolSubjects',
      targetId: id,
      previousValue: input.id ? 'updated' : 'none',
      updatedValue: { nameBn: input.nameBn, nameEn: input.nameEn, enabled: input.enabled },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteSchoolSubject(id: string): Promise<void> {
  const path = `schoolSubjects/${id}`;
  try {
    await deleteDoc(doc(db, 'schoolSubjects', id));
    await writeActivityLog({
      action: 'delete',
      targetCollection: 'schoolSubjects',
      targetId: id,
      previousValue: 'exists',
      updatedValue: 'deleted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function setStaffActiveStatus(uid: string, active: boolean): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const path = `staffUsers/${uid}`;
  try {
    await updateDoc(doc(db, 'staffUsers', uid), {
      active,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: active ? 'reactivate' : 'disable',
      targetCollection: 'staffUsers',
      targetId: uid,
      previousValue: { active: !active },
      updatedValue: { active },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateStaffPermissions(
  uid: string,
  perms: {
    role: StaffRole;
    canManageContent: boolean;
    canManageResults: boolean;
    canManageAdmissions: boolean;
  },
): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const path = `staffUsers/${uid}`;
  const docRef = doc(db, 'staffUsers', uid);
  try {
    const prev = (await getDoc(docRef)).data();
    await updateDoc(docRef, {
      ...perms,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'update',
      targetCollection: 'staffUsers',
      targetId: uid,
      previousValue: prev
        ? {
            role: prev.role,
            canManageContent: prev.canManageContent,
            canManageResults: prev.canManageResults,
            canManageAdmissions: prev.canManageAdmissions,
          }
        : '',
      updatedValue: perms,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStaffUser(uid: string): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const path = `staffUsers/${uid}`;
  const docRef = doc(db, 'staffUsers', uid);
  try {
    const prev = (await getDoc(docRef)).data();
    // Soft-delete preserves historical notices, results, and audit logs referencing this UID
    await updateDoc(docRef, {
      active: false,
      deleted: true,
      deletedBy: actorUid,
      deletedAt: serverTimestamp(),
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'delete',
      targetCollection: 'staffUsers',
      targetId: uid,
      previousValue: prev
        ? { email: prev.email, displayName: prev.displayName, role: prev.role, active: prev.active }
        : 'exists',
      updatedValue: { active: false, deleted: true, deletedBy: actorUid },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function bulkSetStaffActiveStatus(uids: string[], active: boolean): Promise<void> {
  for (const uid of uids) {
    await setStaffActiveStatus(uid, active);
  }
}

export async function bulkRemoveStaffUsers(uids: string[]): Promise<void> {
  for (const uid of uids) {
    await deleteStaffUser(uid);
  }
}

// -----------------------------------------------------------------------------
// Students Roster (/students/{YEAR_GRADE_SECTION_ROLL}) — Duplicate-safe
// -----------------------------------------------------------------------------
export interface FirestoreStudent {
  id: string;
  academicYear: string;
  grade: GradeLevel;
  section: SectionId;
  rollNumber: string;
  studentName: string;
  guardianName: string;
  createdBy: string;
}

export async function listStudents(): Promise<FirestoreStudent[]> {
  const path = 'students';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreStudent, 'id'>) }))
      .sort((a, b) => a.id.localeCompare(b.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function registerStudent(input: {
  academicYear: string;
  grade: GradeLevel;
  section: SectionId;
  rollNumber: string;
  studentName: string;
  guardianName: string;
}): Promise<string> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const safeRoll = input.rollNumber.trim().toUpperCase().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeRoll || !YEAR_PATTERN.test(input.academicYear.trim())) {
    throw new Error('Provide a valid 4-digit year and roll number.');
  }
  const id = buildStudentDocId(input.academicYear, input.grade, input.section, safeRoll);
  const path = `students/${id}`;
  const docRef = doc(db, 'students', id);
  try {
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      throw new Error(
        `Duplicate record prevented: Roll ${safeRoll} already exists for Class ${input.grade} (${input.section}) in ${input.academicYear}.`,
      );
    }
    const payload = {
      academicYear: input.academicYear.trim(),
      grade: input.grade,
      section: input.section,
      rollNumber: clamp(safeRoll, 32),
      studentName: clamp(input.studentName, 120),
      guardianName: clamp(input.guardianName, 120),
      createdBy: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(docRef, payload);
    await writeActivityLog({
      action: 'create',
      targetCollection: 'students',
      targetId: id,
      previousValue: 'none',
      updatedValue: {
        studentName: payload.studentName,
        grade: payload.grade,
        section: payload.section,
        rollNumber: payload.rollNumber,
      },
    });
    return id;
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('Duplicate record prevented')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateStudent(
  id: string,
  updates: { studentName: string; guardianName: string },
): Promise<void> {
  const path = `students/${id}`;
  const docRef = doc(db, 'students', id);
  try {
    const prev = (await getDoc(docRef)).data();
    await updateDoc(docRef, {
      studentName: clamp(updates.studentName, 120),
      guardianName: clamp(updates.guardianName, 120),
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'update',
      targetCollection: 'students',
      targetId: id,
      previousValue: prev ? { studentName: prev.studentName, guardianName: prev.guardianName } : '',
      updatedValue: updates,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudent(id: string): Promise<void> {
  const path = `students/${id}`;
  try {
    await deleteDoc(doc(db, 'students', id));
    await writeActivityLog({
      action: 'delete',
      targetCollection: 'students',
      targetId: id,
      previousValue: 'exists',
      updatedValue: 'deleted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Notices (/notices/{noticeId})
// -----------------------------------------------------------------------------
export interface FirestoreNotice {
  id: string;
  referenceCode: string;
  category: 'academic' | 'exam' | 'events' | 'holiday';
  date: string;
  pinned: boolean;
  published: boolean;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  bodyEn: string;
  bodyBn: string;
  createdBy: string;
}

export async function listPublishedNotices(): Promise<FirestoreNotice[]> {
  const path = 'notices';
  try {
    const q = query(collection(db, path), where('published', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreNotice, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllNoticesForStaff(): Promise<FirestoreNotice[]> {
  const path = 'notices';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreNotice, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createNoticeDoc(
  input: Omit<FirestoreNotice, 'id' | 'createdBy'>,
): Promise<string> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const id = makeDocId('NTC');
  const path = `notices/${id}`;
  const validDate = DATE_PATTERN.test(input.date)
    ? input.date
    : new Date().toISOString().slice(0, 10);
  try {
    await setDoc(doc(db, 'notices', id), {
      referenceCode: clamp(input.referenceCode, 64),
      category: input.category,
      date: validDate,
      pinned: Boolean(input.pinned),
      published: Boolean(input.published),
      titleEn: clamp(input.titleEn, 200),
      titleBn: clamp(input.titleBn, 200),
      summaryEn: clamp(input.summaryEn, 600),
      summaryBn: clamp(input.summaryBn, 600),
      bodyEn: clamp(input.bodyEn, 4000),
      bodyBn: clamp(input.bodyBn, 4000),
      createdBy: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'create',
      targetCollection: 'notices',
      targetId: id,
      previousValue: 'none',
      updatedValue: { titleBn: input.titleBn, published: input.published },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateNoticeDoc(
  id: string,
  input: Omit<FirestoreNotice, 'id' | 'createdBy'>,
): Promise<void> {
  const path = `notices/${id}`;
  const docRef = doc(db, 'notices', id);
  const validDate = DATE_PATTERN.test(input.date)
    ? input.date
    : new Date().toISOString().slice(0, 10);
  try {
    const prev = (await getDoc(docRef)).data();
    await updateDoc(docRef, {
      referenceCode: clamp(input.referenceCode, 64),
      category: input.category,
      date: validDate,
      pinned: Boolean(input.pinned),
      published: Boolean(input.published),
      titleEn: clamp(input.titleEn, 200),
      titleBn: clamp(input.titleBn, 200),
      summaryEn: clamp(input.summaryEn, 600),
      summaryBn: clamp(input.summaryBn, 600),
      bodyEn: clamp(input.bodyEn, 4000),
      bodyBn: clamp(input.bodyBn, 4000),
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'update',
      targetCollection: 'notices',
      targetId: id,
      previousValue: prev ? { titleBn: prev.titleBn, published: prev.published } : '',
      updatedValue: { titleBn: input.titleBn, published: input.published },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleNoticePublished(id: string, published: boolean): Promise<void> {
  const path = `notices/${id}`;
  try {
    await updateDoc(doc(db, 'notices', id), {
      published,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: published ? 'publish' : 'unpublish',
      targetCollection: 'notices',
      targetId: id,
      previousValue: { published: !published },
      updatedValue: { published },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteNoticeDoc(id: string): Promise<void> {
  const path = `notices/${id}`;
  try {
    await deleteDoc(doc(db, 'notices', id));
    await writeActivityLog({
      action: 'delete',
      targetCollection: 'notices',
      targetId: id,
      previousValue: 'exists',
      updatedValue: 'deleted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Teachers Directory (/teachers/{teacherId}) — Public non-PII profiles
// -----------------------------------------------------------------------------
export interface FirestoreTeacher {
  id: string;
  code: string;
  initials: string;
  displayNameEn: string;
  displayNameBn: string;
  roleTitleEn: string;
  roleTitleBn: string;
  photoUrl?: string;
  bioBn?: string;
  bioEn?: string;
  assignedClasses?: GradeLevel[];
  teachingSubjects?: string[];
  qualificationEn: string;
  qualificationBn: string;
  subjectsEn: string;
  subjectsBn: string;
  officeHoursEn: string;
  officeHoursBn: string;
  published: boolean;
  createdBy: string;
}

export async function listPublishedTeachers(): Promise<FirestoreTeacher[]> {
  const path = 'teachers';
  try {
    const q = query(collection(db, path), where('published', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreTeacher, 'id'>) }))
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllTeachersForStaff(): Promise<FirestoreTeacher[]> {
  const path = 'teachers';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreTeacher, 'id'>) }))
      .sort((a, b) => a.code.localeCompare(b.code));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createTeacherProfileDoc(
  input: Omit<FirestoreTeacher, 'id' | 'createdBy'>,
  explicitId?: string,
): Promise<string> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const id = explicitId?.trim() || makeDocId('TCH');
  const path = `teachers/${id}`;
  const teachingSubjects = (input.teachingSubjects ?? []).filter(Boolean).slice(0, 20);
  const assignedClasses = (input.assignedClasses ?? [])
    .filter((c): c is GradeLevel => ['1', '2', '3', '4', '5'].includes(c))
    .slice(0, 5);
  const joinedSubjectsBn = input.subjectsBn || teachingSubjects.join(', ');
  const joinedSubjectsEn = input.subjectsEn || teachingSubjects.join(', ');
  try {
    await setDoc(doc(db, 'teachers', id), {
      code: clamp(input.code || `MKA-${id.slice(-4)}`, 32),
      initials: clamp(input.initials || input.displayNameBn.slice(0, 2) || 'শি', 4),
      displayNameEn: clamp(input.displayNameEn || input.displayNameBn, 120),
      displayNameBn: clamp(input.displayNameBn, 120),
      roleTitleEn: clamp(input.roleTitleEn || input.roleTitleBn || 'Assistant Teacher', 120),
      roleTitleBn: clamp(input.roleTitleBn || 'সহকারী শিক্ষক', 120),
      photoUrl: clamp(input.photoUrl || '', 500),
      bioBn: clamp(input.bioBn || '', 1000),
      bioEn: clamp(input.bioEn || '', 1000),
      assignedClasses,
      teachingSubjects,
      qualificationEn: clamp(input.qualificationEn || '', 160),
      qualificationBn: clamp(input.qualificationBn || '', 160),
      subjectsEn: clamp(joinedSubjectsEn, 240),
      subjectsBn: clamp(joinedSubjectsBn, 240),
      officeHoursEn: clamp(input.officeHoursEn || '', 120),
      officeHoursBn: clamp(input.officeHoursBn || '', 120),
      published: Boolean(input.published),
      createdBy: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'create',
      targetCollection: 'teachers',
      targetId: id,
      previousValue: 'none',
      updatedValue: { displayNameBn: input.displayNameBn, assignedClasses, teachingSubjects },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTeacherProfileDoc(
  id: string,
  input: Omit<FirestoreTeacher, 'id' | 'createdBy'>,
): Promise<void> {
  const path = `teachers/${id}`;
  const teachingSubjects = (input.teachingSubjects ?? []).filter(Boolean).slice(0, 20);
  const assignedClasses = (input.assignedClasses ?? [])
    .filter((c): c is GradeLevel => ['1', '2', '3', '4', '5'].includes(c))
    .slice(0, 5);
  const joinedSubjectsBn = input.subjectsBn || teachingSubjects.join(', ');
  const joinedSubjectsEn = input.subjectsEn || teachingSubjects.join(', ');
  try {
    await updateDoc(doc(db, 'teachers', id), {
      code: clamp(input.code, 32),
      initials: clamp(input.initials || input.displayNameBn.slice(0, 2) || 'শি', 4),
      displayNameEn: clamp(input.displayNameEn || input.displayNameBn, 120),
      displayNameBn: clamp(input.displayNameBn, 120),
      roleTitleEn: clamp(input.roleTitleEn || input.roleTitleBn || 'Assistant Teacher', 120),
      roleTitleBn: clamp(input.roleTitleBn || 'সহকারী শিক্ষক', 120),
      photoUrl: clamp(input.photoUrl || '', 500),
      bioBn: clamp(input.bioBn || '', 1000),
      bioEn: clamp(input.bioEn || '', 1000),
      assignedClasses,
      teachingSubjects,
      qualificationEn: clamp(input.qualificationEn || '', 160),
      qualificationBn: clamp(input.qualificationBn || '', 160),
      subjectsEn: clamp(joinedSubjectsEn, 240),
      subjectsBn: clamp(joinedSubjectsBn, 240),
      officeHoursEn: clamp(input.officeHoursEn || '', 120),
      officeHoursBn: clamp(input.officeHoursBn || '', 120),
      published: Boolean(input.published),
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'update',
      targetCollection: 'teachers',
      targetId: id,
      previousValue: 'profile_updated',
      updatedValue: { displayNameBn: input.displayNameBn, assignedClasses, teachingSubjects, published: input.published },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteTeacherProfileDoc(id: string): Promise<void> {
  const path = `teachers/${id}`;
  try {
    await deleteDoc(doc(db, 'teachers', id));
    await writeActivityLog({
      action: 'delete',
      targetCollection: 'teachers',
      targetId: id,
      previousValue: 'exists',
      updatedValue: 'deleted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Class Routines (/classRoutines/{grade-section})
// -----------------------------------------------------------------------------
export interface FirestoreRoutinePeriod {
  day: 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday';
  periodNumber: number;
  timeRange: string;
  subjectEn: string;
  subjectBn: string;
  teacherLabel: string;
  isBreak: boolean;
}

export interface FirestoreClassRoutine {
  id: string;
  grade: GradeLevel;
  section: SectionId;
  academicYear: string;
  classTeacherEn: string;
  classTeacherBn: string;
  roomLabel: string;
  periods: FirestoreRoutinePeriod[];
  updatedBy: string;
}

export async function getClassRoutineDoc(
  grade: GradeLevel,
  section: SectionId,
): Promise<FirestoreClassRoutine | null> {
  const id = `${grade}-${section}`;
  const path = `classRoutines/${id}`;
  try {
    const snap = await getDoc(doc(db, 'classRoutines', id));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<FirestoreClassRoutine, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveClassRoutineDoc(input: {
  grade: GradeLevel;
  section: SectionId;
  academicYear: string;
  classTeacherEn: string;
  classTeacherBn: string;
  roomLabel: string;
  periods: FirestoreRoutinePeriod[];
}): Promise<void> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const id = `${input.grade}-${input.section}`;
  const path = `classRoutines/${id}`;
  const docRef = doc(db, 'classRoutines', id);
  try {
    const existing = await getDoc(docRef);
    const payload = {
      grade: input.grade,
      section: input.section,
      academicYear: clamp(input.academicYear, 32),
      classTeacherEn: clamp(input.classTeacherEn, 120),
      classTeacherBn: clamp(input.classTeacherBn, 120),
      roomLabel: clamp(input.roomLabel, 80),
      periods: input.periods.slice(0, 45),
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    };
    if (existing.exists()) {
      await updateDoc(docRef, payload);
    } else {
      await setDoc(docRef, { ...payload, createdAt: serverTimestamp() });
    }
    await writeActivityLog({
      action: existing.exists() ? 'update' : 'create',
      targetCollection: 'classRoutines',
      targetId: id,
      previousValue: existing.exists() ? { periodCount: existing.data().periods?.length ?? 0 } : 'none',
      updatedValue: { grade: input.grade, section: input.section, periodCount: payload.periods.length },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Attendance (/attendance/{attendanceId}) — Private staff-only
// -----------------------------------------------------------------------------
export interface FirestoreAttendanceRecord {
  id: string;
  date: string;
  grade: GradeLevel;
  section: SectionId;
  studentRoll: string;
  studentName: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  remarks: string;
  recordedBy: string;
}

export async function listAttendanceRecords(): Promise<FirestoreAttendanceRecord[]> {
  const path = 'attendance';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreAttendanceRecord, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAttendanceRecordDoc(
  input: Omit<FirestoreAttendanceRecord, 'id' | 'recordedBy'>,
): Promise<string> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const safeRoll = input.studentRoll.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeRoll) throw new Error('Student roll must contain letters, numbers, dashes, or underscores.');
  const validDate = DATE_PATTERN.test(input.date)
    ? input.date
    : new Date().toISOString().slice(0, 10);
  const id = makeDocId('ATT');
  const path = `attendance/${id}`;
  try {
    await setDoc(doc(db, 'attendance', id), {
      date: validDate,
      grade: input.grade,
      section: input.section,
      studentRoll: clamp(safeRoll, 32),
      studentName: clamp(input.studentName, 120),
      status: input.status,
      remarks: clamp(input.remarks, 300),
      recordedBy: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'create',
      targetCollection: 'attendance',
      targetId: id,
      previousValue: 'none',
      updatedValue: { date: validDate, grade: input.grade, roll: safeRoll, status: input.status },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// -----------------------------------------------------------------------------
// Student Results (/studentResults/{EXAM_YEAR_GRADE_SECTION_ROLL})
// -----------------------------------------------------------------------------
export interface FirestoreResultSubject {
  code: string;
  subjectEn: string;
  subjectBn: string;
  marks: string;
  grade: string;
  point: string;
}

export interface FirestoreStudentResult {
  id: string;
  rollNumber: string;
  examType: ResultSearchQuery['examType'];
  academicYear: string;
  grade: GradeLevel;
  section: SectionId;
  studentName: string;
  groupLabel: string;
  totalMarks?: string;
  gpa: string;
  status: 'draft' | 'published' | 'withheld';
  subjects: FirestoreResultSubject[];
  enteredBy: string;
}

export async function getPublishedStudentResult(
  queryInput: ResultSearchQuery,
): Promise<FirestoreStudentResult | null> {
  const safeRoll = queryInput.rollNumber.trim().toUpperCase().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeRoll || !YEAR_PATTERN.test(queryInput.academicYear.trim())) return null;

  const primaryId = buildResultDocId(
    queryInput.examType,
    queryInput.academicYear,
    queryInput.grade,
    queryInput.section,
    safeRoll,
  );
  const tryIds = [
    primaryId,
    buildLegacyResultDocId(queryInput.examType, queryInput.academicYear, queryInput.grade, safeRoll),
  ];

  for (const id of tryIds) {
    try {
      const snap = await getDoc(doc(db, 'studentResults', id));
      if (snap.exists()) {
        const data = snap.data() as Omit<FirestoreStudentResult, 'id'>;
        if (data.status === 'published' || auth.currentUser) {
          return { id: snap.id, ...data };
        }
        return null;
      }
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
        continue;
      }
      handleFirestoreError(error, OperationType.GET, `studentResults/${id}`);
    }
  }
  return null;
}

export async function listStudentResultsForStaff(): Promise<FirestoreStudentResult[]> {
  const path = 'studentResults';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FirestoreStudentResult, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveStudentResultDoc(
  input: Omit<FirestoreStudentResult, 'id' | 'enteredBy'>,
  existingId?: string,
): Promise<{ id: string; movedFromId?: string }> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const safeRoll = input.rollNumber.trim().toUpperCase().replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeRoll) throw new Error('Roll number must contain letters, numbers, dashes, or underscores.');
  const safeYear = clamp(input.academicYear, 4);
  if (!YEAR_PATTERN.test(safeYear)) {
    throw new Error('Academic year must be a 4-digit year (e.g., 2026).');
  }
  const canonicalId = buildResultDocId(input.examType, safeYear, input.grade, input.section, safeRoll);
  const targetRef = doc(db, 'studentResults', canonicalId);
  const path = `studentResults/${canonicalId}`;

  const cleanSubjects: FirestoreResultSubject[] = input.subjects
    .filter((s) => (s.subjectEn || '').trim() || (s.subjectBn || '').trim())
    .slice(0, 20)
    .map((s) => ({
      code: clamp(s.code || '', 20),
      subjectEn: clamp(s.subjectEn || s.subjectBn || '', 120),
      subjectBn: clamp(s.subjectBn || s.subjectEn || '', 120),
      marks: clamp(s.marks ?? '', 20),
      grade: clamp(s.grade || '--', 10),
      point: clamp(s.point || '--', 10),
    }));

  const payload = {
    rollNumber: clamp(safeRoll, 32),
    examType: input.examType,
    academicYear: safeYear,
    grade: input.grade,
    section: input.section,
    studentName: clamp(input.studentName, 120),
    groupLabel: clamp(input.groupLabel || 'Primary', 80) || 'Primary',
    totalMarks: clamp(input.totalMarks || '', 20),
    gpa: clamp(input.gpa || '0.00', 20) || '0.00',
    status: input.status,
    subjects: cleanSubjects,
  };

  try {
    const existingTargetSnap = await getDoc(targetRef);

    // Case 1: Editing an existing result AND its composite key changed -> move atomically so zero duplicates exist and public lookup matches immediately!
    if (existingId && existingId !== canonicalId) {
      const oldRef = doc(db, 'studentResults', existingId);
      const oldSnap = await getDoc(oldRef);
      if (existingTargetSnap.exists()) {
        throw new Error(
          'A result record already exists for the selected exam, year, class, section, and roll number.',
        );
      }
      const batch = writeBatch(db);
      batch.set(targetRef, {
        ...payload,
        enteredBy: oldSnap.exists() && oldSnap.data().enteredBy ? oldSnap.data().enteredBy : actorUid,
        createdAt: oldSnap.exists() && oldSnap.data().createdAt ? oldSnap.data().createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (oldSnap.exists()) {
        batch.delete(oldRef);
      }
      await batch.commit();
      await writeActivityLog({
        action: 'update',
        targetCollection: 'studentResults',
        targetId: canonicalId,
        previousValue: { oldId: existingId, gpa: oldSnap.data()?.gpa ?? '' },
        updatedValue: { gpa: payload.gpa, totalMarks: payload.totalMarks, status: payload.status },
      });
      return { id: canonicalId, movedFromId: existingId };
    }

    // Case 2: Updating the existing canonical document in place
    if (existingTargetSnap.exists()) {
      await updateDoc(targetRef, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
      await writeActivityLog({
        action: 'update',
        targetCollection: 'studentResults',
        targetId: canonicalId,
        previousValue: {
          gpa: existingTargetSnap.data().gpa,
          totalMarks: existingTargetSnap.data().totalMarks,
          status: existingTargetSnap.data().status,
        },
        updatedValue: { gpa: payload.gpa, totalMarks: payload.totalMarks, status: payload.status },
      });
    } else {
      await setDoc(targetRef, {
        ...payload,
        enteredBy: actorUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await writeActivityLog({
        action: 'create',
        targetCollection: 'studentResults',
        targetId: canonicalId,
        previousValue: 'none',
        updatedValue: { studentName: payload.studentName, gpa: payload.gpa, status: payload.status },
      });
    }
    return { id: canonicalId };
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateStudentResultStatus(
  id: string,
  status: 'draft' | 'published' | 'withheld',
): Promise<void> {
  const path = `studentResults/${id}`;
  try {
    const prev = (await getDoc(doc(db, 'studentResults', id))).data();
    await updateDoc(doc(db, 'studentResults', id), {
      status,
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: status === 'published' ? 'publish' : 'unpublish',
      targetCollection: 'studentResults',
      targetId: id,
      previousValue: { status: prev?.status ?? '' },
      updatedValue: { status },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentResultDoc(id: string): Promise<void> {
  const path = `studentResults/${id}`;
  try {
    await deleteDoc(doc(db, 'studentResults', id));
    await writeActivityLog({
      action: 'delete',
      targetCollection: 'studentResults',
      targetId: id,
      previousValue: 'exists',
      updatedValue: 'deleted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Dynamic Admission Form Fields (/admissionFormFields/{fieldId})
// -----------------------------------------------------------------------------
export async function listAdmissionFormFields(): Promise<AdmissionFormField[]> {
  const path = 'admissionFormFields';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AdmissionFormField, 'id'>) }))
      .sort((a, b) => a.order - b.order);
  } catch {
    return [];
  }
}

export async function saveAdmissionFormField(
  input: Omit<AdmissionFormField, 'id' | 'updatedBy'> & { id?: string },
): Promise<string> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const safeKey = input.fieldKey.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
  if (!safeKey) throw new Error('Field key must use letters, numbers, dashes, or underscores.');
  const id = input.id || safeKey;
  const path = `admissionFormFields/${id}`;
  const docRef = doc(db, 'admissionFormFields', id);
  try {
    const existing = await getDoc(docRef);
    const payload: Record<string, unknown> = {
      fieldKey: safeKey,
      labelBn: clamp(input.labelBn, 160),
      labelEn: clamp(input.labelEn, 160),
      fieldType: input.fieldType,
      required: Boolean(input.required),
      enabled: Boolean(input.enabled),
      order: Number(input.order) || 1,
      updatedBy: actorUid,
      updatedAt: serverTimestamp(),
    };
    if (input.fieldType === 'select' && input.options) {
      payload.options = input.options.map((o) => o.trim()).filter(Boolean).slice(0, 20);
    }
    await setDoc(docRef, payload);
    await writeActivityLog({
      action: existing.exists() ? 'update' : 'create',
      targetCollection: 'admissionFormFields',
      targetId: id,
      previousValue: existing.exists() ? { labelBn: existing.data().labelBn, enabled: existing.data().enabled } : 'none',
      updatedValue: { labelBn: payload.labelBn, fieldType: payload.fieldType, enabled: payload.enabled },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAdmissionFormField(id: string): Promise<void> {
  const path = `admissionFormFields/${id}`;
  try {
    await deleteDoc(doc(db, 'admissionFormFields', id));
    await writeActivityLog({
      action: 'delete',
      targetCollection: 'admissionFormFields',
      targetId: id,
      previousValue: 'exists',
      updatedValue: 'deleted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Admissions (/admissions/{applicationId}) — Public write-only; Staff read
// -----------------------------------------------------------------------------
export interface FirestoreAdmission {
  id: string;
  referenceCode: string;
  formVersion?: number;
  applicantName: string;
  applicantNameBn?: string;
  applicantNameEn?: string;
  dateOfBirth: string;
  applyingClass: GradeLevel;
  birthRegNo?: string;
  previousSchool: string;
  fatherName?: string;
  fatherNameBn?: string;
  fatherNameEn?: string;
  motherName?: string;
  motherNameBn?: string;
  motherNameEn?: string;
  guardianName: string;
  guardianNameBn?: string;
  guardianNameEn?: string;
  guardianRelation: 'Father' | 'Mother' | 'Legal Guardian';
  contactPhone: string;
  contactEmail: string;
  village?: string;
  ward?: string;
  union?: string;
  postOffice?: string;
  upazila?: string;
  district?: string;
  address: string;
  photoUrl?: string;
  photoPath?: string;
  documentUrl?: string;
  documentPath?: string;
  customFields?: Record<string, string>;
  notes?: string;
  status: 'submitted' | 'pending' | 'under_review' | 'approved' | 'rejected';
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewedByRole?: string;
  reviewedAt?: { toDate?: () => Date } | unknown;
  createdAt?: { toDate?: () => Date; toMillis?: () => number } | unknown;
  updatedAt?: { toDate?: () => Date; toMillis?: () => number } | unknown;
}

export interface AdmissionHistoryEvent {
  id: string;
  action: 'submitted' | 'pending' | 'under_review' | 'approved' | 'rejected' | 'update';
  previousStatus?: string;
  newStatus: string;
  notes?: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  createdAt?: { toDate?: () => Date; toMillis?: () => number } | unknown;
}

function makeReferenceCode(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase()
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase().slice(-8);
  return `MKA-${new Date().getFullYear()}-${randomPart}`;
}

export function createApplicationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `ADM_${crypto.randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`;
  }
  return makeDocId('ADM');
}

export async function submitAdmissionToFirestore(
  form: AdmissionFormData,
  explicitApplicationId?: string,
): Promise<{ referenceCode: string; applicationId: string }> {
  const applicationId = explicitApplicationId || createApplicationId();
  const docRef = doc(db, 'admissions', applicationId);
  const path = `admissions/${applicationId}`;
  const assembledAddress = [
    form.village && `Village: ${form.village}`,
    form.ward && `Ward: ${form.ward}`,
    form.union && `Union: ${form.union}`,
    form.postOffice && `PO: ${form.postOffice}`,
    form.upazila && `Upazila: ${form.upazila}`,
    form.district && `District: ${form.district}`,
  ]
    .filter(Boolean)
    .join(', ');

  const applicantNameBn = clamp(form.applicantNameBn, 120);
  const applicantNameEn = clamp(form.applicantNameEn, 120);
  const fatherNameBn = clamp(form.fatherNameBn, 120);
  const fatherNameEn = clamp(form.fatherNameEn, 120);
  const motherNameBn = clamp(form.motherNameBn, 120);
  const motherNameEn = clamp(form.motherNameEn, 120);
  const guardianNameBn = clamp(form.guardianNameBn, 120);
  const guardianNameEn = clamp(form.guardianNameEn, 120);

  const sanitizedCustomFields: Record<string, string> = {};
  if (form.customFields && typeof form.customFields === 'object') {
    for (const [rawKey, rawValue] of Object.entries(form.customFields).slice(0, 30)) {
      const safeKey = clamp(rawKey, 64);
      if (safeKey) {
        sanitizedCustomFields[safeKey] = clamp(String(rawValue ?? ''), 400);
      }
    }
  }

  const referenceCode = makeReferenceCode();

  try {
    await setDoc(docRef, {
      referenceCode,
      formVersion: Number(form.formVersion) || 1,
      applicantName: clamp(applicantNameBn || applicantNameEn || form.applicantName, 120),
      applicantNameBn,
      applicantNameEn,
      dateOfBirth: form.dateOfBirth,
      applyingClass: form.applyingClass,
      birthRegNo: clamp((form.birthRegNo || '').replace(/\D/g, ''), 17),
      previousSchool: clamp(form.previousSchool || '', 160),
      fatherName: clamp(fatherNameBn || fatherNameEn || form.fatherName, 120),
      fatherNameBn,
      fatherNameEn,
      motherName: clamp(motherNameBn || motherNameEn || form.motherName, 120),
      motherNameBn,
      motherNameEn,
      guardianName: clamp(guardianNameBn || guardianNameEn || form.guardianName, 120),
      guardianNameBn,
      guardianNameEn,
      guardianRelation: form.guardianRelation,
      contactPhone: clamp(form.contactPhonePlaceholder, 32),
      contactEmail: clamp(form.contactEmailPlaceholder || '', 160),
      village: clamp(form.village || '', 120),
      ward: clamp(form.ward || '', 40),
      union: clamp(form.union || '', 120),
      postOffice: clamp(form.postOffice || '', 120),
      upazila: clamp(form.upazila || '', 120),
      district: clamp(form.district || '', 120),
      address: clamp(form.addressPlaceholder || assembledAddress, 400),
      photoUrl: clamp(form.photoUrl || '', 500),
      photoPath: clamp(form.photoPath || '', 300),
      documentUrl: clamp(form.documentUrl || '', 500),
      documentPath: clamp(form.documentPath || '', 300),
      customFields: sanitizedCustomFields,
      notes: clamp(form.notes || '', 600),
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { referenceCode, applicationId };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function attachAdmissionFiles(
  applicationId: string,
  files: {
    photoUrl?: string;
    photoPath?: string;
    documentUrl?: string;
    documentPath?: string;
  },
): Promise<void> {
  const path = `admissions/${applicationId}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (files.photoUrl !== undefined) updatePayload.photoUrl = clamp(files.photoUrl, 500);
  if (files.photoPath !== undefined) updatePayload.photoPath = clamp(files.photoPath, 300);
  if (files.documentUrl !== undefined) updatePayload.documentUrl = clamp(files.documentUrl, 500);
  if (files.documentPath !== undefined) updatePayload.documentPath = clamp(files.documentPath, 300);
  try {
    await updateDoc(doc(db, 'admissions', applicationId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listAdmissionsForStaff(): Promise<FirestoreAdmission[]> {
  const path = 'admissions';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<FirestoreAdmission, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function subscribeAdmissionsForStaff(
  onData: (rows: FirestoreAdmission[]) => void,
  onError: (err: Error) => void,
): () => void {
  const q = query(collection(db, 'admissions'), orderBy('createdAt', 'desc'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<FirestoreAdmission, 'id'>),
        })),
      );
    },
    (error) => {
      onError(error instanceof Error ? error : new Error(String(error)));
    },
  );
}

export async function listAdmissionHistory(applicationId: string): Promise<AdmissionHistoryEvent[]> {
  const path = `admissions/${applicationId}/history`;
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AdmissionHistoryEvent, 'id'>),
    }));
  } catch {
    return [];
  }
}

export async function updateAdmissionStatus(
  id: string,
  status: FirestoreAdmission['status'],
  notes?: string,
  actor?: { uid?: string; name?: string; role?: string },
): Promise<void> {
  const path = `admissions/${id}`;
  const actorUid = actor?.uid || auth.currentUser?.uid || '';
  if (!actorUid) throw new Error('Authentication required.');
  const actorName = clamp(
    actor?.name || auth.currentUser?.displayName || auth.currentUser?.email || 'Authorized Staff',
    120,
  );
  const actorRole = clamp(actor?.role || 'staff', 32);
  const safeNotes = clamp(notes ?? '', 600);

  try {
    const appRef = doc(db, 'admissions', id);
    const prevSnap = await getDoc(appRef);
    const previousStatus = prevSnap.exists() ? String(prevSnap.data().status ?? '') : '';
    const historyRef = doc(db, 'admissions', id, 'history', makeDocId('EVT'));

    const batch = writeBatch(db);
    batch.update(appRef, {
      status,
      notes: safeNotes,
      reviewedByUid: actorUid,
      reviewedByName: actorName,
      reviewedByRole: actorRole,
      reviewedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(historyRef, {
      action:
        status === 'approved' || status === 'rejected' || status === 'under_review' || status === 'pending'
          ? status
          : 'update',
      previousStatus,
      newStatus: status,
      notes: safeNotes,
      actorUid,
      actorName,
      actorRole,
      createdAt: serverTimestamp(),
    });
    await batch.commit();

    await writeActivityLog({
      action: status === 'approved' ? 'approve' : status === 'rejected' ? 'reject' : 'update',
      targetCollection: 'admissions',
      targetId: id,
      previousValue: { status: previousStatus },
      updatedValue: { status, notes: clamp(safeNotes, 200), reviewedBy: actorName },
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAdmissionDoc(id: string): Promise<void> {
  const path = `admissions/${id}`;
  try {
    await deleteDoc(doc(db, 'admissions', id));
    await writeActivityLog({
      action: 'delete',
      targetCollection: 'admissions',
      targetId: id,
      previousValue: 'exists',
      updatedValue: 'deleted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Gallery (/gallery/{itemId})
// -----------------------------------------------------------------------------
export interface FirestoreGalleryItem {
  id: string;
  figureNumber: string;
  category: 'campus' | 'academics' | 'grounds';
  imageUrl: string;
  titleEn: string;
  titleBn: string;
  captionEn: string;
  captionBn: string;
  published: boolean;
}

export async function listPublishedGallery(): Promise<FirestoreGalleryItem[]> {
  const path = 'gallery';
  try {
    const q = query(collection(db, path), where('published', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreGalleryItem, 'id'>) }))
      .sort((a, b) => a.figureNumber.localeCompare(b.figureNumber));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllGalleryForStaff(): Promise<FirestoreGalleryItem[]> {
  const path = 'gallery';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<FirestoreGalleryItem, 'id'>) }))
      .sort((a, b) => a.figureNumber.localeCompare(b.figureNumber));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createGalleryItemDoc(
  input: Omit<FirestoreGalleryItem, 'id'>,
): Promise<string> {
  const actorUid = auth.currentUser?.uid;
  if (!actorUid) throw new Error('Authentication required.');
  const id = makeDocId('GAL');
  const path = `gallery/${id}`;
  try {
    await setDoc(doc(db, 'gallery', id), {
      figureNumber: clamp(input.figureNumber, 20),
      category: input.category,
      imageUrl: clamp(input.imageUrl, 500),
      titleEn: clamp(input.titleEn, 160),
      titleBn: clamp(input.titleBn, 160),
      captionEn: clamp(input.captionEn, 400),
      captionBn: clamp(input.captionBn, 400),
      published: Boolean(input.published),
      createdBy: actorUid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await writeActivityLog({
      action: 'create',
      targetCollection: 'gallery',
      targetId: id,
      previousValue: 'none',
      updatedValue: { titleBn: input.titleBn, category: input.category },
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteGalleryItemDoc(id: string): Promise<void> {
  const path = `gallery/${id}`;
  try {
    await deleteDoc(doc(db, 'gallery', id));
    await writeActivityLog({
      action: 'delete',
      targetCollection: 'gallery',
      targetId: id,
      previousValue: 'exists',
      updatedValue: 'deleted',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
