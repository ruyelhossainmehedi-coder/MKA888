import { useEffect, useState, type FormEvent } from 'react';
import { Check, Home, Info, PlusCircle, Printer, Upload } from 'lucide-react';
import { createAdmissionPreview, fetchAdmissionFormFields, fetchSiteContent } from '../services/dataService';
import {
  attachAdmissionFiles,
  createApplicationId,
  formatFriendlyFirestoreError,
  formatStorageError,
  uploadAdmissionFile,
} from '../services/firestoreService';
import {
  CLASS_OPTIONS,
  getClassLabel,
  type AdmissionFormData,
  type AdmissionFormField,
  type AdmissionPreviewReceipt,
  type GradeLevel,
  type Language,
} from '../types/portal';

interface AdmissionPageProps {
  language: Language;
  onNavigateHome?: () => void;
}

const DRAFT_KEY = 'mka_draft_admission_form';
const DRAFT_ID_KEY = 'mka_draft_admission_id';
const DRAFT_REF_KEY = 'mka_draft_admission_ref';
const DRAFT_SAVED_FLAG_KEY = 'mka_draft_admission_doc_saved';
const RECEIPT_KEY = 'mka_submitted_admission_receipt';

const BENGALI_DIGITS = '০১২৩৪৫৬৭৮৯';
const normalizeDigits = (value: string) =>
  value.replace(/[০-৯]/g, (d) => String(BENGALI_DIGITS.indexOf(d)));

const INITIAL_FORM: AdmissionFormData = {
  applicantName: '',
  applicantNameBn: '',
  applicantNameEn: '',
  dateOfBirth: '',
  applyingClass: '1',
  birthRegNo: '',
  previousSchool: '',
  fatherName: '',
  fatherNameBn: '',
  fatherNameEn: '',
  motherName: '',
  motherNameBn: '',
  motherNameEn: '',
  guardianName: '',
  guardianNameBn: '',
  guardianNameEn: '',
  guardianRelation: 'Father',
  contactPhonePlaceholder: '',
  contactEmailPlaceholder: '',
  village: '',
  ward: '',
  union: '',
  postOffice: '',
  upazila: '',
  district: '',
  addressPlaceholder: '',
  photoUrl: '',
  photoPath: '',
  documentUrl: '',
  documentPath: '',
  formVersion: 1,
  customFields: {},
  notes: '',
};

const readSavedForm = (): AdmissionFormData => {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (raw) {
      return { ...INITIAL_FORM, ...(JSON.parse(raw) as Partial<AdmissionFormData>) };
    }
  } catch {
    // ignore storage failures
  }
  return INITIAL_FORM;
};

const readSavedReceipt = (): AdmissionPreviewReceipt | null => {
  try {
    const raw = window.localStorage.getItem(RECEIPT_KEY);
    if (raw) return JSON.parse(raw) as AdmissionPreviewReceipt;
  } catch {
    // ignore storage failures
  }
  return null;
};

export function AdmissionPage({ language, onNavigateHome }: AdmissionPageProps) {
  const isBn = language === 'bn';
  const [form, setForm] = useState<AdmissionFormData>(readSavedForm);
  const [dynamicFields, setDynamicFields] = useState<AdmissionFormField[]>([]);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [docFile, setDocFile] = useState<File | null>(null);
  const [pendingAppId, setPendingAppId] = useState<string>(() => {
    try {
      return window.localStorage.getItem(DRAFT_ID_KEY) || '';
    } catch {
      return '';
    }
  });
  const [docAlreadySaved, setDocAlreadySaved] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DRAFT_SAVED_FLAG_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<AdmissionPreviewReceipt | null>(readSavedReceipt);

  useEffect(() => {
    void (async () => {
      const [fields, site] = await Promise.all([fetchAdmissionFormFields(), fetchSiteContent()]);
      setDynamicFields(fields);
      setForm((prev) => ({ ...prev, formVersion: site.admissionFormVersion || 1 }));
    })();
  }, []);

  // Preserve unfinished form data across navigation and browser refreshes
  useEffect(() => {
    if (receipt) return;
    try {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
    } catch {
      // ignore storage failures
    }
  }, [form, receipt]);

  const validate = (): boolean => {
    const next: Record<string, string> = {};
    if (!form.applicantNameBn.trim()) {
      next.applicantNameBn = isBn
        ? 'শিক্ষার্থীর নাম (বাংলা) প্রদান করুন।'
        : "Please enter student's Bengali name.";
    }
    if (!form.applicantNameEn.trim()) {
      next.applicantNameEn = isBn
        ? 'শিক্ষার্থীর নাম (English) প্রদান করুন।'
        : "Please enter student's English name.";
    }
    if (!form.dateOfBirth || !/^\d{4}-\d{2}-\d{2}$/.test(form.dateOfBirth)) {
      next.dateOfBirth = isBn ? 'সঠিক জন্ম তারিখ নির্বাচন করুন।' : 'Please select a valid date of birth.';
    }
    const birthDigits = normalizeDigits(form.birthRegNo).replace(/\D/g, '');
    if (!/^\d{17}$/.test(birthDigits)) {
      next.birthRegNo = isBn
        ? 'অনুগ্রহ করে ঠিক ১৭ ডিজিটের জন্মনিবন্ধন নম্বর (কেবল সংখ্যা) লিখুন।'
        : 'Please enter an exact 17-digit numeric birth registration number.';
    }
    if (!form.guardianNameBn.trim()) {
      next.guardianNameBn = isBn
        ? 'অভিভাবকের নাম (বাংলা) প্রদান করুন।'
        : "Please enter guardian's Bengali name.";
    }
    if (!form.guardianNameEn.trim()) {
      next.guardianNameEn = isBn
        ? 'অভিভাবকের নাম (English) প্রদান করুন।'
        : "Please enter guardian's English name.";
    }
    const phone = form.contactPhonePlaceholder.trim();
    if (!phone) {
      next.contactPhonePlaceholder = isBn
        ? 'অভিভাবকের মোবাইল নম্বর প্রদান করুন।'
        : 'Please enter guardian phone number.';
    } else if (phone.length < 6 || phone.length > 32) {
      next.contactPhonePlaceholder = isBn
        ? 'সঠিক মোবাইল নম্বর (৬–৩২ অক্ষর) প্রদান করুন।'
        : 'Please enter a valid phone number (6–32 characters).';
    }
    const email = form.contactEmailPlaceholder.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      next.contactEmailPlaceholder = isBn
        ? 'সঠিক ইমেইল ঠিকানা প্রদান করুন।'
        : 'Please enter a valid email address.';
    }
    if (photoFile) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(photoFile.type)) {
        next.photoFile = isBn
          ? 'ছবি অবশ্যই JPG, PNG অথবা WEBP হতে হবে।'
          : 'Photo must be JPG, PNG, or WEBP.';
      } else if (photoFile.size > 5 * 1024 * 1024) {
        next.photoFile = isBn
          ? 'ছবির আকার ৫ MB বা তার কম হতে হবে।'
          : 'Photo must be 5 MB or smaller.';
      }
    }
    if (docFile) {
      if (!['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(docFile.type)) {
        next.docFile = isBn
          ? 'ডকুমেন্ট অবশ্যই JPG, PNG, WEBP অথবা PDF হতে হবে।'
          : 'Document must be JPG, PNG, WEBP, or PDF.';
      } else if (docFile.size > 5 * 1024 * 1024) {
        next.docFile = isBn
          ? 'ডকুমেন্টের আকার ৫ MB বা তার কম হতে হবে।'
          : 'Document must be 5 MB or smaller.';
      }
    }
    for (const field of dynamicFields) {
      if (field.required && !String(form.customFields[field.fieldKey] || '').trim()) {
        next[`custom_${field.fieldKey}`] = isBn
          ? `${field.labelBn} প্রদান করুন।`
          : `Please enter ${field.labelEn}.`;
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (receipt || submitting) return;
    setSubmitError(null);
    if (!validate()) return;
    setSubmitting(true);

    try {
      // Reuse the same draft applicationId on retries so duplicates are never created
      const applicationId = pendingAppId || createApplicationId();
      if (!pendingAppId) {
        setPendingAppId(applicationId);
        try {
          window.localStorage.setItem(DRAFT_ID_KEY, applicationId);
        } catch {
          // ignore
        }
      }

      const normalizedForm: AdmissionFormData = {
        ...form,
        applicantName: form.applicantNameBn.trim() || form.applicantNameEn.trim(),
        fatherName: form.fatherNameBn.trim() || form.fatherNameEn.trim(),
        motherName: form.motherNameBn.trim() || form.motherNameEn.trim(),
        guardianName: form.guardianNameBn.trim() || form.guardianNameEn.trim(),
        birthRegNo: normalizeDigits(form.birthRegNo).replace(/\D/g, '').slice(0, 17),
        contactPhonePlaceholder: normalizeDigits(form.contactPhonePlaceholder).trim(),
      };

      // Step 1: Save the application record in Firestore first (no orphaned files on validation/Firestore errors)
      let finalReceipt: AdmissionPreviewReceipt;
      if (!docAlreadySaved) {
        finalReceipt = await createAdmissionPreview(normalizedForm, applicationId);
        setDocAlreadySaved(true);
        try {
          window.localStorage.setItem(DRAFT_SAVED_FLAG_KEY, '1');
          window.localStorage.setItem(DRAFT_REF_KEY, finalReceipt.previewReference);
        } catch {
          // ignore
        }
      } else {
        let savedRef = applicationId;
        try {
          savedRef = window.localStorage.getItem(DRAFT_REF_KEY) || applicationId;
        } catch {
          // ignore
        }
        finalReceipt = {
          applicationId,
          previewReference: savedRef,
          submittedAt: new Date().toLocaleString('en-GB', {
            year: 'numeric',
            month: 'short',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
          }),
          applyingClass: normalizedForm.applyingClass,
          applicantName: normalizedForm.applicantName,
          applicantNameBn: normalizedForm.applicantNameBn.trim(),
          applicantNameEn: normalizedForm.applicantNameEn.trim(),
          guardianName: normalizedForm.guardianName,
          birthRegNo: normalizedForm.birthRegNo,
          status: 'pending',
          storedInDatabase: true,
          hasPhoto: Boolean(normalizedForm.photoPath || normalizedForm.photoUrl),
          hasDocument: Boolean(normalizedForm.documentPath || normalizedForm.documentUrl),
        };
      }

      // Step 2: Upload attached photo/document (ONLY show success screen once ALL selected uploads succeed)
      let photoUrl = normalizedForm.photoUrl;
      let photoPath = normalizedForm.photoPath;
      let documentUrl = normalizedForm.documentUrl;
      let documentPath = normalizedForm.documentPath;
      const newlyAttached: {
        photoUrl?: string;
        photoPath?: string;
        documentUrl?: string;
        documentPath?: string;
      } = {};
      let attachedAnyNewFile = false;

      if (photoFile && !photoPath) {
        try {
          const uploaded = await uploadAdmissionFile(applicationId, photoFile, 'photo');
          photoUrl = uploaded.url;
          photoPath = uploaded.path;
          newlyAttached.photoUrl = photoUrl;
          newlyAttached.photoPath = photoPath;
          attachedAnyNewFile = true;
          setForm((prev) => ({ ...prev, photoUrl, photoPath }));
        } catch (uploadErr) {
          setSubmitError(
            `${formatStorageError(uploadErr, isBn)} ${
              isBn
                ? `(আবেদন তথ্য সংরক্ষিত হয়েছে — ID: ${applicationId}। ফাইলটি ছাড়া জমা দিতে চাইলে "ছবি সরান" চেপে পুনরায় "আবেদন জমা দিন" চাপুন।)`
                : `(Application details saved under ID: ${applicationId}. Remove the file to submit without an attachment, or enable Firebase Storage and retry without creating duplicates.)`
            }`,
          );
          return;
        }
      }

      if (docFile && !documentPath) {
        try {
          const uploaded = await uploadAdmissionFile(applicationId, docFile, 'document');
          documentUrl = uploaded.url;
          documentPath = uploaded.path;
          newlyAttached.documentUrl = documentUrl;
          newlyAttached.documentPath = documentPath;
          attachedAnyNewFile = true;
          setForm((prev) => ({ ...prev, documentUrl, documentPath }));
        } catch (uploadErr) {
          setSubmitError(
            `${formatStorageError(uploadErr, isBn)} ${
              isBn
                ? `(আবেদন তথ্য সংরক্ষিত হয়েছে — ID: ${applicationId}। ফাইলটি ছাড়া জমা দিতে চাইলে "ডকুমেন্ট সরান" চেপে পুনরায় "আবেদন জমা দিন" চাপুন।)`
                : `(Application details saved under ID: ${applicationId}. Remove the file to submit without an attachment, or enable Firebase Storage and retry without creating duplicates.)`
            }`,
          );
          return;
        }
      }

      if (attachedAnyNewFile) {
        await attachAdmissionFiles(applicationId, newlyAttached);
      }

      const completedReceipt: AdmissionPreviewReceipt = {
        ...finalReceipt,
        hasPhoto: Boolean(photoPath || photoUrl),
        hasDocument: Boolean(documentPath || documentUrl),
      };

      setReceipt(completedReceipt);
      try {
        window.localStorage.setItem(RECEIPT_KEY, JSON.stringify(completedReceipt));
        window.localStorage.removeItem(DRAFT_KEY);
        window.localStorage.removeItem(DRAFT_ID_KEY);
        window.localStorage.removeItem(DRAFT_REF_KEY);
        window.localStorage.removeItem(DRAFT_SAVED_FLAG_KEY);
      } catch {
        // ignore storage failures
      }
      setPhotoFile(null);
      setDocFile(null);
      setPendingAppId('');
      setDocAlreadySaved(false);
    } catch (err) {
      setSubmitError(formatFriendlyFirestoreError(err, isBn));
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartNewApplication = () => {
    setReceipt(null);
    setForm({ ...INITIAL_FORM, formVersion: form.formVersion });
    setPhotoFile(null);
    setDocFile(null);
    setPendingAppId('');
    setDocAlreadySaved(false);
    setErrors({});
    setSubmitError(null);
    try {
      window.localStorage.removeItem(RECEIPT_KEY);
      window.localStorage.removeItem(DRAFT_KEY);
      window.localStorage.removeItem(DRAFT_ID_KEY);
      window.localStorage.removeItem(DRAFT_REF_KEY);
      window.localStorage.removeItem(DRAFT_SAVED_FLAG_KEY);
    } catch {
      // ignore
    }
  };

  const updateField = <K extends keyof AdmissionFormData>(key: K, value: AdmissionFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) {
      setErrors((prev) => ({ ...prev, [key]: '' }));
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="max-w-3xl mb-8">
        <p className="text-xs font-medium text-[#14532D] mb-2">
          {isBn ? 'অনলাইন ভর্তি · প্রথম – পঞ্চম শ্রেণি' : 'Online Admission · Classes 1–5'}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#11221A] text-balance">
          {isBn ? 'অনলাইন ভর্তি আবেদন ফরম' : 'Online Admission Form'}
        </h1>
        <p className="mt-3 text-sm sm:text-base text-[#455950] leading-relaxed">
          {isBn
            ? 'শিক্ষার্থীর তথ্য, পিতা-মাতা ও অভিভাবকের বিবরণ, ঠিকানা এবং প্রয়োজনীয় ছবি/কাগজপত্রসহ নিরাপদভাবে ভর্তি আবেদন জমা দিন।'
            : 'Submit student information, parent details, full Bangladesh address, photo, and required documents securely.'}
        </p>
      </div>

      <div className="no-print mb-8 p-4 rounded-xl border border-[#DCE5DF] bg-[#EFF4F0] flex items-start gap-3 text-sm text-[#11221A]">
        <Info className="w-5 h-5 text-[#14532D] shrink-0 mt-0.5" aria-hidden="true" />
        <p className="text-xs sm:text-sm text-[#455950] leading-relaxed">
          {isBn
            ? 'গোপনীয়তা সুরক্ষা: আপনার আবেদন এবং আপলোডকৃত ডকুমেন্ট শুধুমাত্র অনুমোদিত প্রধান শিক্ষক ও সুপার অ্যাডমিন দেখতে পারবেন। সাধারণ ভিজিটররা কোনো আবেদন দেখতে পারবেন না।'
            : 'Privacy Protection: Submitted applications and uploaded documents are restricted strictly to authorized administrators and cannot be viewed publicly.'}
        </p>
      </div>

      {receipt ? (
        <div className="print-container bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-10 space-y-6">
          <div className="flex flex-col items-center text-center pb-6 border-b border-[#DCE5DF] space-y-4">
            <div className="w-20 h-20 rounded-full bg-[#14532D] text-white flex items-center justify-center shadow-sm">
              <Check className="w-11 h-11 stroke-[3]" aria-hidden="true" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#14532D]">
              আপনার তথ্যটি দেওয়া সফল হয়েছে
            </h2>
            <p className="text-sm sm:text-base text-[#455950] max-w-xl leading-relaxed">
              আপনার আবেদনটি সফলভাবে জমা হয়েছে। পরবর্তী কার্যক্রমের জন্য অপেক্ষা করুন।
            </p>
          </div>

          <dl className="divide-y divide-[#DCE5DF] text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#455950]">{isBn ? 'আবেদন আইডি / রেফারেন্স:' : 'Application ID / Reference:'}</dt>
              <dd className="font-mono font-semibold text-[#14532D] tabular-nums text-right">
                {receipt.previewReference}
                {receipt.applicationId && receipt.applicationId !== receipt.previewReference && (
                  <span className="block text-xs text-[#455950]">{receipt.applicationId}</span>
                )}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#455950]">{isBn ? 'আবেদনের অবস্থা:' : 'Application Status:'}</dt>
              <dd className="font-semibold text-[#14532D]">
                {isBn ? 'অপেক্ষমাণ (Pending)' : 'Pending'}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#455950]">{isBn ? 'জমা দেওয়ার সময়:' : 'Submitted At:'}</dt>
              <dd className="text-[#11221A] tabular-nums">{receipt.submittedAt}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#455950]">{isBn ? 'শিক্ষার্থীর নাম (বাংলা):' : "Student's Name (Bengali):"}</dt>
              <dd className="font-medium text-[#11221A]">{receipt.applicantNameBn || receipt.applicantName}</dd>
            </div>
            {receipt.applicantNameEn && (
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#455950]">{isBn ? 'শিক্ষার্থীর নাম (English):' : "Student's Name (English):"}</dt>
                <dd className="font-medium text-[#11221A]">{receipt.applicantNameEn}</dd>
              </div>
            )}
            {receipt.birthRegNo && (
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-[#455950]">{isBn ? 'জন্মনিবন্ধন নম্বর:' : 'Birth Registration No.:'}</dt>
                <dd className="font-mono text-[#11221A] tabular-nums">{receipt.birthRegNo}</dd>
              </div>
            )}
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#455950]">{isBn ? 'অভিভাবকের নাম:' : 'Guardian Name:'}</dt>
              <dd className="font-medium text-[#11221A]">{receipt.guardianName}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-[#455950]">{isBn ? 'আবেদনকৃত শ্রেণি:' : 'Applying Class:'}</dt>
              <dd className="font-medium text-[#11221A]">
                {getClassLabel(receipt.applyingClass, language)}
              </dd>
            </div>
          </dl>

          <div className="no-print flex flex-wrap justify-center sm:justify-start gap-3 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{isBn ? 'রসিদ প্রিন্ট করুন' : 'Print Receipt'}</span>
            </button>
            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#14532D]/30 bg-[#EFF4F0] text-sm font-medium text-[#14532D] hover:bg-[#DCE5DF] cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>{isBn ? 'হোমপেজে ফিরে যান' : 'Return to Homepage'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleStartNewApplication}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#DCE5DF] bg-white text-sm font-medium text-[#11221A] hover:bg-[#F6F9F7] cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>{isBn ? 'নতুন আবেদন করুন' : 'New Application'}</span>
            </button>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-8 space-y-8"
        >
          {/* 01. Student Information */}
          <fieldset className="space-y-5">
            <legend className="font-display text-lg font-bold text-[#11221A] pb-2 border-b border-[#DCE5DF] w-full">
              {isBn ? '০১. শিক্ষার্থীর তথ্য' : '01. Student Information'}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-name-bn" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  শিক্ষার্থীর নাম (বাংলা) *
                </label>
                <input
                  id="adm-name-bn"
                  value={form.applicantNameBn}
                  onChange={(e) => updateField('applicantNameBn', e.target.value)}
                  className={`w-full px-3 py-2.5 text-sm border rounded-lg ${errors.applicantNameBn ? 'border-red-600' : 'border-[#DCE5DF]'}`}
                />
                {errors.applicantNameBn && <p className="mt-1 text-xs text-red-700">{errors.applicantNameBn}</p>}
              </div>

              <div>
                <label htmlFor="adm-name-en" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  Student&apos;s Name (English) *
                </label>
                <input
                  id="adm-name-en"
                  value={form.applicantNameEn}
                  onChange={(e) => updateField('applicantNameEn', e.target.value)}
                  className={`w-full px-3 py-2.5 text-sm border rounded-lg ${errors.applicantNameEn ? 'border-red-600' : 'border-[#DCE5DF]'}`}
                />
                {errors.applicantNameEn && <p className="mt-1 text-xs text-red-700">{errors.applicantNameEn}</p>}
              </div>

              <div>
                <label htmlFor="adm-dob" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'জন্ম তারিখ *' : 'Date of Birth *'}
                </label>
                <input
                  id="adm-dob"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => updateField('dateOfBirth', e.target.value)}
                  className={`w-full px-3 py-2.5 text-sm border rounded-lg tabular-nums ${errors.dateOfBirth ? 'border-red-600' : 'border-[#DCE5DF]'}`}
                />
                {errors.dateOfBirth && <p className="mt-1 text-xs text-red-700">{errors.dateOfBirth}</p>}
              </div>

              <div>
                <label htmlFor="adm-class" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'আবেদনকৃত শ্রেণি *' : 'Applying Class *'}
                </label>
                <select
                  id="adm-class"
                  value={form.applyingClass}
                  onChange={(e) => updateField('applyingClass', e.target.value as GradeLevel)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#DCE5DF] rounded-lg"
                >
                  {CLASS_OPTIONS.map((cls) => (
                    <option key={cls.value} value={cls.value}>{cls.label[language]}</option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="adm-breg" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  শিক্ষার্থীর জন্মনিবন্ধন নম্বর *
                </label>
                <input
                  id="adm-breg"
                  inputMode="numeric"
                  maxLength={17}
                  value={form.birthRegNo}
                  onChange={(e) =>
                    updateField(
                      'birthRegNo',
                      normalizeDigits(e.target.value).replace(/\D/g, '').slice(0, 17),
                    )
                  }
                  placeholder="00000000000000000"
                  className={`w-full px-3 py-2.5 text-sm font-mono tabular-nums border rounded-lg ${errors.birthRegNo ? 'border-red-600' : 'border-[#DCE5DF]'}`}
                />
                <p className="mt-1 text-xs text-[#455950]">১৭ ডিজিটের জন্মনিবন্ধন নম্বর লিখুন।</p>
                {errors.birthRegNo && <p className="mt-1 text-xs text-red-700">{errors.birthRegNo}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="adm-prev" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'পূর্ববর্তী বিদ্যালয় (প্রযোজ্য ক্ষেত্রে)' : 'Previous School (Optional)'}
                </label>
                <input
                  id="adm-prev"
                  value={form.previousSchool}
                  onChange={(e) => updateField('previousSchool', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
            </div>
          </fieldset>

          {/* 02. Parents & Guardian */}
          <fieldset className="space-y-5">
            <legend className="font-display text-lg font-bold text-[#11221A] pb-2 border-b border-[#DCE5DF] w-full">
              {isBn ? '০২. পিতা-মাতা ও অভিভাবকের তথ্য' : '02. Parents & Guardian Information'}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-father-bn" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  পিতার নাম (বাংলা)
                </label>
                <input
                  id="adm-father-bn"
                  value={form.fatherNameBn}
                  onChange={(e) => updateField('fatherNameBn', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="adm-father-en" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  Father&apos;s Name (English)
                </label>
                <input
                  id="adm-father-en"
                  value={form.fatherNameEn}
                  onChange={(e) => updateField('fatherNameEn', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="adm-mother-bn" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  মাতার নাম (বাংলা)
                </label>
                <input
                  id="adm-mother-bn"
                  value={form.motherNameBn}
                  onChange={(e) => updateField('motherNameBn', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="adm-mother-en" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  Mother&apos;s Name (English)
                </label>
                <input
                  id="adm-mother-en"
                  value={form.motherNameEn}
                  onChange={(e) => updateField('motherNameEn', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
              <div>
                <label htmlFor="adm-guardian-bn" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  অভিভাবকের নাম (বাংলা) *
                </label>
                <input
                  id="adm-guardian-bn"
                  value={form.guardianNameBn}
                  onChange={(e) => updateField('guardianNameBn', e.target.value)}
                  className={`w-full px-3 py-2.5 text-sm border rounded-lg ${errors.guardianNameBn ? 'border-red-600' : 'border-[#DCE5DF]'}`}
                />
                {errors.guardianNameBn && <p className="mt-1 text-xs text-red-700">{errors.guardianNameBn}</p>}
              </div>
              <div>
                <label htmlFor="adm-guardian-en" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  Guardian&apos;s Name (English) *
                </label>
                <input
                  id="adm-guardian-en"
                  value={form.guardianNameEn}
                  onChange={(e) => updateField('guardianNameEn', e.target.value)}
                  className={`w-full px-3 py-2.5 text-sm border rounded-lg ${errors.guardianNameEn ? 'border-red-600' : 'border-[#DCE5DF]'}`}
                />
                {errors.guardianNameEn && <p className="mt-1 text-xs text-red-700">{errors.guardianNameEn}</p>}
              </div>
              <div>
                <label htmlFor="adm-relation" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'অভিভাবকের সম্পর্ক' : 'Relationship'}
                </label>
                <select
                  id="adm-relation"
                  value={form.guardianRelation}
                  onChange={(e) =>
                    updateField('guardianRelation', e.target.value as AdmissionFormData['guardianRelation'])
                  }
                  className="w-full px-3 py-2.5 text-sm bg-white border border-[#DCE5DF] rounded-lg"
                >
                  <option value="Father">{isBn ? 'পিতা' : 'Father'}</option>
                  <option value="Mother">{isBn ? 'মাতা' : 'Mother'}</option>
                  <option value="Legal Guardian">{isBn ? 'আইনানুগ অভিভাবক' : 'Legal Guardian'}</option>
                </select>
              </div>
              <div>
                <label htmlFor="adm-phone" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'অভিভাবকের মোবাইল নম্বর *' : 'Guardian Phone *'}
                </label>
                <input
                  id="adm-phone"
                  type="tel"
                  value={form.contactPhonePlaceholder}
                  onChange={(e) =>
                    updateField('contactPhonePlaceholder', normalizeDigits(e.target.value))
                  }
                  placeholder="01XXXXXXXXX"
                  className={`w-full px-3 py-2.5 text-sm border rounded-lg tabular-nums ${errors.contactPhonePlaceholder ? 'border-red-600' : 'border-[#DCE5DF]'}`}
                />
                {errors.contactPhonePlaceholder && (
                  <p className="mt-1 text-xs text-red-700">{errors.contactPhonePlaceholder}</p>
                )}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="adm-email" className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'ইমেইল (ঐচ্ছিক)' : 'Email (Optional)'}
                </label>
                <input
                  id="adm-email"
                  type="email"
                  value={form.contactEmailPlaceholder}
                  onChange={(e) => updateField('contactEmailPlaceholder', e.target.value)}
                  className={`w-full px-3 py-2.5 text-sm border rounded-lg ${errors.contactEmailPlaceholder ? 'border-red-600' : 'border-[#DCE5DF]'}`}
                />
                {errors.contactEmailPlaceholder && (
                  <p className="mt-1 text-xs text-red-700">{errors.contactEmailPlaceholder}</p>
                )}
              </div>
            </div>
          </fieldset>

          {/* 03. Address */}
          <fieldset className="space-y-5">
            <legend className="font-display text-lg font-bold text-[#11221A] pb-2 border-b border-[#DCE5DF] w-full">
              {isBn ? '০৩. স্থায়ী/বর্তমান ঠিকানা' : '03. Address Details'}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'গ্রাম / মহল্লা' : 'Village'}
                </label>
                <input
                  value={form.village}
                  onChange={(e) => updateField('village', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'ওয়ার্ড নং' : 'Ward'}
                </label>
                <input
                  value={form.ward}
                  onChange={(e) => updateField('ward', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'ইউনিয়ন / পৌরসভা' : 'Union'}
                </label>
                <input
                  value={form.union}
                  onChange={(e) => updateField('union', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'ডাকঘর' : 'Post Office'}
                </label>
                <input
                  value={form.postOffice}
                  onChange={(e) => updateField('postOffice', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'উপজেলা / থানা' : 'Upazila'}
                </label>
                <input
                  value={form.upazila}
                  onChange={(e) => updateField('upazila', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#11221A] mb-1.5">
                  {isBn ? 'জেলা' : 'District'}
                </label>
                <input
                  value={form.district}
                  onChange={(e) => updateField('district', e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>
            </div>
          </fieldset>

          {/* 04. Photo & Document Upload */}
          <fieldset className="space-y-4">
            <legend className="font-display text-lg font-bold text-[#11221A] pb-2 border-b border-[#DCE5DF] w-full">
              {isBn ? '০৪. শিক্ষার্থীর ছবি ও প্রয়োজনীয় কাগজপত্র' : '04. Photo & Document Uploads'}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="p-4 border border-dashed border-[#14532D]/40 bg-[#F6F9F7] rounded-xl cursor-pointer hover:bg-[#EFF4F0] flex flex-col gap-1.5">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#14532D]">
                    <Upload className="w-4 h-4" />
                    <span>{isBn ? 'শিক্ষার্থীর ছবি (সর্বোচ্চ ৫ MB)' : 'Student Photograph (Max 5 MB)'}</span>
                  </span>
                  <span className="text-xs text-[#455950]">
                    {photoFile
                      ? photoFile.name
                      : form.photoPath
                        ? isBn
                          ? 'ছবি সংরক্ষিত হয়েছে'
                          : 'Photo saved'
                        : isBn
                          ? 'JPG / PNG / WEBP নির্বাচন করুন'
                          : 'Choose JPG, PNG, or WEBP'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      setPhotoFile(e.target.files?.[0] || null);
                      if (errors.photoFile) setErrors((prev) => ({ ...prev, photoFile: '' }));
                    }}
                  />
                </label>
                {photoFile && (
                  <button
                    type="button"
                    onClick={() => setPhotoFile(null)}
                    className="mt-1 text-xs text-red-700 hover:underline cursor-pointer"
                  >
                    {isBn ? 'ছবি সরান' : 'Remove photo'}
                  </button>
                )}
                {errors.photoFile && <p className="mt-1 text-xs text-red-700">{errors.photoFile}</p>}
              </div>

              <div>
                <label className="p-4 border border-dashed border-[#14532D]/40 bg-[#F6F9F7] rounded-xl cursor-pointer hover:bg-[#EFF4F0] flex flex-col gap-1.5">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#14532D]">
                    <Upload className="w-4 h-4" />
                    <span>{isBn ? 'জন্ম নিবন্ধন / ডকুমেন্ট (PDF/ছবি)' : 'Birth Certificate / Document (PDF/Image)'}</span>
                  </span>
                  <span className="text-xs text-[#455950]">
                    {docFile
                      ? docFile.name
                      : form.documentPath
                        ? isBn
                          ? 'ডকুমেন্ট সংরক্ষিত হয়েছে'
                          : 'Document saved'
                        : isBn
                          ? 'PDF বা JPG/PNG/WEBP নির্বাচন করুন'
                          : 'Choose PDF or JPG/PNG/WEBP'}
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      setDocFile(e.target.files?.[0] || null);
                      if (errors.docFile) setErrors((prev) => ({ ...prev, docFile: '' }));
                    }}
                  />
                </label>
                {docFile && (
                  <button
                    type="button"
                    onClick={() => setDocFile(null)}
                    className="mt-1 text-xs text-red-700 hover:underline cursor-pointer"
                  >
                    {isBn ? 'ডকুমেন্ট সরান' : 'Remove document'}
                  </button>
                )}
                {errors.docFile && <p className="mt-1 text-xs text-red-700">{errors.docFile}</p>}
              </div>
            </div>
          </fieldset>

          {/* 05. Dynamic Custom Fields from Teachers */}
          {dynamicFields.length > 0 && (
            <fieldset className="space-y-4">
              <legend className="font-display text-lg font-bold text-[#11221A] pb-2 border-b border-[#DCE5DF] w-full">
                {isBn ? '০৫. অতিরিক্ত প্রাতিষ্ঠানিক তথ্য' : '05. Additional Institutional Fields'}
              </legend>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {dynamicFields.map((field) => {
                  const errKey = `custom_${field.fieldKey}`;
                  const value = form.customFields[field.fieldKey] || '';
                  const setVal = (v: string) =>
                    setForm((prev) => ({
                      ...prev,
                      customFields: { ...prev.customFields, [field.fieldKey]: v },
                    }));
                  return (
                    <div key={field.id} className={field.fieldType === 'textarea' ? 'sm:col-span-2' : ''}>
                      <label className="block text-xs font-semibold text-[#11221A] mb-1.5">
                        {isBn ? field.labelBn : field.labelEn}
                        {field.required ? ' *' : ''}
                      </label>
                      {field.fieldType === 'textarea' ? (
                        <textarea
                          rows={2}
                          value={value}
                          onChange={(e) => setVal(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                        />
                      ) : field.fieldType === 'select' ? (
                        <select
                          value={value}
                          onChange={(e) => setVal(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm bg-white border border-[#DCE5DF] rounded-lg"
                        >
                          <option value="">{isBn ? 'নির্বাচন করুন' : 'Select option'}</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={field.fieldType}
                          value={value}
                          onChange={(e) => setVal(e.target.value)}
                          className="w-full px-3 py-2.5 text-sm border border-[#DCE5DF] rounded-lg"
                        />
                      )}
                      {errors[errKey] && <p className="mt-1 text-xs text-red-700">{errors[errKey]}</p>}
                    </div>
                  );
                })}
              </div>
            </fieldset>
          )}

          {submitError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800 break-words"
            >
              {submitError}
            </div>
          )}

          <div className="pt-4 border-t border-[#DCE5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-xs text-[#455950]">
              {isBn
                ? 'সাবমিট করলে আবেদনটি নিরাপদে সংরক্ষিত হবে এবং একটি রেফারেন্স নম্বর তৈরি হবে।'
                : 'Submitting stores your application securely and issues a reference code.'}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleStartNewApplication}
                className="px-4 py-2.5 rounded-lg border border-[#DCE5DF] bg-white text-sm font-medium text-[#455950] hover:text-[#11221A] cursor-pointer"
              >
                {isBn ? 'মুছুন' : 'Clear'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
              >
                {submitting
                  ? isBn
                    ? 'জমা হচ্ছে...'
                    : 'Submitting...'
                  : isBn
                    ? 'আবেদন জমা দিন'
                    : 'Submit Application'}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
