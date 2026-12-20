import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Check,
  Edit3,
  History,
  KeyRound,
  MailPlus,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { StaffAccountRecord, StaffRole } from '../../context/AuthContext';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL, sendStaffPasswordReset } from '../../lib/firebase';
import {
  approveStaffAccessRequest,
  bulkRemoveStaffUsers,
  bulkSetStaffActiveStatus,
  createOrUpdateStaffUser,
  createStaffInvitation,
  DEFAULT_SITE_CONTENT,
  deleteStaffInvitation,
  deleteStaffUser,
  getSiteContent,
  listActivityLogs,
  listStaffAccessRequests,
  listStaffInvitations,
  listStaffUsers,
  rejectStaffAccessRequest,
  resetStaffAccess,
  saveSiteContent,
  setStaffActiveStatus,
  updateStaffPermissions,
} from '../../services/firestoreService';
import type {
  ActivityLog,
  Language,
  SiteContent,
  StaffAccessRequest,
  StaffInvitation,
} from '../../types/portal';

interface SuperAdminPanelProps {
  language: Language;
}

type AdminSection = 'accounts' | 'settings' | 'logs';
const ADMIN_SECTION_KEY = 'mka_last_admin_section';

const ROLE_LABELS: Record<StaffRole, { en: string; bn: string }> = {
  super_admin: { en: 'Headteacher / Super Admin', bn: 'প্রধান শিক্ষক / সুপার অ্যাডমিন' },
  teacher: { en: 'Teacher', bn: 'শিক্ষক' },
  clerk: { en: 'Clerk', bn: 'কেরানি' },
};

const getInitialAdminSection = (): AdminSection => {
  try {
    const saved = window.localStorage.getItem(ADMIN_SECTION_KEY);
    if (saved === 'accounts' || saved === 'settings' || saved === 'logs') return saved;
  } catch {
    // ignore storage errors
  }
  return 'accounts';
};

export function SuperAdminPanel({ language }: SuperAdminPanelProps) {
  const isBn = language === 'bn';
  const [section, setSection] = useState<AdminSection>(() => getInitialAdminSection());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [staffList, setStaffList] = useState<StaffAccountRecord[]>([]);
  const [requests, setRequests] = useState<StaffAccessRequest[]>([]);
  const [invitations, setInvitations] = useState<StaffInvitation[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [settings, setSettings] = useState<SiteContent>(DEFAULT_SITE_CONTENT);

  // Search & filters
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | StaffRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'disabled' | 'deleted'>('all');

  // Bulk selection & confirmation modal
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [confirmRemove, setConfirmRemove] = useState<{ uids: string[]; label: string } | null>(null);

  // Invite form (Gmail-based, ZERO manual UID!)
  const [inviteForm, setInviteForm] = useState({
    email: '',
    officialNameBn: '',
    officialNameEn: '',
    designationBn: 'সহকারী শিক্ষক',
    role: 'teacher' as 'teacher' | 'clerk',
    canManageContent: true,
    canManageResults: true,
    canManageAdmissions: true,
  });

  // Edit existing staff form (auto-linked UID kept internal only)
  const [editingMember, setEditingMember] = useState<StaffAccountRecord | null>(null);
  const [editForm, setEditForm] = useState({
    officialNameBn: '',
    officialNameEn: '',
    designationBn: '',
    role: 'teacher' as StaffRole,
    canManageContent: true,
    canManageResults: true,
    canManageAdmissions: true,
  });

  const switchSection = (next: AdminSection) => {
    setSection(next);
    try {
      window.localStorage.setItem(ADMIN_SECTION_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const loadData = async (target: AdminSection) => {
    setFeedback(null);
    try {
      if (target === 'accounts') {
        const [list, reqList, invList] = await Promise.all([
          listStaffUsers(),
          listStaffAccessRequests().catch(() => [] as StaffAccessRequest[]),
          listStaffInvitations().catch(() => [] as StaffInvitation[]),
        ]);
        setStaffList(list);
        setRequests(reqList);
        setInvitations(invList);
        setSelectedUids((prev) => prev.filter((id) => list.some((m) => m.uid === id)));
      } else if (target === 'logs') {
        setLogs(await listActivityLogs(100));
      } else if (target === 'settings') {
        const live = await getSiteContent();
        setSettings(live ?? DEFAULT_SITE_CONTENT);
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load admin data.',
      });
    }
  };

  useEffect(() => {
    void loadData(section);
  }, [section]);

  const isProtectedAdmin = (member: StaffAccountRecord) =>
    member.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL.toLowerCase();

  const pendingRequests = useMemo(
    () => requests.filter((r) => r.status === 'pending'),
    [requests],
  );

  const findMatchingInvite = (email: string) =>
    invitations.find(
      (inv) => inv.status === 'invited' && inv.email.toLowerCase() === email.toLowerCase(),
    );

  const filteredStaff = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffList.filter((m) => {
      if (roleFilter !== 'all' && m.role !== roleFilter) return false;
      const derivedStatus = m.deleted ? 'deleted' : m.active ? 'active' : 'disabled';
      if (statusFilter !== 'all' && derivedStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        (m.officialNameBn || m.displayName).toLowerCase().includes(q) ||
        (m.officialNameEn || '').toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    });
  }, [staffList, searchQuery, roleFilter, statusFilter]);

  const selectableVisible = filteredStaff.filter((m) => !isProtectedAdmin(m) && !m.deleted);
  const allVisibleSelected =
    selectableVisible.length > 0 && selectableVisible.every((m) => selectedUids.includes(m.uid));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedUids((prev) => prev.filter((id) => !selectableVisible.some((m) => m.uid === id)));
    } else {
      setSelectedUids((prev) => Array.from(new Set([...prev, ...selectableVisible.map((m) => m.uid)])));
    }
  };

  const toggleSelectOne = (uid: string) => {
    setSelectedUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleCreateInvite = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await createStaffInvitation(inviteForm);
      setInviteForm({
        email: '',
        officialNameBn: '',
        officialNameEn: '',
        designationBn: 'সহকারী শিক্ষক',
        role: 'teacher',
        canManageContent: true,
        canManageResults: true,
        canManageAdmissions: true,
      });
      setFeedback({
        type: 'ok',
        text: isBn
          ? 'আমন্ত্রণ সংরক্ষিত হয়েছে। সংশ্লিষ্ট Gmail দিয়ে সাইন-ইন ও আবেদন করলে এখানে এক ক্লিকেই অনুমোদন করা যাবে।'
          : 'Invitation saved. Once they sign in with Google and submit a request, approve in one click below.',
      });
      await loadData('accounts');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to create invitation.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleApproveRequest = async (req: StaffAccessRequest) => {
    setBusy(true);
    setFeedback(null);
    const invite = findMatchingInvite(req.email);
    const finalRole: StaffRole = invite?.role ?? req.requestedRole;
    try {
      await approveStaffAccessRequest(req, {
        officialNameBn: invite?.officialNameBn || req.officialNameBn,
        officialNameEn: invite?.officialNameEn || req.officialNameEn,
        designationBn: invite?.designationBn || req.designationBn,
        role: finalRole,
        canManageContent: invite ? invite.canManageContent : finalRole !== 'clerk',
        canManageResults: invite ? invite.canManageResults : finalRole !== 'clerk',
        canManageAdmissions: invite ? invite.canManageAdmissions : true,
        createTeacherProfile: finalRole === 'teacher',
        matchedInvitationId: invite?.id,
      });
      setFeedback({
        type: 'ok',
        text: isBn
          ? `"${invite?.officialNameBn || req.officialNameBn}" অনুমোদিত হয়েছেন। Firebase UID স্বয়ংক্রিয়ভাবে সংযুক্ত হয়েছে।`
          : `"${invite?.officialNameBn || req.officialNameBn}" approved with automatic UID linking.`,
      });
      await loadData('accounts');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Approval failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRejectRequest = async (req: StaffAccessRequest) => {
    setBusy(true);
    setFeedback(null);
    try {
      await rejectStaffAccessRequest(req.uid, req.email);
      setFeedback({
        type: 'ok',
        text: isBn ? 'আবেদনটি প্রত্যাখ্যান করা হয়েছে।' : 'Access request rejected.',
      });
      await loadData('accounts');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to reject request.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setBusy(true);
    setFeedback(null);
    try {
      await createOrUpdateStaffUser({
        uid: editingMember.uid,
        email: editingMember.email,
        displayName: editForm.officialNameBn || editingMember.displayName,
        officialNameBn: editForm.officialNameBn,
        officialNameEn: editForm.officialNameEn,
        gmailName: editingMember.gmailName,
        designationBn: editForm.designationBn,
        role: editForm.role,
        active: editingMember.active,
        canManageContent: editForm.canManageContent,
        canManageResults: editForm.role !== 'clerk' && editForm.canManageResults,
        canManageAdmissions: editForm.canManageAdmissions,
        isNew: false,
      });
      setEditingMember(null);
      setFeedback({
        type: 'ok',
        text: isBn ? 'স্টাফ তথ্য ও অনুমতি হালনাগাদ হয়েছে।' : 'Staff account updated and audit-logged.',
      });
      await loadData('accounts');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to update staff account.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordReset = async (email: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      await sendStaffPasswordReset(email);
      setFeedback({
        type: 'ok',
        text: isBn
          ? `পাসওয়ার্ড রিসেট ইমেইল ${email}-এ পাঠানো হয়েছে।`
          : `Password reset email sent to ${email}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? `${err.message} (Requires Email/Password provider enabled in Firebase Console.)`
            : 'Unable to send reset email.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetPermissions = async (member: StaffAccountRecord) => {
    setBusy(true);
    setFeedback(null);
    try {
      await resetStaffAccess(member.uid, member.role);
      setFeedback({
        type: 'ok',
        text: isBn
          ? `"${member.officialNameBn || member.displayName}"-এর প্রবেশাধিকার অনুমতি ডিফল্টে রিসেট করা হয়েছে।`
          : `Access permissions reset to defaults for "${member.officialNameBn || member.displayName}".`,
      });
      await loadData('accounts');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to reset permissions.',
      });
    } finally {
      setBusy(false);
    }
  };

  const executeConfirmedRemove = async () => {
    if (!confirmRemove) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (confirmRemove.uids.length === 1) {
        await deleteStaffUser(confirmRemove.uids[0]);
      } else {
        await bulkRemoveStaffUsers(confirmRemove.uids);
      }
      setConfirmRemove(null);
      setSelectedUids([]);
      setFeedback({
        type: 'ok',
        text: isBn
          ? 'প্রবেশাধিকার বাতিল করা হয়েছে এবং সকল পূর্ববর্তী প্রাতিষ্ঠানিক রেকর্ড সুরক্ষিত রয়েছে।'
          : 'Staff access revoked. Historical school records remain preserved.',
      });
      await loadData('accounts');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to remove staff account.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkActive = async (active: boolean) => {
    if (selectedUids.length === 0) return;
    setBusy(true);
    setFeedback(null);
    try {
      await bulkSetStaffActiveStatus(selectedUids, active);
      setSelectedUids([]);
      setFeedback({
        type: 'ok',
        text: active
          ? isBn
            ? 'নির্বাচিত অ্যাকাউন্টগুলো সক্রিয় করা হয়েছে।'
            : 'Selected accounts reactivated.'
          : isBn
            ? 'নির্বাচিত অ্যাকাউন্টগুলো নিষ্ক্রিয় করা হয়েছে।'
            : 'Selected accounts disabled.',
      });
      await loadData('accounts');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Bulk action failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await saveSiteContent(settings);
      setFeedback({
        type: 'ok',
        text: isBn
          ? 'কেন্দ্রীয় অ্যাডমিন সেটিংস সংরক্ষিত ও লগ করা হয়েছে।'
          : 'Central admin settings saved and logged.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save settings.',
      });
    } finally {
      setBusy(false);
    }
  };

  const formatTimestamp = (value: unknown) => {
    const dt = (value as { toDate?: () => Date } | undefined)?.toDate?.();
    if (!dt) return '—';
    return dt.toLocaleString(isBn ? 'bn-BD' : 'en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#14532D] text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-6 h-6 shrink-0 mt-0.5 text-white/90" />
          <div>
            <p className="text-xs font-medium text-white/80">
              {isBn
                ? 'প্রধান শিক্ষক / সুপার অ্যাডমিন · সর্বোচ্চ প্রশাসনিক ক্ষমতা'
                : 'Headteacher / Super Admin · Highest Administrative Privileges'}
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold">
              {isBn ? 'কেন্দ্রীয় স্টাফ ও প্রশাসনিক প্যানেল' : 'Central Staff & Admin Panel'}
            </h2>
            <p className="text-xs text-white/80 mt-1">
              {isBn
                ? 'কোনো ম্যানুয়াল Firebase UID লেখার প্রয়োজন নেই। Google সাইন-ইন শেষে প্রাপ্ত আবেদন এক ক্লিকেই অনুমোদন করুন।'
                : 'No manual Firebase UID entry required. Approve verified Google sign-in requests in one click with automatic UID linking.'}
            </p>
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 p-1 bg-[#EFF4F0] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => switchSection('accounts')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
            section === 'accounts' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>
            {isBn ? 'স্টাফ ও অনুমোদন' : 'Staff & Approvals'}
            {pendingRequests.length > 0 ? ` (${pendingRequests.length})` : ''}
          </span>
        </button>
        <button
          type="button"
          onClick={() => switchSection('settings')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
            section === 'settings' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
          }`}
        >
          <Settings className="w-4 h-4" />
          <span>{isBn ? 'কেন্দ্রীয় সেটিংস' : 'Central Settings'}</span>
        </button>
        <button
          type="button"
          onClick={() => switchSection('logs')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
            section === 'logs' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
          }`}
        >
          <History className="w-4 h-4" />
          <span>{isBn ? 'অ্যাক্টিভিটি লগ' : 'Activity Logs'}</span>
        </button>
      </div>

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

      {/* Confirmation Modal */}
      {confirmRemove && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white border border-[#DCE5DF] rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-6 h-6 text-red-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-bold text-[#11221A]">
                  {isBn ? 'প্রবেশাধিকার বাতিল নিশ্চিত করুন' : 'Confirm Staff Account Removal'}
                </h3>
                <p className="text-xs sm:text-sm text-[#455950] mt-1 leading-relaxed">
                  {isBn
                    ? `আপনি "${confirmRemove.label}"-এর প্রবেশাধিকার বাতিল করতে যাচ্ছেন। পূর্ববর্তী শিক্ষার্থী রেকর্ড, ফলাফল, নোটিশ ও অডিট লগ অক্ষুণ্ণ থাকবে।`
                    : `You are revoking portal access for "${confirmRemove.label}". All historical records, results, notices, and audit logs will remain intact.`}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmRemove(null)}
                className="px-4 py-2 text-sm border border-[#DCE5DF] rounded-lg hover:bg-[#F6F9F7] cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void executeConfirmedRemove()}
                className="px-4 py-2 text-sm font-medium bg-red-700 text-white rounded-lg hover:bg-red-800 disabled:opacity-60 cursor-pointer"
              >
                {isBn ? 'হ্যাঁ, বাতিল করুন' : 'Yes, Remove Access'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STAFF ACCOUNTS & APPROVAL QUEUE */}
      {section === 'accounts' && (
        <div className="space-y-6">
          {/* Pending Access Requests Queue */}
          {pendingRequests.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-[#11221A] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-amber-800" />
                <span>
                  {isBn
                    ? `অনুমোদনের অপেক্ষায় থাকা আবেদন (${pendingRequests.length})`
                    : `Pending Google Sign-In Requests (${pendingRequests.length})`}
                </span>
              </h3>
              <div className="divide-y divide-amber-200/70">
                {pendingRequests.map((req) => {
                  const invite = findMatchingInvite(req.email);
                  return (
                    <div
                      key={req.uid}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="text-xs sm:text-sm space-y-0.5">
                        <p className="font-semibold text-[#11221A]">
                          {invite?.officialNameBn || req.officialNameBn}{' '}
                          <span className="font-normal text-[#455950]">
                            ({req.designationBn})
                          </span>
                          {invite && (
                            <span className="ml-2 text-[11px] font-semibold text-[#14532D]">
                              · {isBn ? 'প্রাক-অনুমোদিত আমন্ত্রণ' : 'Invited Match'}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-[#455950]">
                          {req.email} ·{' '}
                          {ROLE_LABELS[invite?.role ?? req.requestedRole][language]}
                        </p>
                        {req.note && (
                          <p className="text-xs text-[#455950] italic">“{req.note}”</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleApproveRequest(req)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-[#14532D] text-white rounded-lg hover:bg-[#0E3B20] cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{isBn ? 'অনুমোদন করুন' : 'Approve'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleRejectRequest(req)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-red-200 text-red-700 rounded-lg hover:bg-red-50 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>{isBn ? 'প্রত্যাখ্যান' : 'Reject'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Left Form: Edit Selected Staff OR Invite New Staff by Gmail (NO manual UID!) */}
            <div className="xl:col-span-4 space-y-6">
              {editingMember ? (
                <form
                  onSubmit={handleSaveEdit}
                  className="bg-white border border-[#14532D]/40 rounded-xl p-6 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-[#11221A]">
                      {isBn ? 'স্টাফ তথ্য ও ভূমিকা সম্পাদনা' : 'Edit Staff & Role'}
                    </h3>
                    <button
                      type="button"
                      onClick={() => setEditingMember(null)}
                      className="text-xs text-[#455950] underline cursor-pointer"
                    >
                      {isBn ? 'বাতিল' : 'Cancel'}
                    </button>
                  </div>
                  <p className="text-xs text-[#455950]">{editingMember.email}</p>
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'অফিসিয়াল বাংলা নাম *' : 'Official Bengali Name *'}
                    </label>
                    <input
                      required
                      value={editForm.officialNameBn}
                      onChange={(e) => setEditForm((p) => ({ ...p, officialNameBn: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'ইংরেজি নাম (ঐচ্ছিক)' : 'English Name (Optional)'}
                    </label>
                    <input
                      value={editForm.officialNameEn}
                      onChange={(e) => setEditForm((p) => ({ ...p, officialNameEn: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'পদবি' : 'Designation'}
                    </label>
                    <input
                      value={editForm.designationBn}
                      onChange={(e) => setEditForm((p) => ({ ...p, designationBn: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'ভূমিকা (Role)' : 'Role'}
                    </label>
                    <select
                      value={editForm.role}
                      onChange={(e) => {
                        const nextRole = e.target.value as StaffRole;
                        setEditForm((p) => ({
                          ...p,
                          role: nextRole,
                          canManageResults: nextRole !== 'clerk',
                        }));
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
                    >
                      <option value="teacher">{ROLE_LABELS.teacher[language]}</option>
                      <option value="clerk">{ROLE_LABELS.clerk[language]}</option>
                      <option value="super_admin">{ROLE_LABELS.super_admin[language]}</option>
                    </select>
                  </div>
                  <div className="pt-2 border-t border-[#DCE5DF] space-y-2 text-xs text-[#11221A]">
                    <p className="font-semibold">{isBn ? 'মডিউল অনুমতি:' : 'Module Permissions:'}</p>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editForm.canManageContent}
                        onChange={(e) => setEditForm((p) => ({ ...p, canManageContent: e.target.checked }))}
                      />
                      <span>{isBn ? 'নোটিশ, রুটিন, গ্যালারি ও স্কুল তথ্য' : 'Notices, Routines, Gallery & School Info'}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={editForm.role === 'clerk'}
                        checked={editForm.role !== 'clerk' && editForm.canManageResults}
                        onChange={(e) => setEditForm((p) => ({ ...p, canManageResults: e.target.checked }))}
                      />
                      <span>{isBn ? 'শিক্ষার্থী, হাজিরা ও ফলাফল' : 'Students, Attendance & Results'}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editForm.canManageAdmissions}
                        onChange={(e) => setEditForm((p) => ({ ...p, canManageAdmissions: e.target.checked }))}
                      />
                      <span>{isBn ? 'ভর্তি আবেদন ব্যবস্থাপনা' : 'Admissions Management'}</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
                  >
                    {isBn ? 'পরিবর্তন সংরক্ষণ করুন' : 'Save Changes'}
                  </button>
                </form>
              ) : (
                <form
                  onSubmit={handleCreateInvite}
                  className="bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-4"
                >
                  <h3 className="font-display text-lg font-bold text-[#11221A] flex items-center gap-2">
                    <MailPlus className="w-5 h-5 text-[#14532D]" />
                    <span>{isBn ? 'Gmail দিয়ে স্টাফ আমন্ত্রণ' : 'Invite Staff by Gmail'}</span>
                  </h3>
                  <p className="text-xs text-[#455950] leading-relaxed">
                    {isBn
                      ? 'Firebase UID ম্যানুয়ালি লিখতে হবে না। শিক্ষক বা কেরানির Gmail ও অফিসিয়াল বাংলা নাম দিয়ে আমন্ত্রণ সংরক্ষণ করুন; তিনি Google সাইন-ইন করলে স্বয়ংক্রিয়ভাবে অনুমোদন তালিকায় যুক্ত হবেন।'
                      : 'No manual Firebase UID needed. Enter the staff Gmail and official name; when they sign in with Google, approve them in one click above.'}
                  </p>
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'অনুমোদিত Gmail ঠিকানা *' : 'Authorized Gmail *'}
                    </label>
                    <input
                      required
                      type="email"
                      value={inviteForm.email}
                      onChange={(e) => setInviteForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="name@gmail.com"
                      className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'অফিসিয়াল বাংলা নাম *' : 'Official Bengali Name *'}
                    </label>
                    <input
                      required
                      value={inviteForm.officialNameBn}
                      onChange={(e) => setInviteForm((p) => ({ ...p, officialNameBn: e.target.value }))}
                      placeholder={isBn ? 'Gmail নাম থেকে স্বতন্ত্র অফিসিয়াল নাম' : 'Separate from Gmail name'}
                      className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'ইংরেজি নাম (ঐচ্ছিক)' : 'English Name (Optional)'}
                    </label>
                    <input
                      value={inviteForm.officialNameEn}
                      onChange={(e) => setInviteForm((p) => ({ ...p, officialNameEn: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#11221A] mb-1">
                        {isBn ? 'ভূমিকা' : 'Role'}
                      </label>
                      <select
                        value={inviteForm.role}
                        onChange={(e) => {
                          const nextRole = e.target.value as 'teacher' | 'clerk';
                          setInviteForm((p) => ({
                            ...p,
                            role: nextRole,
                            designationBn:
                              nextRole === 'clerk' ? 'কেরানি / অফিস সহকারী' : 'সহকারী শিক্ষক',
                            canManageResults: nextRole !== 'clerk',
                            canManageContent: nextRole !== 'clerk',
                          }));
                        }}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
                      >
                        <option value="teacher">{ROLE_LABELS.teacher[language]}</option>
                        <option value="clerk">{ROLE_LABELS.clerk[language]}</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#11221A] mb-1">
                        {isBn ? 'পদবি' : 'Designation'}
                      </label>
                      <input
                        value={inviteForm.designationBn}
                        onChange={(e) => setInviteForm((p) => ({ ...p, designationBn: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="pt-2 border-t border-[#DCE5DF] space-y-1.5 text-xs text-[#11221A]">
                    <p className="font-semibold">{isBn ? 'প্রাথমিক অনুমতি:' : 'Initial Permissions:'}</p>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inviteForm.canManageContent}
                        onChange={(e) => setInviteForm((p) => ({ ...p, canManageContent: e.target.checked }))}
                      />
                      <span>{isBn ? 'নোটিশ ও কনটেন্ট' : 'Notices & Content'}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={inviteForm.role === 'clerk'}
                        checked={inviteForm.role !== 'clerk' && inviteForm.canManageResults}
                        onChange={(e) => setInviteForm((p) => ({ ...p, canManageResults: e.target.checked }))}
                      />
                      <span>{isBn ? 'শিক্ষার্থী, হাজিরা ও ফলাফল' : 'Students, Attendance & Results'}</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={inviteForm.canManageAdmissions}
                        onChange={(e) => setInviteForm((p) => ({ ...p, canManageAdmissions: e.target.checked }))}
                      />
                      <span>{isBn ? 'ভর্তি আবেদন' : 'Admissions'}</span>
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
                  >
                    {isBn ? 'আমন্ত্রণ সংরক্ষণ করুন' : 'Save Invitation'}
                  </button>
                </form>
              )}

              {/* Active Invitations */}
              {invitations.filter((i) => i.status === 'invited').length > 0 && (
                <div className="bg-white border border-[#DCE5DF] rounded-xl p-5 space-y-2.5">
                  <h4 className="text-xs font-bold text-[#11221A]">
                    {isBn ? 'প্রেরিত আমন্ত্রণসমূহ' : 'Pending Invitations'}
                  </h4>
                  {invitations
                    .filter((i) => i.status === 'invited')
                    .map((inv) => (
                      <div
                        key={inv.id}
                        className="flex items-center justify-between gap-2 text-xs border-t border-[#EFF4F0] pt-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[#11221A] truncate">{inv.officialNameBn}</p>
                          <p className="text-[#455950] truncate">
                            {inv.email} · {ROLE_LABELS[inv.role][language]}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteStaffInvitation(inv.id);
                            await loadData('accounts');
                          }}
                          className="p-1 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                          aria-label="Delete invitation"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {/* Right: Searchable Staff Directory */}
            <div className="xl:col-span-8 bg-white border border-[#DCE5DF] rounded-xl overflow-hidden flex flex-col">
              <div className="p-4 sm:p-5 border-b border-[#DCE5DF] bg-[#F6F9F7] space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-[#11221A]">
                    {isBn
                      ? `অনুমোদিত স্টাফ তালিকা (${filteredStaff.length})`
                      : `Authorized Staff Directory (${filteredStaff.length})`}
                  </h3>
                  <label className="inline-flex items-center gap-2 text-xs text-[#455950] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                      disabled={selectableVisible.length === 0}
                    />
                    <span>{isBn ? 'সব নির্বাচন করুন' : 'Select all eligible'}</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#455950] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder={isBn ? 'নাম বা ইমেইল খুঁজুন...' : 'Search name or email...'}
                      className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-[#DCE5DF] rounded-lg"
                    />
                  </div>
                  <select
                    value={roleFilter}
                    onChange={(e) => setRoleFilter(e.target.value as 'all' | StaffRole)}
                    className="px-3 py-2 text-xs sm:text-sm bg-white border border-[#DCE5DF] rounded-lg"
                  >
                    <option value="all">{isBn ? 'সকল ভূমিকা' : 'All Roles'}</option>
                    <option value="super_admin">{ROLE_LABELS.super_admin[language]}</option>
                    <option value="teacher">{ROLE_LABELS.teacher[language]}</option>
                    <option value="clerk">{ROLE_LABELS.clerk[language]}</option>
                  </select>
                  <select
                    value={statusFilter}
                    onChange={(e) =>
                      setStatusFilter(e.target.value as 'all' | 'active' | 'disabled' | 'deleted')
                    }
                    className="px-3 py-2 text-xs sm:text-sm bg-white border border-[#DCE5DF] rounded-lg"
                  >
                    <option value="all">{isBn ? 'সকল অবস্থা' : 'All Statuses'}</option>
                    <option value="active">{isBn ? 'সক্রিয়' : 'Active'}</option>
                    <option value="disabled">{isBn ? 'নিষ্ক্রিয়' : 'Disabled'}</option>
                    <option value="deleted">{isBn ? 'বাতিলকৃত' : 'Removed'}</option>
                  </select>
                </div>

                {selectedUids.length > 0 && (
                  <div className="pt-2 border-t border-[#DCE5DF] flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#14532D]">
                      {isBn
                        ? `${selectedUids.length} টি অ্যাকাউন্ট নির্বাচিত`
                        : `${selectedUids.length} account(s) selected`}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleBulkActive(false)}
                        className="px-3 py-1.5 bg-white border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
                      >
                        {isBn ? 'বাল্ক নিষ্ক্রিয়' : 'Bulk Disable'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleBulkActive(true)}
                        className="px-3 py-1.5 bg-white border border-[#14532D]/30 text-[#14532D] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
                      >
                        {isBn ? 'বাল্ক সক্রিয়' : 'Bulk Reactivate'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          setConfirmRemove({
                            uids: selectedUids,
                            label: `${selectedUids.length} selected account(s)`,
                          })
                        }
                        className="px-3 py-1.5 bg-red-700 text-white rounded-md hover:bg-red-800 cursor-pointer"
                      >
                        {isBn ? 'বাল্ক বাতিল' : 'Bulk Remove'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="divide-y divide-[#DCE5DF]">
                {filteredStaff.length === 0 ? (
                  <p className="p-6 text-sm text-[#455950]">
                    {isBn ? 'কোনো স্টাফ অ্যাকাউন্ট পাওয়া যায়নি।' : 'No matching staff accounts found.'}
                  </p>
                ) : (
                  filteredStaff.map((member) => {
                    const protectedAccount = isProtectedAdmin(member);
                    const contentOn = member.canManageContent !== false;
                    const resultsOn = member.canManageResults !== false && member.role !== 'clerk';
                    const admOn = member.canManageAdmissions !== false;
                    const isRemoved = Boolean(member.deleted);
                    const officialLabel = member.officialNameBn || member.displayName;

                    return (
                      <div key={member.uid} className="p-5 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            {!protectedAccount && !isRemoved ? (
                              <input
                                type="checkbox"
                                checked={selectedUids.includes(member.uid)}
                                onChange={() => toggleSelectOne(member.uid)}
                                aria-label={`Select ${officialLabel}`}
                                className="mt-1 shrink-0"
                              />
                            ) : (
                              <span className="w-4 shrink-0" />
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-[#11221A] flex flex-wrap items-center gap-2">
                                <span>{officialLabel}</span>
                                {member.designationBn && (
                                  <span className="text-xs font-normal text-[#455950]">
                                    ({member.designationBn})
                                  </span>
                                )}
                                {protectedAccount && (
                                  <span className="text-[11px] font-medium text-[#14532D]">
                                    · {isBn ? 'সুরক্ষিত সুপার অ্যাডমিন' : 'Protected Super Admin'}
                                  </span>
                                )}
                              </p>
                              <p className="text-xs text-[#455950] truncate">
                                {member.email} · {ROLE_LABELS[member.role][language]} ·{' '}
                                <span
                                  className={
                                    isRemoved
                                      ? 'text-red-700 font-semibold'
                                      : member.active
                                        ? 'text-[#14532D] font-semibold'
                                        : 'text-amber-800 font-semibold'
                                  }
                                >
                                  {isRemoved
                                    ? isBn
                                      ? 'বাতিলকৃত'
                                      : 'Removed'
                                    : member.active
                                      ? isBn
                                        ? 'সক্রিয়'
                                        : 'Active'
                                      : isBn
                                        ? 'নিষ্ক্রিয়'
                                        : 'Disabled'}
                                </span>
                              </p>
                              <p className="text-[11px] text-[#455950] mt-1 tabular-nums">
                                {isBn ? 'তৈরি:' : 'Created:'} {formatTimestamp(member.createdAt)} ·{' '}
                                {isBn ? 'সর্বশেষ লগইন:' : 'Last login:'}{' '}
                                {formatTimestamp(member.lastLoginAt)}
                              </p>
                            </div>
                          </div>

                          {!protectedAccount && !isRemoved && (
                            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => {
                                  setEditingMember(member);
                                  setEditForm({
                                    officialNameBn: member.officialNameBn || member.displayName,
                                    officialNameEn: member.officialNameEn || '',
                                    designationBn: member.designationBn || '',
                                    role: member.role,
                                    canManageContent: contentOn,
                                    canManageResults: resultsOn,
                                    canManageAdmissions: admOn,
                                  });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>{isBn ? 'সম্পাদনা' : 'Edit'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleResetPermissions(member)}
                                title={isBn ? 'অ্যাক্সেস অনুমতি রিসেট' : 'Reset access permissions'}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span>{isBn ? 'অ্যাক্সেস রিসেট' : 'Reset Access'}</span>
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handlePasswordReset(member.email)}
                                title={isBn ? 'পাসওয়ার্ড রিসেট ইমেইল পাঠান' : 'Send password reset email'}
                                className="p-1.5 border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={async () => {
                                  await setStaffActiveStatus(member.uid, !member.active);
                                  await loadData('accounts');
                                }}
                                className="px-2.5 py-1 text-xs font-medium border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
                              >
                                {member.active
                                  ? isBn
                                    ? 'নিষ্ক্রিয়'
                                    : 'Disable'
                                  : isBn
                                    ? 'সক্রিয়'
                                    : 'Reactivate'}
                              </button>
                              <button
                                type="button"
                                aria-label="Remove staff account"
                                onClick={() =>
                                  setConfirmRemove({
                                    uids: [member.uid],
                                    label: `${officialLabel} (${member.email})`,
                                  })
                                }
                                className="p-1.5 text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          )}
                        </div>

                        {!isRemoved && !protectedAccount && (
                          <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[#EFF4F0] text-xs text-[#455950] pl-7">
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={contentOn}
                                onChange={async (e) => {
                                  await updateStaffPermissions(member.uid, {
                                    role: member.role,
                                    canManageContent: e.target.checked,
                                    canManageResults: resultsOn,
                                    canManageAdmissions: admOn,
                                  });
                                  await loadData('accounts');
                                }}
                              />
                              <span>{isBn ? 'কনটেন্ট' : 'Content'}</span>
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                disabled={member.role === 'clerk'}
                                checked={resultsOn}
                                onChange={async (e) => {
                                  await updateStaffPermissions(member.uid, {
                                    role: member.role,
                                    canManageContent: contentOn,
                                    canManageResults: e.target.checked,
                                    canManageAdmissions: admOn,
                                  });
                                  await loadData('accounts');
                                }}
                              />
                              <span>{isBn ? 'ফলাফল' : 'Results'}</span>
                            </label>
                            <label className="flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={admOn}
                                onChange={async (e) => {
                                  await updateStaffPermissions(member.uid, {
                                    role: member.role,
                                    canManageContent: contentOn,
                                    canManageResults: resultsOn,
                                    canManageAdmissions: e.target.checked,
                                  });
                                  await loadData('accounts');
                                }}
                              />
                              <span>{isBn ? 'ভর্তি' : 'Admissions'}</span>
                            </label>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CENTRAL SETTINGS */}
      {section === 'settings' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-8 space-y-5 max-w-3xl"
        >
          <h3 className="font-display text-lg font-bold text-[#11221A]">
            {isBn ? 'কেন্দ্রীয় প্রতিষ্ঠান সেটিংস' : 'Central Institution Settings'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'প্রতিষ্ঠানের নাম (বাংলা)' : 'School Name (Bengali)'}
              </label>
              <input
                required
                value={settings.schoolNameBn}
                onChange={(e) => setSettings((p) => ({ ...p, schoolNameBn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'প্রতিষ্ঠানের নাম (English)' : 'School Name (English)'}
              </label>
              <input
                required
                value={settings.schoolNameEn}
                onChange={(e) => setSettings((p) => ({ ...p, schoolNameEn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'স্থাপনের সাল' : 'Established Year'}
              </label>
              <input
                value={settings.establishedYear}
                onChange={(e) => setSettings((p) => ({ ...p, establishedYear: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">EIIN</label>
              <input
                value={settings.eiin}
                onChange={(e) => setSettings((p) => ({ ...p, eiin: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'অফিসিয়াল ফোন' : 'Official Phone'}
              </label>
              <input
                value={settings.phone}
                onChange={(e) => setSettings((p) => ({ ...p, phone: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'অফিসিয়াল ইমেইল' : 'Official Email'}
              </label>
              <input
                value={settings.email}
                onChange={(e) => setSettings((p) => ({ ...p, email: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'ভর্তি ফর্ম সংস্করণ (Version)' : 'Admission Form Version'}
              </label>
              <input
                type="number"
                min={1}
                value={settings.admissionFormVersion}
                onChange={(e) =>
                  setSettings((p) => ({ ...p, admissionFormVersion: Number(e.target.value) || 1 }))
                }
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg tabular-nums"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
          >
            {isBn ? 'সেটিংস সংরক্ষণ করুন' : 'Save Central Settings'}
          </button>
        </form>
      )}

      {/* ACTIVITY LOGS (NO raw UIDs shown) */}
      {section === 'logs' && (
        <div className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE5DF] bg-[#F6F9F7] flex items-center justify-between">
            <h3 className="font-display text-lg font-bold text-[#11221A]">
              {isBn ? 'অপরিবর্তনীয় অ্যাক্টিভিটি লগ' : 'Immutable Audit Activity Logs'}
            </h3>
            <span className="text-xs text-[#455950] tabular-nums">{logs.length}</span>
          </div>
          <div className="overflow-x-auto">
            {logs.length === 0 ? (
              <p className="p-6 text-sm text-[#455950]">
                {isBn ? 'এখনও কোনো পরিবর্তনের লগ রেকর্ড হয়নি।' : 'No activity log entries recorded yet.'}
              </p>
            ) : (
              <table className="w-full min-w-[680px] border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#DCE5DF] bg-[#F6F9F7] text-left text-[#455950]">
                    <th className="py-3 px-4 font-semibold">{isBn ? 'সময়' : 'Timestamp'}</th>
                    <th className="py-3 px-4 font-semibold">{isBn ? 'ব্যবহারকারী' : 'Actor'}</th>
                    <th className="py-3 px-4 font-semibold">{isBn ? 'কাজ' : 'Action'}</th>
                    <th className="py-3 px-4 font-semibold">{isBn ? 'সংগ্রহ' : 'Target'}</th>
                    <th className="py-3 px-4 font-semibold">{isBn ? 'পূর্ববর্তী মান' : 'Previous'}</th>
                    <th className="py-3 px-4 font-semibold">{isBn ? 'নতুন মান' : 'Updated'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE5DF]">
                  {logs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4 tabular-nums text-[#455950] whitespace-nowrap">
                        {formatTimestamp(log.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-[#11221A] font-medium">
                        {log.actorName}
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#14532D] capitalize">
                        {log.action}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#455950]">
                        {log.targetCollection}
                      </td>
                      <td className="py-3 px-4 text-[#455950] max-w-[200px] truncate">
                        {log.previousValue || '—'}
                      </td>
                      <td className="py-3 px-4 text-[#11221A] max-w-[220px] truncate">
                        {log.updatedValue || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
