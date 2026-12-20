import { useEffect, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import {
  deleteAdmissionDoc,
  deleteAdmissionFormField,
  formatFriendlyFirestoreError,
  formatStorageError,
  getAdmissionFileBlobUrl,
  listAdmissionFormFields,
  listAdmissionHistory,
  listAdmissionsForStaff,
  saveAdmissionFormField,
  subscribeAdmissionsForStaff,
  updateAdmissionStatus,
  type AdmissionHistoryEvent,
  type FirestoreAdmission,
} from '../../services/firestoreService';
import {
  getClassLabel,
  type AdmissionFormField,
  type DynamicFieldType,
  type Language,
} from '../../types/portal';

interface AdmissionsManagerTabProps {
  language: Language;
  canApprove: boolean;
  isSuperAdmin: boolean;
}

export function AdmissionsManagerTab({
  language,
  canApprove,
  isSuperAdmin,
}: AdmissionsManagerTabProps) {
  const isBn = language === 'bn';
  const { user, role, staffProfile } = useAuth();
  const [subTab, setSubTab] = useState<'applications' | 'builder'>('applications');
  const [busy, setBusy] = useState(false);
  const [busyAppId, setBusyAppId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [admissions, setAdmissions] = useState<FirestoreAdmission[]>([]);
  const [fields, setFields] = useState<AdmissionFormField[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [historyMap, setHistoryMap] = useState<Record<string, AdmissionHistoryEvent[]>>({});

  const [fieldForm, setFieldForm] = useState<{
    id?: string;
    fieldKey: string;
    labelBn: string;
    labelEn: string;
    fieldType: DynamicFieldType;
    optionsText: string;
    required: boolean;
    enabled: boolean;
    order: number;
  }>({
    fieldKey: '',
    labelBn: '',
    labelEn: '',
    fieldType: 'text',
    optionsText: '',
    required: false,
    enabled: true,
    order: 1,
  });

  const actorInfo = {
    uid: user?.uid || '',
    name: staffProfile?.officialNameBn || staffProfile?.displayName || user?.email || 'Authorized Staff',
    role: role || 'staff',
  };

  const loadData = async () => {
    try {
      const [admList, fieldList] = await Promise.all([
        listAdmissionsForStaff(),
        listAdmissionFormFields(),
      ]);
      setAdmissions(admList);
      setFields(fieldList);
      setFieldForm((p) => ({ ...p, order: fieldList.length + 1 }));
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatFriendlyFirestoreError(err, isBn),
      });
    }
  };

  useEffect(() => {
    void loadData();
    const unsub = subscribeAdmissionsForStaff(
      (rows) => setAdmissions(rows),
      (err) =>
        setFeedback({
          type: 'err',
          text: formatFriendlyFirestoreError(err, isBn),
        }),
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStatusChange = async (
    app: FirestoreAdmission,
    nextStatus: FirestoreAdmission['status'],
    labelBn: string,
    labelEn: string,
  ) => {
    setBusyAppId(app.id);
    setFeedback(null);
    try {
      await updateAdmissionStatus(app.id, nextStatus, app.notes ?? '', actorInfo);
      setFeedback({
        type: 'ok',
        text: isBn
          ? `${app.referenceCode}: অবস্থা "${labelBn}" হিসেবে সংরক্ষিত হয়েছে।`
          : `${app.referenceCode}: Status updated to "${labelEn}".`,
      });
      if (expandedId === app.id) {
        const events = await listAdmissionHistory(app.id);
        setHistoryMap((prev) => ({ ...prev, [app.id]: events }));
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatFriendlyFirestoreError(err, isBn),
      });
    } finally {
      setBusyAppId(null);
    }
  };

  const handleDeleteApp = async (app: FirestoreAdmission) => {
    setBusyAppId(app.id);
    setFeedback(null);
    try {
      await deleteAdmissionDoc(app.id);
      setFeedback({
        type: 'ok',
        text: isBn ? `${app.referenceCode} আবেদনটি মুছে ফেলা হয়েছে।` : `Application ${app.referenceCode} deleted.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatFriendlyFirestoreError(err, isBn),
      });
    } finally {
      setBusyAppId(null);
    }
  };

  const handleToggleExpand = async (appId: string) => {
    if (expandedId === appId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(appId);
    const events = await listAdmissionHistory(appId);
    setHistoryMap((prev) => ({ ...prev, [appId]: events }));
  };

  const handleOpenSecureFile = async (storagePath?: string, fallbackUrl?: string) => {
    setFeedback(null);
    try {
      if (storagePath) {
        const blobUrl = await getAdmissionFileBlobUrl(storagePath);
        window.open(blobUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      if (fallbackUrl) {
        window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: formatStorageError(err, isBn),
      });
    }
  };

  const handleSaveField = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const options =
        fieldForm.fieldType === 'select'
          ? fieldForm.optionsText
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;
      await saveAdmissionFormField({
        id: fieldForm.id,
        fieldKey: fieldForm.fieldKey,
        labelBn: fieldForm.labelBn,
        labelEn: fieldForm.labelEn || fieldForm.labelBn,
        fieldType: fieldForm.fieldType,
        options,
        required: fieldForm.required,
        enabled: fieldForm.enabled,
        order: fieldForm.order,
      });
      setFieldForm({
        fieldKey: '',
        labelBn: '',
        labelEn: '',
        fieldType: 'text',
        optionsText: '',
        required: false,
        enabled: true,
        order: fields.length + 2,
      });
      setFeedback({
        type: 'ok',
        text: isBn
          ? 'কাস্টম ভর্তি ফিল্ড সংরক্ষিত হয়েছে (পুরোনো আবেদন অপরিবর্তিত থাকবে)।'
          : 'Dynamic form field saved (previous applications stay preserved).',
      });
      await loadData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save form field.',
      });
    } finally {
      setBusy(false);
    }
  };

  const moveField = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= fields.length) return;
    const current = fields[index];
    const swap = fields[targetIdx];
    await Promise.all([
      saveAdmissionFormField({ ...current, order: swap.order }),
      saveAdmissionFormField({ ...swap, order: current.order }),
    ]);
    await loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1.5 p-1 bg-[#EFF4F0] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('applications')}
          className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
            subTab === 'applications' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
          }`}
        >
          {isBn ? `ভর্তি আবেদনসমূহ (${admissions.length})` : `Applications (${admissions.length})`}
        </button>
        {canApprove && (
          <button
            type="button"
            onClick={() => setSubTab('builder')}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
              subTab === 'builder' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
            }`}
          >
            {isBn ? 'ডাইনামিক ফর্ম বিল্ডার' : 'Form Field Builder'}
          </button>
        )}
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

      {subTab === 'applications' && (
        <div className="bg-white border border-[#DCE5DF] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#DCE5DF] bg-[#F6F9F7]">
            <h3 className="font-display text-lg font-bold text-[#11221A]">
              {isBn ? 'গোপনীয় ভর্তি আবেদন তালিকা' : 'Private Admission Applications'}
            </h3>
          </div>
          <div className="divide-y divide-[#DCE5DF]">
            {admissions.length === 0 ? (
              <p className="p-6 text-sm text-[#455950]">
                {isBn ? 'কোনো ভর্তি আবেদন এখনও জমা পড়েনি।' : 'No admission applications yet.'}
              </p>
            ) : (
              admissions.map((app) => {
                const isExpanded = expandedId === app.id;
                const isRowBusy = busyAppId === app.id;
                const events = historyMap[app.id] || [];
                const displayStudentName =
                  app.applicantNameBn && app.applicantNameEn
                    ? `${app.applicantNameBn} / ${app.applicantNameEn}`
                    : app.applicantNameBn || app.applicantNameEn || app.applicantName;
                const displayGuardianName =
                  app.guardianNameBn && app.guardianNameEn
                    ? `${app.guardianNameBn} / ${app.guardianNameEn}`
                    : app.guardianNameBn || app.guardianNameEn || app.guardianName;
                return (
                  <div key={app.id} className="p-5 space-y-3">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-[#455950] tabular-nums">
                          {app.referenceCode} · {getClassLabel(app.applyingClass, language)} · v
                          {app.formVersion || 1} ·{' '}
                          <span className="text-[#14532D] font-sans font-semibold capitalize">
                            {app.status.replace('_', ' ')}
                          </span>
                        </p>
                        <p className="font-semibold text-[#11221A] mt-0.5">{displayStudentName}</p>
                        <p className="text-xs text-[#455950] mt-0.5">
                          {displayGuardianName} ({app.guardianRelation}) · {app.contactPhone}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleExpand(app.id)}
                          className="px-2.5 py-1 text-xs border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] cursor-pointer"
                        >
                          {isExpanded ? (isBn ? 'সংক্ষিপ্ত' : 'Hide') : isBn ? 'বিস্তারিত' : 'Details'}
                        </button>
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => void handleStatusChange(app, 'pending', 'অপেক্ষমাণ', 'Pending')}
                          className="px-2.5 py-1 text-xs border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] disabled:opacity-60 cursor-pointer"
                        >
                          {isBn ? 'অপেক্ষমাণ' : 'Pending'}
                        </button>
                        <button
                          type="button"
                          disabled={isRowBusy}
                          onClick={() => void handleStatusChange(app, 'under_review', 'পর্যালোচনায়', 'Under Review')}
                          className="px-2.5 py-1 text-xs border border-[#DCE5DF] rounded-md hover:bg-[#EFF4F0] disabled:opacity-60 cursor-pointer"
                        >
                          {isBn ? 'পর্যালোচনায়' : 'Review'}
                        </button>
                        {canApprove && (
                          <>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => void handleStatusChange(app, 'approved', 'অনুমোদিত', 'Approved')}
                              className="px-2.5 py-1 text-xs bg-[#14532D] text-white rounded-md disabled:opacity-60 cursor-pointer"
                            >
                              {isBn ? 'অনুমোদন' : 'Approve'}
                            </button>
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => void handleStatusChange(app, 'rejected', 'প্রত্যাখ্যাত', 'Rejected')}
                              className="px-2.5 py-1 text-xs border border-red-300 text-red-700 rounded-md hover:bg-red-50 disabled:opacity-60 cursor-pointer"
                            >
                              {isBn ? 'প্রত্যাখ্যান' : 'Reject'}
                            </button>
                          </>
                        )}
                        {isSuperAdmin && (
                          <button
                            type="button"
                            disabled={isRowBusy}
                            aria-label="Delete application"
                            onClick={() => void handleDeleteApp(app)}
                            className="p-1.5 text-red-700 hover:bg-red-50 rounded-md disabled:opacity-60 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
                      <div className="pt-3 border-t border-[#EFF4F0] space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-[#455950]">
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'শিক্ষার্থীর নাম (বাংলা):' : "Student's Name (Bn):"}</strong>{' '}
                            {app.applicantNameBn || app.applicantName || '—'}
                          </p>
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'শিক্ষার্থীর নাম (English):' : "Student's Name (En):"}</strong>{' '}
                            {app.applicantNameEn || '—'}
                          </p>
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'জন্ম তারিখ:' : 'DOB:'}</strong>{' '}
                            {app.dateOfBirth}
                          </p>
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'জন্মনিবন্ধন নম্বর:' : 'Birth Reg No:'}</strong>{' '}
                            <span className="font-mono tabular-nums">{app.birthRegNo || '—'}</span>
                          </p>
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'পিতার নাম (বাংলা):' : "Father's Name (Bn):"}</strong>{' '}
                            {app.fatherNameBn || app.fatherName || '—'}
                          </p>
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'পিতার নাম (English):' : "Father's Name (En):"}</strong>{' '}
                            {app.fatherNameEn || '—'}
                          </p>
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'মাতার নাম (বাংলা):' : "Mother's Name (Bn):"}</strong>{' '}
                            {app.motherNameBn || app.motherName || '—'}
                          </p>
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'মাতার নাম (English):' : "Mother's Name (En):"}</strong>{' '}
                            {app.motherNameEn || '—'}
                          </p>
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'পূর্ববর্তী বিদ্যালয়:' : 'Previous School:'}</strong>{' '}
                            {app.previousSchool || '—'}
                          </p>
                          <p>
                            <strong className="text-[#11221A]">{isBn ? 'ঠিকানা:' : 'Address:'}</strong>{' '}
                            {app.address ||
                              [app.village, app.ward, app.union, app.postOffice, app.upazila, app.district]
                                .filter(Boolean)
                                .join(', ') ||
                              '—'}
                          </p>
                          {(app.photoPath || app.photoUrl) && (
                            <p>
                              <button
                                type="button"
                                onClick={() => void handleOpenSecureFile(app.photoPath, app.photoUrl)}
                                className="inline-flex items-center gap-1 text-[#14532D] underline cursor-pointer"
                              >
                                <span>{isBn ? 'শিক্ষার্থীর ছবি দেখুন' : 'View Student Photo'}</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            </p>
                          )}
                          {(app.documentPath || app.documentUrl) && (
                            <p>
                              <button
                                type="button"
                                onClick={() => void handleOpenSecureFile(app.documentPath, app.documentUrl)}
                                className="inline-flex items-center gap-1 text-[#14532D] underline cursor-pointer"
                              >
                                <span>{isBn ? 'সংযুক্ত ডকুমেন্ট দেখুন' : 'View Document'}</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            </p>
                          )}
                          {app.customFields &&
                            Object.entries(app.customFields).map(([key, val]) => (
                              <p key={key}>
                                <strong className="text-[#11221A] font-mono">{key}:</strong> {val}
                              </p>
                            ))}
                          {app.reviewedByName && (
                            <p className="sm:col-span-2 lg:col-span-3 text-[#14532D]">
                              <strong>{isBn ? 'সর্বশেষ পর্যালোচনাকারী:' : 'Last Reviewed By:'}</strong>{' '}
                              {app.reviewedByName} ({app.reviewedByRole})
                            </p>
                          )}
                        </div>
                        {events.length > 0 && (
                          <div className="pt-2 border-t border-[#EFF4F0] space-y-1">
                            <p className="text-[11px] font-semibold text-[#11221A]">
                              {isBn ? 'অনুমোদন ও পরিবর্তনের ইতিহাস:' : 'Review & Approval History:'}
                            </p>
                            {events.map((ev) => (
                              <p key={ev.id} className="text-[11px] text-[#455950]">
                                <span className="font-medium text-[#14532D] capitalize">
                                  {ev.newStatus.replace('_', ' ')}
                                </span>{' '}
                                — {ev.actorName} ({ev.actorRole})
                              </p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {subTab === 'builder' && canApprove && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleSaveField}
            className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-3 h-fit"
          >
            <h3 className="font-display text-lg font-bold text-[#11221A]">
              {fieldForm.id
                ? isBn
                  ? 'ফিল্ড সম্পাদনা করুন'
                  : 'Edit Form Field'
                : isBn
                  ? 'নতুন ভর্তি ফিল্ড যোগ করুন'
                  : 'Add Dynamic Admission Field'}
            </h3>
            <p className="text-xs text-[#455950]">
              {isBn
                ? 'ফিল্ড পরিবর্তন বা মুছে ফেললেও পূর্বে জমাকৃত আবেদনের ডেটা সুরক্ষিত থাকে।'
                : 'Editing or removing fields never alters previously submitted applications.'}
            </p>
            <input
              required
              disabled={Boolean(fieldForm.id)}
              value={fieldForm.fieldKey}
              onChange={(e) => setFieldForm((p) => ({ ...p, fieldKey: e.target.value }))}
              className="w-full px-3 py-2 text-sm font-mono border border-[#DCE5DF] rounded-lg disabled:bg-[#EFF4F0]"
              placeholder="fieldKey (e.g. bloodGroup)"
            />
            <input
              required
              value={fieldForm.labelBn}
              onChange={(e) => setFieldForm((p) => ({ ...p, labelBn: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              placeholder="লেবেল (বাংলা) *"
            />
            <input
              required
              value={fieldForm.labelEn}
              onChange={(e) => setFieldForm((p) => ({ ...p, labelEn: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              placeholder="Label (English) *"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={fieldForm.fieldType}
                onChange={(e) =>
                  setFieldForm((p) => ({ ...p, fieldType: e.target.value as DynamicFieldType }))
                }
                className="px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
              >
                <option value="text">Text</option>
                <option value="textarea">Textarea</option>
                <option value="number">Number</option>
                <option value="date">Date</option>
                <option value="tel">Phone</option>
                <option value="email">Email</option>
                <option value="select">Dropdown Select</option>
              </select>
              <input
                type="number"
                value={fieldForm.order}
                onChange={(e) => setFieldForm((p) => ({ ...p, order: Number(e.target.value) || 1 }))}
                className="px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg tabular-nums"
                placeholder="Order"
              />
            </div>
            {fieldForm.fieldType === 'select' && (
              <input
                value={fieldForm.optionsText}
                onChange={(e) => setFieldForm((p) => ({ ...p, optionsText: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                placeholder="Options (comma separated, e.g. A+, B+, O+)"
              />
            )}
            <div className="flex items-center gap-5 text-xs text-[#11221A]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fieldForm.required}
                  onChange={(e) => setFieldForm((p) => ({ ...p, required: e.target.checked }))}
                />
                <span>{isBn ? 'বাধ্যতামূলক' : 'Required'}</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fieldForm.enabled}
                  onChange={(e) => setFieldForm((p) => ({ ...p, enabled: e.target.checked }))}
                />
                <span>{isBn ? 'সক্রিয়' : 'Enabled'}</span>
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{fieldForm.id ? (isBn ? 'আপডেট' : 'Update') : isBn ? 'ফিল্ড যোগ করুন' : 'Add Field'}</span>
              </button>
              {fieldForm.id && (
                <button
                  type="button"
                  onClick={() =>
                    setFieldForm({
                      fieldKey: '',
                      labelBn: '',
                      labelEn: '',
                      fieldType: 'text',
                      optionsText: '',
                      required: false,
                      enabled: true,
                      order: fields.length + 1,
                    })
                  }
                  className="px-4 py-2 rounded-lg border border-[#DCE5DF] text-xs cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-xl divide-y divide-[#DCE5DF]">
            <div className="px-6 py-4 bg-[#F6F9F7] border-b border-[#DCE5DF]">
              <h3 className="font-display text-lg font-bold text-[#11221A]">
                {isBn ? 'কাস্টম ফিল্ডসমূহ' : 'Configured Custom Fields'}
              </h3>
            </div>
            {fields.length === 0 ? (
              <p className="p-6 text-sm text-[#455950]">
                {isBn ? 'এখনও কোনো অতিরিক্ত কাস্টম ফিল্ড যোগ করা হয়নি।' : 'No custom fields configured yet.'}
              </p>
            ) : (
              fields.map((f, idx) => (
                <div key={f.id} className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-sm text-[#11221A]">
                      {isBn ? f.labelBn : f.labelEn}{' '}
                      <span className="font-mono text-[11px] font-normal text-[#455950]">
                        ({f.fieldKey})
                      </span>
                    </p>
                    <p className="text-xs text-[#455950]">
                      {f.fieldType} · {f.required ? (isBn ? 'বাধ্যতামূলক' : 'Required') : isBn ? 'ঐচ্ছিক' : 'Optional'} ·{' '}
                      <span className={f.enabled ? 'text-[#14532D]' : 'text-red-700'}>
                        {f.enabled ? (isBn ? 'সক্রিয়' : 'Enabled') : isBn ? 'নিষ্ক্রিয়' : 'Disabled'}
                      </span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label="Move up"
                      onClick={() => void moveField(idx, -1)}
                      className="p-1.5 text-[#455950] hover:bg-[#EFF4F0] rounded cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move down"
                      onClick={() => void moveField(idx, 1)}
                      className="p-1.5 text-[#455950] hover:bg-[#EFF4F0] rounded cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setFieldForm({
                          id: f.id,
                          fieldKey: f.fieldKey,
                          labelBn: f.labelBn,
                          labelEn: f.labelEn,
                          fieldType: f.fieldType,
                          optionsText: (f.options || []).join(', '),
                          required: f.required,
                          enabled: f.enabled,
                          order: f.order,
                        })
                      }
                      className="px-2 py-1 text-xs border border-[#DCE5DF] rounded hover:bg-[#EFF4F0] cursor-pointer"
                    >
                      {isBn ? 'সম্পাদনা' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      aria-label="Delete field"
                      onClick={async () => {
                        await deleteAdmissionFormField(f.id);
                        await loadData();
                      }}
                      className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
