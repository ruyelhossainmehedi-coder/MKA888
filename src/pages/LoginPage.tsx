import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Eye, EyeOff, Info, Lock, LogOut, RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  getMyStaffAccessRequest,
  submitStaffAccessRequest,
} from '../services/firestoreService';
import type { Language, StaffAccessRequest } from '../types/portal';
import { SchoolCrest } from '../components/SchoolCrest';
import { StaffDashboard } from '../components/StaffDashboard';

interface LoginPageProps {
  language: Language;
}

export function LoginPage({ language }: LoginPageProps) {
  const isBn = language === 'bn';
  const {
    user,
    authReady,
    accessStatus,
    signInWithGoogle,
    signInWithEmail,
    signOutUser,
    refreshStaffProfile,
  } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Pending access request state for newly signed-in Google accounts (no manual UID!)
  const [existingRequest, setExistingRequest] = useState<StaffAccessRequest | null>(null);
  const [loadingRequest, setLoadingRequest] = useState(false);
  const [reqFeedback, setReqFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [reqForm, setReqForm] = useState({
    officialNameBn: '',
    officialNameEn: '',
    designationBn: 'সহকারী শিক্ষক',
    requestedRole: 'teacher' as 'teacher' | 'clerk',
    note: '',
  });

  useEffect(() => {
    if (!user || accessStatus !== 'unauthorized') {
      setExistingRequest(null);
      return;
    }
    let active = true;
    setLoadingRequest(true);
    void getMyStaffAccessRequest(user.uid)
      .then((req) => {
        if (!active) return;
        setExistingRequest(req);
        if (req) {
          setReqForm({
            officialNameBn: req.officialNameBn,
            officialNameEn: req.officialNameEn,
            designationBn: req.designationBn,
            requestedRole: req.requestedRole,
            note: req.note,
          });
        }
      })
      .finally(() => {
        if (active) setLoadingRequest(false);
      });
    return () => {
      active = false;
    };
  }, [user, accessStatus]);

  if (!authReady || accessStatus === 'loading') {
    return (
      <div className="max-w-md mx-auto px-4 py-24 flex flex-col items-center justify-center text-center gap-4">
        <SchoolCrest className="w-16 h-16" />
        <div
          className="w-7 h-7 rounded-full border-2 border-[#DCE5DF] border-t-[#14532D] animate-spin"
          aria-hidden="true"
        />
        <p className="font-display text-base font-semibold text-[#11221A]">
          {isBn ? 'সেশন যাচাই করা হচ্ছে...' : 'Restoring your session...'}
        </p>
        <p className="text-xs text-[#455950]">
          {isBn
            ? 'মিছিরা খাতুন একাডেমী নিরাপদ প্রমাণীকরণ যাচাই করছে।'
            : 'Verifying your Mishira Khatun Academy access securely.'}
        </p>
      </div>
    );
  }

  if (accessStatus === 'authorized') {
    return <StaffDashboard language={language} />;
  }

  const handleSubmitRequest = async (e: FormEvent) => {
    e.preventDefault();
    setReqFeedback(null);
    if (!reqForm.officialNameBn.trim()) {
      setReqFeedback({
        type: 'err',
        text: isBn
          ? 'অনুগ্রহ করে আপনার অফিসিয়াল বাংলা নাম লিখুন (Gmail নাম থেকে স্বতন্ত্র)।'
          : 'Please enter your official Bengali name (separate from your Gmail name).',
      });
      return;
    }
    setSubmitting(true);
    try {
      await submitStaffAccessRequest(reqForm);
      const updated = user ? await getMyStaffAccessRequest(user.uid) : null;
      setExistingRequest(updated);
      setReqFeedback({
        type: 'ok',
        text: isBn
          ? 'আপনার আবেদন নিরাপদে জমা হয়েছে। প্রধান শিক্ষক / সুপার অ্যাডমিন অনুমোদন করলে প্রবেশাধিকার চালু হবে।'
          : 'Your access request has been submitted. The Headteacher / Super Admin must approve it before staff privileges are granted.',
      });
    } catch (err) {
      setReqFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to submit request.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (user && (accessStatus === 'unauthorized' || accessStatus === 'disabled' || accessStatus === 'deleted')) {
    return (
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <SchoolCrest className="w-12 h-12 shrink-0" />
            <div>
              <h1 className="font-display text-xl font-bold text-[#11221A]">
                {accessStatus === 'deleted'
                  ? isBn
                    ? 'অ্যাকাউন্টের প্রবেশাধিকার বাতিল করা হয়েছে'
                    : 'Account Access Removed'
                  : accessStatus === 'disabled'
                    ? isBn
                      ? 'অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে'
                      : 'Account Disabled'
                    : isBn
                      ? 'প্রধান শিক্ষকের অনুমোদন প্রয়োজন'
                      : 'Headteacher Approval Required'}
              </h1>
              <p className="text-xs text-[#455950]">{user.email}</p>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#455950]">
            {accessStatus === 'deleted'
              ? isBn
                ? 'এই স্টাফ অ্যাকাউন্টটির প্রবেশাধিকার সুপার অ্যাডমিন কর্তৃক বাতিল করা হয়েছে। পূর্ববর্তী প্রাতিষ্ঠানিক রেকর্ড সুরক্ষিত রয়েছে।'
                : 'This staff account has been removed from portal access by the Super Admin. Historical school records remain preserved.'
              : accessStatus === 'disabled'
                ? isBn
                  ? 'এই স্টাফ অ্যাকাউন্টটি প্রধান শিক্ষক / সুপার অ্যাডমিন কর্তৃক নিষ্ক্রিয় করা হয়েছে। প্রবেশাধিকার ফিরে পেতে কর্তৃপক্ষের সাথে যোগাযোগ করুন।'
                  : 'This staff account has been disabled by the Headteacher / Super Admin. Contact administration to restore access.'
                : isBn
                  ? 'নতুন Google অ্যাকাউন্ট স্বয়ংক্রিয়ভাবে কোনো স্টাফ অধিকার পায় না। অনুমোদনের জন্য নিচের ফর্মে আপনার অফিসিয়াল নাম ও পদবি দিয়ে আবেদন করুন — কোনো আইডি বা UID কপি করার প্রয়োজন নেই।'
                  : 'New Google accounts do not automatically receive staff access. Submit your official name and role below for Headteacher / Super Admin approval — no manual UID entry is required.'}
          </p>

          {accessStatus === 'unauthorized' && (
            <>
              {loadingRequest ? (
                <p className="text-xs text-[#455950]">
                  {isBn ? 'আবেদনের অবস্থা যাচাই হচ্ছে...' : 'Checking request status...'}
                </p>
              ) : existingRequest?.status === 'pending' ? (
                <div className="p-4 rounded-lg bg-[#EFF4F0] border border-[#14532D]/25 space-y-2 text-sm">
                  <div className="flex items-center gap-2 font-semibold text-[#14532D]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {isBn
                        ? 'আপনার আবেদন অনুমোদনের অপেক্ষায় রয়েছে'
                        : 'Your request is pending review'}
                    </span>
                  </div>
                  <p className="text-xs text-[#455950]">
                    {isBn ? 'অফিসিয়াল নাম:' : 'Official Name:'}{' '}
                    <strong className="text-[#11221A]">{existingRequest.officialNameBn}</strong> ·{' '}
                    {isBn ? 'পদবি:' : 'Designation:'} {existingRequest.designationBn} ·{' '}
                    {existingRequest.requestedRole === 'clerk'
                      ? isBn
                        ? 'কেরানি'
                        : 'Clerk'
                      : isBn
                        ? 'শিক্ষক'
                        : 'Teacher'}
                  </p>
                  <button
                    type="button"
                    onClick={() => void refreshStaffProfile()}
                    className="mt-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-[#DCE5DF] rounded-md text-[#14532D] hover:bg-[#F6F9F7] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{isBn ? 'অনুমোদনের অবস্থা যাচাই করুন' : 'Check Approval Status'}</span>
                  </button>
                </div>
              ) : existingRequest?.status === 'rejected' ? (
                <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {isBn
                    ? 'আপনার পূর্ববর্তী আবেদনটি অনুমোদিত হয়নি। প্রয়োজনে প্রধান শিক্ষকের সাথে যোগাযোগ করুন।'
                    : 'Your previous access request was not approved. Please contact the Headteacher / Super Admin.'}
                </div>
              ) : (
                <form onSubmit={handleSubmitRequest} className="space-y-3 pt-2 border-t border-[#DCE5DF]">
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'অফিসিয়াল বাংলা নাম *' : 'Official Bengali Name *'}
                    </label>
                    <input
                      required
                      value={reqForm.officialNameBn}
                      onChange={(e) => setReqForm((p) => ({ ...p, officialNameBn: e.target.value }))}
                      placeholder={isBn ? 'বিদ্যালয়ের নথিতে থাকা প্রকৃত নাম' : 'Official name (separate from Gmail)'}
                      className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#11221A] mb-1">
                        {isBn ? 'ইংরেজি নাম (ঐচ্ছিক)' : 'English Name (Optional)'}
                      </label>
                      <input
                        value={reqForm.officialNameEn}
                        onChange={(e) => setReqForm((p) => ({ ...p, officialNameEn: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#11221A] mb-1">
                        {isBn ? 'আবেদনকৃত ভূমিকা' : 'Requested Role'}
                      </label>
                      <select
                        value={reqForm.requestedRole}
                        onChange={(e) => {
                          const role = e.target.value as 'teacher' | 'clerk';
                          setReqForm((p) => ({
                            ...p,
                            requestedRole: role,
                            designationBn:
                              role === 'clerk' ? 'কেরানি / অফিস সহকারী' : 'সহকারী শিক্ষক',
                          }));
                        }}
                        className="w-full px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
                      >
                        <option value="teacher">{isBn ? 'শিক্ষক (Teacher)' : 'Teacher'}</option>
                        <option value="clerk">{isBn ? 'কেরানি (Clerk)' : 'Clerk'}</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'পদবি' : 'Designation'}
                    </label>
                    <input
                      value={reqForm.designationBn}
                      onChange={(e) => setReqForm((p) => ({ ...p, designationBn: e.target.value }))}
                      placeholder={isBn ? 'যেমন: সহকারী শিক্ষক / কেরানি' : 'e.g. Assistant Teacher / Clerk'}
                      className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#11221A] mb-1">
                      {isBn ? 'সংক্ষিপ্ত পরিচিতি বা বার্তা (ঐচ্ছিক)' : 'Note to Headteacher (Optional)'}
                    </label>
                    <textarea
                      rows={2}
                      value={reqForm.note}
                      onChange={(e) => setReqForm((p) => ({ ...p, note: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
                  >
                    {isBn ? 'অনুমোদনের জন্য আবেদন পাঠান' : 'Submit Access Request'}
                  </button>
                </form>
              )}

              {reqFeedback && (
                <p
                  role="status"
                  className={`p-3 rounded-lg border text-xs ${
                    reqFeedback.type === 'ok'
                      ? 'bg-[#EFF4F0] border-[#14532D]/30 text-[#14532D]'
                      : 'bg-red-50 border-red-200 text-red-800'
                  }`}
                >
                  {reqFeedback.text}
                </p>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg border border-[#DCE5DF] text-sm font-medium text-[#11221A] hover:bg-[#EFF4F0] cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>{isBn ? 'সাইন আউট করুন' : 'Sign Out'}</span>
          </button>
        </div>
      </div>
    );
  }

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isBn
            ? 'Google সাইন ইন সম্পন্ন হয়নি।'
            : 'Google sign-in could not be completed.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailSignIn = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!email.trim() || !password.trim()) {
      setErrorMsg(
        isBn
          ? 'ইমেইল এবং পাসওয়ার্ড উভয় ঘর পূরণ করুন।'
          : 'Please enter both an email address and password.',
      );
      return;
    }
    setSubmitting(true);
    try {
      await signInWithEmail(email, password);
      setPassword('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `${err.message} (Email/Password sign-in requires enabling the provider in Firebase Console.)`
          : 'Sign-in failed.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        {/* Left Informational Panel */}
        <div className="lg:col-span-5 bg-[#14532D] text-white rounded-xl p-8 flex flex-col justify-between gap-8">
          <div>
            <SchoolCrest className="w-12 h-12 mb-6" inverted />
            <p className="text-xs font-medium text-white/80">
              {isBn ? 'মিছিরা খাতুন একাডেমী · পোর্টাল' : 'Mishira Khatun Academy · Access'}
            </p>
            <h1 className="mt-2 font-display text-2xl sm:text-3xl font-bold leading-snug text-balance">
              {isBn ? 'শিক্ষক ও অ্যাডমিন পোর্টাল লগইন' : 'Teacher and Administrator Sign In'}
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/85">
              {isBn
                ? 'Firebase Authentication ও Cloud Firestore ভিত্তিক ভূমিকা-নিয়ন্ত্রিত (Super Admin, Teacher, Clerk) নিরাপদ লগইন ব্যবস্থা সক্রিয় রয়েছে।'
                : 'Connected to real Firebase Authentication with Firestore role-based access control for Super Admin, Teacher, and Clerk accounts.'}
            </p>
          </div>

          <div className="pt-6 border-t border-white/20 space-y-2 text-xs text-white/85">
            <div className="flex items-center gap-2 font-semibold text-white">
              <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{isBn ? 'নিরাপত্তা নীতিমালা' : 'No Public Registration'}</span>
            </div>
            <p className="leading-relaxed">
              {isBn
                ? 'পাবলিক শিক্ষক রেজিস্ট্রেশন সম্পূর্ণ বন্ধ। কেবল সুপার অ্যাডমিন স্টাফ অ্যাকাউন্ট অনুমোদন, ভূমিকা নির্ধারণ ও নিষ্ক্রিয় করতে পারবেন।'
                : 'Public registration is strictly closed. Only the Super Admin can authorize, assign roles to, and disable staff accounts.'}
            </p>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-10 flex flex-col justify-center gap-6">
          <div>
            <p className="text-xs font-medium text-[#14532D] mb-2">
              {isBn ? 'প্রাতিষ্ঠানিক প্রবেশাধিকার' : 'Authorized Staff Sign In'}
            </p>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleSignIn()}
              className="w-full py-3 px-4 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isBn ? 'Google অ্যাকাউন্ট দিয়ে সাইন ইন করুন' : 'Sign in with Google'}
            </button>
            <p className="mt-2 text-xs text-[#455950]">
              {isBn
                ? 'Google সাইন ইন AI Studio Starter Tier-এ সরাসরি প্রস্তুত।'
                : 'Recommended sign-in method configured automatically on the free Starter Tier.'}
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#455950]">
            <span className="flex-1 h-px bg-[#DCE5DF]" />
            <span>{isBn ? 'অথবা ইমেইল ও পাসওয়ার্ড' : 'or email & password'}</span>
            <span className="flex-1 h-px bg-[#DCE5DF]" />
          </div>

          <form onSubmit={handleEmailSignIn} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-email"
                className="block text-xs font-semibold text-[#11221A] mb-1.5"
              >
                {isBn ? 'প্রাতিষ্ঠানিক ইমেইল' : 'Institutional Email'}
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="staff@example.edu.bd"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-[#11221A] mb-1.5"
              >
                {isBn ? 'পাসওয়ার্ড' : 'Password'}
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-white border border-[#DCE5DF] rounded-lg focus:outline-none focus:border-[#14532D]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword
                      ? isBn
                        ? 'পাসওয়ার্ড লুকান'
                        : 'Hide password'
                      : isBn
                        ? 'পাসওয়ার্ড দেখুন'
                        : 'Show password'
                  }
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#455950] hover:text-[#11221A] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="p-3.5 rounded-lg border border-red-200 bg-red-50 flex items-start gap-2.5 text-xs sm:text-sm text-red-800"
              >
                <Info className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed break-words">{errorMsg}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-lg border border-[#14532D] text-[#14532D] text-sm font-medium hover:bg-[#EFF4F0] transition-colors disabled:opacity-60 cursor-pointer"
            >
              {isBn ? 'ইমেইল দিয়ে সাইন ইন করুন' : 'Sign In with Email'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
