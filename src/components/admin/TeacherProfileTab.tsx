import { useEffect, useState, type FormEvent } from 'react';
import { BookOpen, Edit3, Plus, Trash2, Upload, UserCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  createTeacherDocId,
  createTeacherProfileDoc,
  deleteSchoolSubject,
  deleteTeacherProfileDoc,
  formatFriendlyFirestoreError,
  formatStorageError,
  linkTeacherProfileToStaff,
  listAllTeachersForStaff,
  listSchoolSubjects,
  saveSchoolSubject,
  updateTeacherPhotoUrl,
  updateTeacherProfileDoc,
  uploadTeacherProfilePhoto,
  type FirestoreTeacher,
} from '../../services/firestoreService';
import {
  CLASS_OPTIONS,
  getClassLabel,
  type GradeLevel,
  type Language,
  type SchoolSubject,
} from '../../types/portal';

interface TeacherProfileTabProps {
  language: Language;
  isSuperAdmin: boolean;
  canManageDirectory: boolean;
}

const EMPTY_FORM = {
  code: '',
  initials: '',
  displayNameBn: '',
  displayNameEn: '',
  roleTitleBn: 'সহকারী শিক্ষক',
  roleTitleEn: 'Assistant Teacher',
  photoUrl: '',
  bioBn: '',
  bioEn: '',
  assignedClasses: [] as GradeLevel[],
  teachingSubjects: [] as string[],
  customOtherSubject: '',
  qualificationBn: '',
  qualificationEn: '',
  officeHoursBn: 'রবি–বৃহঃ · ১০:০০–১৪:০০',
  officeHoursEn: 'Sun–Thu · 10:00–14:00',
  published: true,
};

export function TeacherProfileTab({
  language,
  isSuperAdmin,
  canManageDirectory,
}: TeacherProfileTabProps) {
  const isBn = language === 'bn';
  const { user, staffProfile, refreshStaffProfile } = useAuth();

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [teachers, setTeachers] = useState<FirestoreTeacher[]>([]);
  const [subjects, setSubjects] = useState<SchoolSubject[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingTeacherId, setPendingTeacherId] = useState<string>(() => createTeacherDocId());
  const [form, setForm] = useState<typeof EMPTY_FORM>(() => {
    try {
      const saved = window.localStorage.getItem('mka_draft_teacher_profile');
      if (saved) return { ...EMPTY_FORM, ...(JSON.parse(saved) as Partial<typeof EMPTY_FORM>) };
    } catch {
      // ignore storage errors
    }
    return EMPTY_FORM;
  });
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  // Admin subject manager state
  const [editingSubjectId, setEditingSubjectId] = useState<string | null>(null);
  const [subjectDraft, setSubjectDraft] = useState({ nameBn: '', nameEn: '' });

  const myProfileId = staffProfile?.teacherProfileId || '';

  useEffect(() => {
    try {
      if (form.displayNameBn || form.displayNameEn || form.photoUrl || form.bioBn) {
        window.localStorage.setItem('mka_draft_teacher_profile', JSON.stringify(form));
      } else {
        window.localStorage.removeItem('mka_draft_teacher_profile');
      }
    } catch {
      // ignore storage errors
    }
  }, [form]);

  const populateForm = (t: FirestoreTeacher) => {
    setEditingId(t.id);
    setForm({
      code: t.code,
      initials: t.initials,
      displayNameBn: t.displayNameBn,
      displayNameEn: t.displayNameEn,
      roleTitleBn: t.roleTitleBn,
      roleTitleEn: t.roleTitleEn,
      photoUrl: t.photoUrl || '',
      bioBn: t.bioBn || '',
      bioEn: t.bioEn || '',
      assignedClasses: (t.assignedClasses ?? []).filter((c): c is GradeLevel =>
        ['1', '2', '3', '4', '5'].includes(c),
      ),
      teachingSubjects: t.teachingSubjects ?? [],
      customOtherSubject: '',
      qualificationBn: t.qualificationBn,
      qualificationEn: t.qualificationEn,
      officeHoursBn: t.officeHoursBn,
      officeHoursEn: t.officeHoursEn,
      published: t.published,
    });
  };

  const loadAll = async () => {
    try {
      const [tchList, sbjList] = await Promise.all([
        listAllTeachersForStaff(),
        listSchoolSubjects(),
      ]);
      setTeachers(tchList);
      setSubjects(sbjList);

      // If teacher has a linked profile, pre-load it for editing immediately
      if (!isSuperAdmin && myProfileId) {
        const mine = tchList.find((item) => item.id === myProfileId);
        if (mine) populateForm(mine);
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load teacher profiles.',
      });
    }
  };

  useEffect(() => {
    void loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myProfileId]);

  const toggleClass = (grade: GradeLevel) => {
    setForm((prev) => ({
      ...prev,
      assignedClasses: prev.assignedClasses.includes(grade)
        ? prev.assignedClasses.filter((g) => g !== grade)
        : [...prev.assignedClasses, grade].sort(),
    }));
  };

  const toggleSubject = (nameBn: string) => {
    setForm((prev) => ({
      ...prev,
      teachingSubjects: prev.teachingSubjects.includes(nameBn)
        ? prev.teachingSubjects.filter((s) => s !== nameBn)
        : [...prev.teachingSubjects, nameBn],
    }));
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    const targetId = editingId || myProfileId || pendingTeacherId;
    if (!isSuperAdmin && myProfileId && targetId !== myProfileId) {
      setFeedback({
        type: 'err',
        text: isBn
          ? 'আপনি শুধুমাত্র নিজের প্রোফাইল ছবি পরিবর্তন করতে পারবেন।'
          : 'You can only update your own profile photograph.',
      });
      return;
    }
    if (!isSuperAdmin && !myProfileId) {
      setFeedback({
        type: 'err',
        text: isBn
          ? 'আপনার অ্যাকাউন্টের সাথে এখনও কোনো শিক্ষক প্রোফাইল সংযুক্ত করা হয়নি।'
          : 'No teacher profile is linked to your account yet.',
      });
      return;
    }
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFeedback({
        type: 'err',
        text: isBn
          ? 'শুধুমাত্র JPG, PNG অথবা WEBP ছবি আপলোড করা যাবে।'
          : 'Only JPG, PNG, or WEBP images are allowed.',
      });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFeedback({
        type: 'err',
        text: isBn
          ? 'প্রোফাইল ছবির আকার ২ MB বা তার কম হতে হবে।'
          : 'Profile photograph must be 2 MB or smaller.',
      });
      return;
    }

    setUploadingPhoto(true);
    setBusy(true);
    setFeedback(null);
    try {
      const { url } = await uploadTeacherProfilePhoto(targetId, file);
      setForm((p) => ({ ...p, photoUrl: url }));

      // Save immediately to Firestore when updating an existing teacher profile
      if (editingId || (myProfileId && targetId === myProfileId)) {
        const persistId = editingId || myProfileId;
        await updateTeacherPhotoUrl(persistId, url);
        setTeachers((prev) =>
          prev.map((t) => (t.id === persistId ? { ...t, photoUrl: url } : t)),
        );
        setFeedback({
          type: 'ok',
          text: isBn
            ? 'প্রোফাইল ছবি সফলভাবে আপলোড ও সংরক্ষণ করা হয়েছে।'
            : 'Profile photo uploaded and saved successfully.',
        });
      } else {
        setFeedback({
          type: 'ok',
          text: isBn
            ? 'ছবি আপলোড হয়েছে। প্রোফাইল সংরক্ষণ করতে "প্রোফাইল সংরক্ষণ" বাটনে ক্লিক করুন।'
            : 'Photo uploaded. Click "Save & Publish Profile" to complete.',
        });
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatStorageError(err, isBn),
      });
    } finally {
      setUploadingPhoto(false);
      setBusy(false);
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!form.displayNameBn.trim()) {
      setFeedback({
        type: 'err',
        text: isBn
          ? 'অফিসিয়াল বাংলা নাম আবশ্যক (Gmail নাম ব্যবহার করা হবে না)।'
          : 'Official Bengali name is required (separate from your Gmail name).',
      });
      return;
    }

    const extra = form.customOtherSubject.trim();
    const combinedSubjects = Array.from(
      new Set([...form.teachingSubjects, ...(extra ? [extra] : [])]),
    );

    const payload: Omit<FirestoreTeacher, 'id' | 'createdBy'> = {
      code: form.code.trim() || `MKA-${Date.now().toString(36).toUpperCase().slice(-4)}`,
      initials: form.initials.trim() || form.displayNameBn.trim().slice(0, 2) || 'শি',
      displayNameBn: form.displayNameBn.trim(),
      displayNameEn: form.displayNameEn.trim() || form.displayNameBn.trim(),
      roleTitleBn: form.roleTitleBn.trim() || 'সহকারী শিক্ষক',
      roleTitleEn: form.roleTitleEn.trim() || form.roleTitleBn.trim() || 'Assistant Teacher',
      photoUrl: form.photoUrl.trim(),
      bioBn: form.bioBn.trim(),
      bioEn: form.bioEn.trim(),
      assignedClasses: form.assignedClasses,
      teachingSubjects: combinedSubjects,
      qualificationBn: form.qualificationBn.trim(),
      qualificationEn: form.qualificationEn.trim(),
      subjectsBn: combinedSubjects.join(', '),
      subjectsEn: combinedSubjects.join(', '),
      officeHoursBn: form.officeHoursBn.trim(),
      officeHoursEn: form.officeHoursEn.trim(),
      published: form.published,
    };

    setBusy(true);
    try {
      if (editingId) {
        await updateTeacherProfileDoc(editingId, payload);
        setTeachers((prev) =>
          prev.map((t) => (t.id === editingId ? { ...t, ...payload } : t)),
        );
        setFeedback({
          type: 'ok',
          text: isBn ? 'শিক্ষক প্রোফাইল সফলভাবে হালনাগাদ হয়েছে।' : 'Teacher profile updated.',
        });
        try {
          window.localStorage.removeItem('mka_draft_teacher_profile');
        } catch {
          // ignore
        }
        if (!isSuperAdmin && myProfileId === editingId) {
          // Keep the teacher's own linked profile visible after update
          await loadAll();
        } else {
          setEditingId(null);
          setPendingTeacherId(createTeacherDocId());
          setForm(EMPTY_FORM);
          await loadAll();
        }
      } else {
        const createdId = await createTeacherProfileDoc(payload, pendingTeacherId);
        void createdId;
        setFeedback({
          type: 'ok',
          text: isBn ? 'নতুন শিক্ষক প্রোফাইল প্রকাশিত ও সংরক্ষিত হয়েছে।' : 'Teacher profile created and saved.',
        });
        try {
          window.localStorage.removeItem('mka_draft_teacher_profile');
        } catch {
          // ignore
        }
        setEditingId(null);
        setPendingTeacherId(createTeacherDocId());
        setForm(EMPTY_FORM);
        await loadAll();
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatFriendlyFirestoreError(err, isBn),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSubject = async (e: FormEvent) => {
    e.preventDefault();
    if (!subjectDraft.nameBn.trim()) return;
    setBusy(true);
    setFeedback(null);
    try {
      await saveSchoolSubject({
        id: editingSubjectId ?? undefined,
        nameBn: subjectDraft.nameBn.trim(),
        nameEn: subjectDraft.nameEn.trim() || subjectDraft.nameBn.trim(),
        order: editingSubjectId
          ? subjects.find((s) => s.id === editingSubjectId)?.order ?? subjects.length + 1
          : subjects.length + 1,
        enabled: true,
      });
      setEditingSubjectId(null);
      setSubjectDraft({ nameBn: '', nameEn: '' });
      setFeedback({
        type: 'ok',
        text: isBn ? 'প্রাথমিক বিষয় তালিকা হালনাগাদ হয়েছে।' : 'Primary subjects updated.',
      });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save subject.',
      });
    } finally {
      setBusy(false);
    }
  };

  const canCreateNew = isSuperAdmin || canManageDirectory;
  const visibleTeachers = isSuperAdmin || canManageDirectory
    ? teachers
    : teachers.filter((t) => t.id === myProfileId);
  void user;

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-lg border text-sm ${
            feedback.type === 'ok'
              ? 'bg-[#EFF4F0] border-[#14532D]/30 text-[#14532D]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Profile Editor Form */}
        <form
          onSubmit={handleSaveProfile}
          className="xl:col-span-6 bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-4 h-fit"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-[#11221A] flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-[#14532D]" />
                <span>
                  {editingId
                    ? isBn
                      ? 'শিক্ষক প্রোফাইল সম্পাদনা'
                      : 'Edit Teacher Profile'
                    : isBn
                      ? 'নতুন শিক্ষক প্রোফাইল তৈরি'
                      : 'Create Teacher Profile'}
                </span>
              </h2>
              <p className="text-xs text-[#455950] mt-1">
                {isBn
                  ? 'অফিসিয়াল বাংলা নাম Gmail অ্যাকাউন্টের নাম থেকে আলাদাভাবে সংরক্ষিত হয়। কেবল প্রথম থেকে পঞ্চম শ্রেণি এবং প্রাথমিক বিষয় নির্বাচন করুন।'
                  : 'Official teacher names are stored separately from Gmail accounts. Select Classes 1–5 and primary school subjects only.'}
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                }}
                className="px-3 py-1 text-xs border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
            )}
          </div>

          {!canCreateNew && !editingId && !myProfileId ? (
            <p className="text-sm text-[#455950] p-4 rounded-lg bg-[#EFF4F0]">
              {isBn
                ? 'আপনার অ্যাকাউন্টের সাথে এখনও কোনো পাবলিক শিক্ষক প্রোফাইল সংযুক্ত করা হয়নি। অনুগ্রহ করে প্রধান শিক্ষকের সাথে যোগাযোগ করুন।'
                : 'No public teacher profile is linked to your account yet. Please contact the Headteacher / Super Admin.'}
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#11221A] mb-1">
                    {isBn ? 'অফিসিয়াল বাংলা নাম *' : 'Official Bengali Name *'}
                  </label>
                  <input
                    required
                    value={form.displayNameBn}
                    onChange={(e) => setForm((p) => ({ ...p, displayNameBn: e.target.value }))}
                    placeholder={isBn ? 'প্রকৃত অফিসিয়াল নাম' : 'Official Bengali name'}
                    className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#11221A] mb-1">
                    {isBn ? 'ইংরেজি নাম (ঐচ্ছিক)' : 'English Name (Optional)'}
                  </label>
                  <input
                    value={form.displayNameEn}
                    onChange={(e) => setForm((p) => ({ ...p, displayNameEn: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#11221A] mb-1">
                    {isBn ? 'পদবি (বাংলা) *' : 'Designation (Bengali) *'}
                  </label>
                  <input
                    required
                    value={form.roleTitleBn}
                    onChange={(e) => setForm((p) => ({ ...p, roleTitleBn: e.target.value }))}
                    placeholder={isBn ? 'প্রধান শিক্ষক / সহকারী শিক্ষক' : 'Headteacher / Assistant Teacher'}
                    className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#11221A] mb-1">
                    {isBn ? 'পদবি (English)' : 'Designation (English)'}
                  </label>
                  <input
                    value={form.roleTitleEn}
                    onChange={(e) => setForm((p) => ({ ...p, roleTitleEn: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                  />
                </div>
              </div>

              {/* Photo Upload */}
              <div>
                <label className="block text-xs font-semibold text-[#11221A] mb-1">
                  {isBn ? 'প্রোফাইল ছবি (আপলোড অথবা URL)' : 'Profile Photograph (Upload or URL)'}
                </label>
                <div className="flex items-center gap-3">
                  {form.photoUrl ? (
                    <img
                      src={form.photoUrl}
                      alt={form.displayNameBn || 'Teacher'}
                      className="w-12 h-12 rounded-lg object-cover border border-[#DCE5DF] shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-[#14532D] text-white font-bold flex items-center justify-center shrink-0">
                      {form.initials || form.displayNameBn.slice(0, 2) || 'শি'}
                    </div>
                  )}
                  <input
                    value={form.photoUrl}
                    onChange={(e) => setForm((p) => ({ ...p, photoUrl: e.target.value }))}
                    placeholder="https://..."
                    className="flex-1 px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#DCE5DF] rounded-lg hover:bg-[#EFF4F0] cursor-pointer shrink-0">
                    <Upload className="w-4 h-4" />
                    <span>
                      {uploadingPhoto
                        ? isBn
                          ? 'আপলোড হচ্ছে...'
                          : 'Uploading...'
                        : isBn
                          ? 'আপলোড'
                          : 'Upload'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={busy || uploadingPhoto}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        void handlePhotoUpload(file);
                      }}
                    />
                  </label>
                </div>
              </div>

              {/* Classes 1 to 5 ONLY */}
              <div className="pt-2 border-t border-[#DCE5DF]">
                <p className="text-xs font-semibold text-[#11221A] mb-2">
                  {isBn
                    ? 'পাঠদানের শ্রেণিসমূহ (শুধুমাত্র প্রথম – পঞ্চম শ্রেণি):'
                    : 'Assigned Classes (Classes 1 to 5 only):'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {CLASS_OPTIONS.map((cls) => {
                    const active = form.assignedClasses.includes(cls.value);
                    return (
                      <label
                        key={cls.value}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                          active
                            ? 'bg-[#14532D] text-white border-[#14532D]'
                            : 'bg-white text-[#11221A] border-[#DCE5DF] hover:bg-[#EFF4F0]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          className="sr-only"
                          checked={active}
                          onChange={() => toggleClass(cls.value)}
                        />
                        <span>{cls.label[language]}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Primary Subjects multi-select (NO Science/Commerce/Arts groups!) */}
              <div className="pt-2 border-t border-[#DCE5DF] space-y-2">
                <p className="text-xs font-semibold text-[#11221A]">
                  {isBn
                    ? 'পাঠদানের বিষয়সমূহ (প্রাথমিক স্তর · একাধিক নির্বাচনযোগ্য):'
                    : 'Teaching Subjects (Primary School · Multi-select):'}
                </p>
                <div className="flex flex-wrap gap-2">
                  {subjects
                    .filter((s) => s.enabled)
                    .map((sbj) => {
                      const active = form.teachingSubjects.includes(sbj.nameBn);
                      return (
                        <label
                          key={sbj.id}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border cursor-pointer ${
                            active
                              ? 'bg-[#EFF4F0] text-[#14532D] border-[#14532D] font-semibold'
                              : 'bg-white text-[#455950] border-[#DCE5DF] hover:bg-[#F6F9F7]'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={() => toggleSubject(sbj.nameBn)}
                          />
                          <span>{isBn ? sbj.nameBn : sbj.nameEn || sbj.nameBn}</span>
                        </label>
                      );
                    })}
                </div>
                <input
                  value={form.customOtherSubject}
                  onChange={(e) => setForm((p) => ({ ...p, customOtherSubject: e.target.value }))}
                  placeholder={
                    isBn
                      ? 'অন্যান্য বিষয় / দায়িত্ব (ঐচ্ছিক, যেমন: চারু ও কারুকলা)'
                      : 'Other subject or responsibility (optional)'
                  }
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-[#DCE5DF] rounded-lg"
                />
              </div>

              {/* Short Professional Intro */}
              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#11221A] mb-1">
                    {isBn ? 'সংক্ষিপ্ত পেশাগত পরিচিতি (বাংলা)' : 'Short Professional Introduction (Bengali)'}
                  </label>
                  <textarea
                    rows={2}
                    value={form.bioBn}
                    onChange={(e) => setForm((p) => ({ ...p, bioBn: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={form.qualificationBn}
                    onChange={(e) => setForm((p) => ({ ...p, qualificationBn: e.target.value }))}
                    placeholder={isBn ? 'শিক্ষাগত যোগ্যতা (ঐচ্ছিক)' : 'Qualification (optional)'}
                    className="px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                  />
                  <input
                    value={form.officeHoursBn}
                    onChange={(e) => setForm((p) => ({ ...p, officeHoursBn: e.target.value }))}
                    placeholder={isBn ? 'দপ্তর সময়' : 'Office hours'}
                    className="px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#11221A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) => setForm((p) => ({ ...p, published: e.target.checked }))}
                />
                <span>
                  {isBn
                    ? 'হোমপেজের "শিক্ষক পরিচিতি" ও শিক্ষক তালিকায় প্রকাশ করুন'
                    : 'Publish on homepage "শিক্ষক পরিচিতি" & Teachers page'}
                </span>
              </label>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
              >
                {editingId
                  ? isBn
                    ? 'প্রোফাইল হালনাগাদ করুন'
                    : 'Update Profile'
                  : isBn
                    ? 'প্রোফাইল সংরক্ষণ ও প্রকাশ করুন'
                    : 'Save & Publish Profile'}
              </button>
            </>
          )}
        </form>

        {/* Right Column: Live Teacher List + Super Admin Subject Manager */}
        <div className="xl:col-span-6 space-y-6">
          <div className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#DCE5DF] bg-[#F6F9F7] flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-[#11221A]">
                {isBn
                  ? `শিক্ষক প্রোফাইলসমূহ (${visibleTeachers.length})`
                  : `Teacher Profiles (${visibleTeachers.length})`}
              </h3>
              {isSuperAdmin && staffProfile?.uid && !staffProfile.teacherProfileId && (
                <button
                  type="button"
                  onClick={() => void refreshStaffProfile()}
                  className="text-xs text-[#14532D] underline cursor-pointer"
                >
                  {isBn ? 'রিফ্রেশ' : 'Refresh'}
                </button>
              )}
            </div>
            <div className="divide-y divide-[#DCE5DF]">
              {visibleTeachers.length === 0 ? (
                <p className="p-5 text-sm text-[#455950]">
                  {isBn
                    ? 'এখনও কোনো অনুমোদিত শিক্ষক প্রোফাইল যুক্ত হয়নি।'
                    : 'No teacher profiles saved yet.'}
                </p>
              ) : (
                visibleTeachers.map((t) => (
                  <div key={t.id} className="p-4 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {t.photoUrl ? (
                        <img
                          src={t.photoUrl}
                          alt={t.displayNameBn}
                          className="w-12 h-12 rounded-lg object-cover border border-[#DCE5DF] shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-lg bg-[#14532D] text-white font-bold flex items-center justify-center shrink-0">
                          {t.initials}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-[#11221A]">
                          {isBn ? t.displayNameBn : t.displayNameEn || t.displayNameBn}
                          {!t.published && (
                            <span className="ml-2 text-[11px] font-medium text-amber-800">
                              ({isBn ? 'খসড়া' : 'Draft'})
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#455950]">
                          {isBn ? t.roleTitleBn : t.roleTitleEn || t.roleTitleBn}
                        </p>
                        {t.assignedClasses && t.assignedClasses.length > 0 && (
                          <p className="text-[11px] text-[#14532D] mt-0.5">
                            {t.assignedClasses.map((g) => getClassLabel(g, language)).join(' · ')}
                          </p>
                        )}
                        <p className="text-[11px] text-[#455950] mt-0.5">
                          {(t.teachingSubjects && t.teachingSubjects.length > 0
                            ? t.teachingSubjects.join(', ')
                            : isBn
                              ? t.subjectsBn
                              : t.subjectsEn) || '—'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => populateForm(t)}
                        className="p-1.5 text-[#14532D] hover:bg-[#EFF4F0] rounded cursor-pointer"
                        aria-label="Edit teacher profile"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {isSuperAdmin && staffProfile?.uid && staffProfile.teacherProfileId !== t.id && (
                        <button
                          type="button"
                          title={isBn ? 'আমার অ্যাকাউন্টে যুক্ত করুন' : 'Link to my account'}
                          onClick={async () => {
                            await linkTeacherProfileToStaff(staffProfile.uid, t.id);
                            await refreshStaffProfile();
                            setFeedback({
                              type: 'ok',
                              text: isBn ? 'প্রোফাইল সংযুক্ত করা হয়েছে।' : 'Profile linked.',
                            });
                          }}
                          className="px-2 py-1 text-[11px] border border-[#DCE5DF] rounded hover:bg-[#EFF4F0] cursor-pointer"
                        >
                          {isBn ? 'লিংক' : 'Link'}
                        </button>
                      )}
                      {(isSuperAdmin || canManageDirectory) && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteTeacherProfileDoc(t.id);
                            await loadAll();
                          }}
                          className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          aria-label="Delete teacher profile"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Super Admin Primary Subject Manager */}
          {isSuperAdmin && (
            <div className="bg-white border border-[#DCE5DF] rounded-xl p-5 space-y-4">
              <div>
                <h3 className="font-display text-base font-bold text-[#11221A] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#14532D]" />
                  <span>
                    {isBn
                      ? 'প্রাথমিক বিষয় তালিকা পরিচালনা (সুপার অ্যাডমিন)'
                      : 'Manage Primary Subjects (Super Admin)'}
                  </span>
                </h3>
                <p className="text-xs text-[#455950] mt-1">
                  {isBn
                    ? 'প্রথম থেকে পঞ্চম শ্রেণির জন্য বিষয় যুক্ত বা সম্পাদনা করুন। এখানে কোনো বিজ্ঞান/মানবিক/ব্যবসায় শিক্ষা বিভাগ নেই।'
                    : 'Add or edit primary school subjects for Classes 1–5. No Science, Commerce, or Arts groups exist.'}
                </p>
              </div>

              <form onSubmit={handleSaveSubject} className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                <input
                  required
                  value={subjectDraft.nameBn}
                  onChange={(e) => setSubjectDraft((p) => ({ ...p, nameBn: e.target.value }))}
                  placeholder={isBn ? 'বিষয়ের নাম (বাংলা) *' : 'Subject (Bengali) *'}
                  className="sm:col-span-2 px-3 py-2 text-xs sm:text-sm border border-[#DCE5DF] rounded-lg"
                />
                <input
                  value={subjectDraft.nameEn}
                  onChange={(e) => setSubjectDraft((p) => ({ ...p, nameEn: e.target.value }))}
                  placeholder={isBn ? 'ইংরেজি নাম (ঐচ্ছিক)' : 'English name'}
                  className="sm:col-span-2 px-3 py-2 text-xs sm:text-sm border border-[#DCE5DF] rounded-lg"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-medium bg-[#14532D] text-white rounded-lg hover:bg-[#0E3B20] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{editingSubjectId ? (isBn ? 'আপডেট' : 'Update') : isBn ? 'যোগ' : 'Add'}</span>
                </button>
              </form>

              <div className="flex flex-wrap gap-2">
                {subjects.map((sbj) => (
                  <div
                    key={sbj.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DCE5DF] bg-[#F6F9F7] text-xs"
                  >
                    <span className="font-medium text-[#11221A]">{sbj.nameBn}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSubjectId(sbj.id);
                        setSubjectDraft({ nameBn: sbj.nameBn, nameEn: sbj.nameEn });
                      }}
                      className="text-[#14532D] cursor-pointer"
                      aria-label={`Edit ${sbj.nameBn}`}
                    >
                      <Edit3 className="w-3 h-3" />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteSchoolSubject(sbj.id);
                        await loadAll();
                      }}
                      className="text-red-700 cursor-pointer"
                      aria-label={`Delete ${sbj.nameBn}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
