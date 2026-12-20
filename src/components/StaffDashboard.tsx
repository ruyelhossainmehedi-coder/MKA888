import { useEffect, useState, type FormEvent } from 'react';
import { Edit3, LogOut, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth, type StaffRole } from '../context/AuthContext';
import {
  createAttendanceRecordDoc,
  createNoticeDoc,
  deleteNoticeDoc,
  listAllNoticesForStaff,
  listAttendanceRecords,
  toggleNoticePublished,
  updateNoticeDoc,
  type FirestoreAttendanceRecord,
  type FirestoreNotice,
} from '../services/firestoreService';
import {
  CLASS_OPTIONS,
  getClassLabel,
  type GradeLevel,
  type Language,
  type SectionId,
} from '../types/portal';
import { AdmissionsManagerTab } from './admin/AdmissionsManagerTab';
import { ContentManagerTab } from './admin/ContentManagerTab';
import { StudentResultsTab } from './admin/StudentResultsTab';
import { SuperAdminPanel } from './admin/SuperAdminPanel';
import { TeacherProfileTab } from './admin/TeacherProfileTab';

type StaffTab =
  | 'notices'
  | 'attendance'
  | 'results'
  | 'admissions'
  | 'content'
  | 'profile'
  | 'super_admin';

const DASHBOARD_TAB_KEY = 'mka_last_dashboard_tab';
const DRAFT_NOTICE_KEY = 'mka_draft_notice';
const DRAFT_ATTENDANCE_KEY = 'mka_draft_attendance';

interface StaffDashboardProps {
  language: Language;
}

const ROLE_LABELS: Record<StaffRole, { en: string; bn: string }> = {
  super_admin: { en: 'Headteacher / Super Admin', bn: 'প্রধান শিক্ষক / সুপার অ্যাডমিন' },
  teacher: { en: 'Teacher', bn: 'শিক্ষক' },
  clerk: { en: 'Clerk', bn: 'কেরানি' },
};

const EMPTY_NOTICE = {
  referenceCode: 'MKA/2026/',
  category: 'academic' as FirestoreNotice['category'],
  date: new Date().toISOString().slice(0, 10),
  pinned: false,
  published: true,
  titleEn: '',
  titleBn: '',
  summaryEn: '',
  summaryBn: '',
  bodyEn: '',
  bodyBn: '',
};

const EMPTY_ATTENDANCE = {
  date: new Date().toISOString().slice(0, 10),
  grade: '1' as GradeLevel,
  section: 'A' as SectionId,
  studentRoll: '',
  studentName: '',
  status: 'present' as FirestoreAttendanceRecord['status'],
  remarks: '',
};

function readDraft<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

export function StaffDashboard({ language }: StaffDashboardProps) {
  const isBn = language === 'bn';
  const { user, role, staffProfile, signOutUser } = useAuth();

  const isSuperAdmin = role === 'super_admin';
  const canContent = isSuperAdmin || staffProfile?.canManageContent !== false;
  const canResults =
    isSuperAdmin || (role === 'teacher' && staffProfile?.canManageResults !== false);
  const canAdmissions = isSuperAdmin || staffProfile?.canManageAdmissions !== false;
  const canApproveAdmissions =
    isSuperAdmin || (role === 'teacher' && staffProfile?.canManageAdmissions !== false);
  const canManageDirectory =
    isSuperAdmin || (role === 'teacher' && staffProfile?.canManageContent !== false);

  const availableTabs: Array<{ id: StaffTab; label: { en: string; bn: string } }> = [
    ...(isSuperAdmin
      ? [{ id: 'super_admin' as const, label: { en: 'Super Admin Panel', bn: 'সুপার অ্যাডমিন প্যানেল' } }]
      : []),
    ...(canResults
      ? [{ id: 'results' as const, label: { en: 'Students & Results', bn: 'শিক্ষার্থী ও ফলাফল' } }]
      : []),
    ...(canAdmissions
      ? [{ id: 'admissions' as const, label: { en: 'Admissions', bn: 'ভর্তি আবেদন' } }]
      : []),
    ...(canContent
      ? [{ id: 'notices' as const, label: { en: 'Notices', bn: 'নোটিশ বোর্ড' } }]
      : []),
    ...(canResults
      ? [{ id: 'attendance' as const, label: { en: 'Attendance', bn: 'হাজিরা' } }]
      : []),
    ...(canContent
      ? [{ id: 'content' as const, label: { en: 'School Info & Media', bn: 'স্কুল তথ্য ও মিডিয়া' } }]
      : []),
    ...(isSuperAdmin || role === 'teacher'
      ? [{ id: 'profile' as const, label: { en: 'Teacher Profiles', bn: 'শিক্ষক প্রোফাইল' } }]
      : []),
  ];

  const [activeTab, setActiveTab] = useState<StaffTab>(() => {
    try {
      const saved = window.localStorage.getItem(DASHBOARD_TAB_KEY) as StaffTab | null;
      if (saved && availableTabs.some((t) => t.id === saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return availableTabs[0]?.id ?? 'notices';
  });

  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [notices, setNotices] = useState<FirestoreNotice[]>([]);
  const [attendance, setAttendance] = useState<FirestoreAttendanceRecord[]>([]);

  const [editingNoticeId, setEditingNoticeId] = useState<string | null>(null);
  const [noticeForm, setNoticeForm] = useState(() => readDraft(DRAFT_NOTICE_KEY, EMPTY_NOTICE));
  const [attForm, setAttForm] = useState(() => readDraft(DRAFT_ATTENDANCE_KEY, EMPTY_ATTENDANCE));

  const switchTab = (tab: StaffTab) => {
    setActiveTab(tab);
    try {
      window.localStorage.setItem(DASHBOARD_TAB_KEY, tab);
    } catch {
      // ignore storage errors
    }
  };

  // Preserve unsaved form drafts during navigation / refreshes
  useEffect(() => {
    if (editingNoticeId) return;
    try {
      window.localStorage.setItem(DRAFT_NOTICE_KEY, JSON.stringify(noticeForm));
    } catch {
      // ignore storage errors
    }
  }, [noticeForm, editingNoticeId]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFT_ATTENDANCE_KEY, JSON.stringify(attForm));
    } catch {
      // ignore storage errors
    }
  }, [attForm]);

  const loadInlineTabData = async (tab: StaffTab) => {
    setFeedback(null);
    try {
      if (tab === 'notices') {
        setNotices(await listAllNoticesForStaff());
      } else if (tab === 'attendance') {
        setAttendance(await listAttendanceRecords());
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load records from Firestore.',
      });
    }
  };

  useEffect(() => {
    if (!availableTabs.some((t) => t.id === activeTab)) {
      const fallback = availableTabs[0]?.id ?? 'notices';
      switchTab(fallback);
      return;
    }
    if (activeTab === 'notices' || activeTab === 'attendance') {
      void loadInlineTabData(activeTab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, role]);

  const handleSaveNotice = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const payload = {
        ...noticeForm,
        titleBn: noticeForm.titleBn || noticeForm.titleEn,
        summaryBn: noticeForm.summaryBn || noticeForm.summaryEn,
        bodyBn: noticeForm.bodyBn || noticeForm.bodyEn,
      };
      if (editingNoticeId) {
        await updateNoticeDoc(editingNoticeId, payload);
        setFeedback({
          type: 'ok',
          text: isBn ? 'নোটিশ হালনাগাদ ও লগ করা হয়েছে।' : 'Notice updated and audit-logged.',
        });
      } else {
        await createNoticeDoc(payload);
        setFeedback({
          type: 'ok',
          text: isBn ? 'নোটিশ Firestore-এ সংরক্ষিত ও লগ করা হয়েছে।' : 'Notice saved and audit-logged.',
        });
      }
      setEditingNoticeId(null);
      setNoticeForm(EMPTY_NOTICE);
      try {
        window.localStorage.removeItem(DRAFT_NOTICE_KEY);
      } catch {
        // ignore
      }
      await loadInlineTabData('notices');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save notice.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddAttendance = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await createAttendanceRecordDoc(attForm);
      setAttForm((prev) => ({ ...prev, studentRoll: '', studentName: '', remarks: '' }));
      try {
        window.localStorage.removeItem(DRAFT_ATTENDANCE_KEY);
      } catch {
        // ignore
      }
      setFeedback({
        type: 'ok',
        text: isBn ? 'হাজিরা সফলভাবে সংরক্ষিত হয়েছে।' : 'Attendance record saved.',
      });
      await loadInlineTabData('attendance');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save attendance.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
      <div className="bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#14532D]">
            {isBn ? 'মিছিরা খাতুন একাডেমী · ব্যবস্থাপনা প্যানেল' : 'Mishira Khatun Academy · Management Portal'}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#11221A] mt-1">
            {staffProfile?.officialNameBn || staffProfile?.displayName || user?.email}
          </h1>
          <p className="text-xs sm:text-sm text-[#455950] mt-1">
            {staffProfile?.designationBn ? `${staffProfile.designationBn} · ` : ''}
            {role ? ROLE_LABELS[role][language] : ''} · {user?.email}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void signOutUser()}
          className="self-start sm:self-center inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#DCE5DF] text-sm font-medium text-[#11221A] hover:bg-[#EFF4F0] cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>{isBn ? 'লগআউট' : 'Logout'}</span>
        </button>
      </div>

      {/* Role-scoped Tabs */}
      <div className="mt-6 flex flex-wrap gap-1.5 p-1 bg-[#EFF4F0] rounded-lg w-fit">
        {availableTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => switchTab(tab.id)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === tab.id
                ? tab.id === 'super_admin'
                  ? 'bg-[#14532D] text-white shadow-sm'
                  : 'bg-white text-[#14532D] shadow-sm'
                : 'text-[#455950] hover:text-[#11221A]'
            }`}
          >
            {tab.id === 'super_admin' && <ShieldCheck className="w-3.5 h-3.5" />}
            <span>{tab.label[language]}</span>
          </button>
        ))}
      </div>

      {feedback && (activeTab === 'notices' || activeTab === 'attendance') && (
        <div
          role="status"
          className={`mt-5 p-3.5 rounded-lg border text-sm ${
            feedback.type === 'ok'
              ? 'bg-[#EFF4F0] border-[#14532D]/30 text-[#14532D]'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="mt-6">
        {activeTab === 'super_admin' && isSuperAdmin && <SuperAdminPanel language={language} />}

        {activeTab === 'results' && canResults && (
          <StudentResultsTab language={language} isSuperAdmin={isSuperAdmin} />
        )}

        {activeTab === 'admissions' && canAdmissions && (
          <AdmissionsManagerTab
            language={language}
            canApprove={canApproveAdmissions}
            isSuperAdmin={isSuperAdmin}
          />
        )}

        {activeTab === 'content' && canContent && (
          <ContentManagerTab language={language} canManageDirectory={canManageDirectory} />
        )}

        {activeTab === 'profile' && (isSuperAdmin || role === 'teacher') && (
          <TeacherProfileTab
            language={language}
            isSuperAdmin={isSuperAdmin}
            canManageDirectory={canManageDirectory}
          />
        )}

        {/* NOTICES TAB */}
        {activeTab === 'notices' && canContent && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleSaveNotice}
              className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-3 h-fit"
            >
              <h2 className="font-display text-lg font-bold text-[#11221A]">
                {editingNoticeId
                  ? isBn
                    ? 'নোটিশ সম্পাদনা করুন'
                    : 'Edit Notice'
                  : isBn
                    ? 'নতুন নোটিশ প্রকাশ করুন'
                    : 'Create Notice'}
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  value={noticeForm.referenceCode}
                  onChange={(e) => setNoticeForm((p) => ({ ...p, referenceCode: e.target.value }))}
                  className="px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                  placeholder="Ref Code"
                />
                <input
                  required
                  type="date"
                  value={noticeForm.date}
                  onChange={(e) => setNoticeForm((p) => ({ ...p, date: e.target.value }))}
                  className="px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg tabular-nums"
                />
              </div>
              <select
                value={noticeForm.category}
                onChange={(e) =>
                  setNoticeForm((p) => ({
                    ...p,
                    category: e.target.value as FirestoreNotice['category'],
                  }))
                }
                className="w-full px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
              >
                <option value="academic">{isBn ? 'একাডেমিক' : 'Academic'}</option>
                <option value="exam">{isBn ? 'পরীক্ষা' : 'Examination'}</option>
                <option value="events">{isBn ? 'অনুষ্ঠান' : 'Events'}</option>
                <option value="holiday">{isBn ? 'ছুটি' : 'Holiday'}</option>
              </select>
              <input
                required
                value={noticeForm.titleBn}
                onChange={(e) => setNoticeForm((p) => ({ ...p, titleBn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                placeholder="শিরোনাম (বাংলা) *"
              />
              <input
                required
                value={noticeForm.titleEn}
                onChange={(e) => setNoticeForm((p) => ({ ...p, titleEn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                placeholder="Title (English) *"
              />
              <textarea
                required
                rows={2}
                value={noticeForm.summaryBn}
                onChange={(e) =>
                  setNoticeForm((p) => ({
                    ...p,
                    summaryBn: e.target.value,
                    summaryEn: p.summaryEn || e.target.value,
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                placeholder="সারসংক্ষেপ (বাংলা) *"
              />
              <textarea
                required
                rows={3}
                value={noticeForm.bodyBn}
                onChange={(e) =>
                  setNoticeForm((p) => ({
                    ...p,
                    bodyBn: e.target.value,
                    bodyEn: p.bodyEn || e.target.value,
                  }))
                }
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                placeholder="নোটিশের বিস্তারিত (বাংলা) *"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
                >
                  {editingNoticeId
                    ? isBn
                      ? 'আপডেট করুন'
                      : 'Update Notice'
                    : isBn
                      ? 'নোটিশ সংরক্ষণ করুন'
                      : 'Publish Notice'}
                </button>
                {editingNoticeId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingNoticeId(null);
                      setNoticeForm(EMPTY_NOTICE);
                    }}
                    className="px-4 py-2 rounded-lg border border-[#DCE5DF] text-xs cursor-pointer"
                  >
                    {isBn ? 'বাতিল' : 'Cancel'}
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-xl divide-y divide-[#DCE5DF]">
              {notices.length === 0 ? (
                <p className="p-6 text-sm text-[#455950]">
                  {isBn ? 'Firestore-এ এখনও কোনো নোটিশ নেই।' : 'No live notices in Firestore yet.'}
                </p>
              ) : (
                notices.map((n) => (
                  <div key={n.id} className="p-5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-[#455950] tabular-nums">
                        {n.referenceCode} · {n.date} ·{' '}
                        {n.published ? (isBn ? 'প্রকাশিত' : 'Published') : isBn ? 'খসড়া' : 'Draft'}
                      </p>
                      <p className="font-semibold text-[#11221A] truncate">
                        {isBn ? n.titleBn : n.titleEn}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label="Edit notice"
                        onClick={() => {
                          setEditingNoticeId(n.id);
                          setNoticeForm({
                            referenceCode: n.referenceCode,
                            category: n.category,
                            date: n.date,
                            pinned: n.pinned,
                            published: n.published,
                            titleEn: n.titleEn,
                            titleBn: n.titleBn,
                            summaryEn: n.summaryEn,
                            summaryBn: n.summaryBn,
                            bodyEn: n.bodyEn,
                            bodyBn: n.bodyBn,
                          });
                        }}
                        className="p-1.5 text-[#455950] hover:bg-[#EFF4F0] rounded-md cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await toggleNoticePublished(n.id, !n.published);
                          await loadInlineTabData('notices');
                        }}
                        className="px-3 py-1 text-xs border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
                      >
                        {n.published
                          ? isBn
                            ? 'অপ্রকাশিত'
                            : 'Unpublish'
                          : isBn
                            ? 'প্রকাশ'
                            : 'Publish'}
                      </button>
                      <button
                        type="button"
                        aria-label="Delete notice"
                        onClick={async () => {
                          await deleteNoticeDoc(n.id);
                          await loadInlineTabData('notices');
                        }}
                        className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ATTENDANCE TAB */}
        {activeTab === 'attendance' && canResults && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleAddAttendance}
              className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-3 h-fit"
            >
              <h2 className="font-display text-lg font-bold text-[#11221A]">
                {isBn ? 'হাজিরা রেকর্ড করুন' : 'Record Attendance'}
              </h2>
              <div className="grid grid-cols-3 gap-2">
                <input
                  required
                  type="date"
                  value={attForm.date}
                  onChange={(e) => setAttForm((p) => ({ ...p, date: e.target.value }))}
                  className="col-span-3 px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg tabular-nums"
                />
                <select
                  value={attForm.grade}
                  onChange={(e) =>
                    setAttForm((p) => ({ ...p, grade: e.target.value as GradeLevel }))
                  }
                  className="px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
                >
                  {CLASS_OPTIONS.map((cls) => (
                    <option key={cls.value} value={cls.value}>
                      {cls.label[language]}
                    </option>
                  ))}
                </select>
                <select
                  value={attForm.section}
                  onChange={(e) =>
                    setAttForm((p) => ({ ...p, section: e.target.value as SectionId }))
                  }
                  className="px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
                >
                  <option value="A">{isBn ? 'শাখা ক' : 'Sec A'}</option>
                  <option value="B">{isBn ? 'শাখা খ' : 'Sec B'}</option>
                </select>
                <select
                  value={attForm.status}
                  onChange={(e) =>
                    setAttForm((p) => ({
                      ...p,
                      status: e.target.value as FirestoreAttendanceRecord['status'],
                    }))
                  }
                  className="px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
                >
                  <option value="present">{isBn ? 'উপস্থিত' : 'Present'}</option>
                  <option value="absent">{isBn ? 'অনুপস্থিত' : 'Absent'}</option>
                  <option value="late">{isBn ? 'বিলম্বিত' : 'Late'}</option>
                  <option value="excused">{isBn ? 'ছুটি' : 'Excused'}</option>
                </select>
              </div>
              <input
                required
                value={attForm.studentRoll}
                onChange={(e) => setAttForm((p) => ({ ...p, studentRoll: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE5DF] rounded-lg"
                placeholder={isBn ? 'রোল নম্বর' : 'Student Roll (e.g. 101)'}
              />
              <input
                required
                value={attForm.studentName}
                onChange={(e) => setAttForm((p) => ({ ...p, studentName: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                placeholder={isBn ? 'শিক্ষার্থীর নাম' : 'Student Name'}
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
              >
                {isBn ? 'হাজিরা সংরক্ষণ করুন' : 'Save Attendance'}
              </button>
            </form>

            <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#DCE5DF] bg-[#F6F9F7]">
                <h2 className="font-display text-lg font-bold text-[#11221A]">
                  {isBn ? 'সাম্প্রতিক হাজিরা তালিকা (গোপনীয়)' : 'Recent Attendance Records (Private)'}
                </h2>
              </div>
              <div className="divide-y divide-[#DCE5DF]">
                {attendance.length === 0 ? (
                  <p className="p-6 text-sm text-[#455950]">
                    {isBn ? 'কোনো হাজিরা রেকর্ড পাওয়া যায়নি।' : 'No attendance records yet.'}
                  </p>
                ) : (
                  attendance.map((rec) => (
                    <div
                      key={rec.id}
                      className="px-6 py-4 flex items-center justify-between gap-4 text-sm"
                    >
                      <div>
                        <p className="font-semibold text-[#11221A]">
                          {rec.studentName} ({rec.studentRoll})
                        </p>
                        <p className="text-xs text-[#455950] tabular-nums">
                          {rec.date} · {getClassLabel(rec.grade, language)} ({rec.section})
                        </p>
                      </div>
                      <span className="text-xs font-semibold text-[#14532D] capitalize">
                        {rec.status}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
