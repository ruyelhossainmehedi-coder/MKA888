import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import {
  createGalleryItemDoc,
  DEFAULT_SITE_CONTENT,
  deleteGalleryItemDoc,
  getClassRoutineDoc,
  getSiteContent,
  listAllGalleryForStaff,
  saveClassRoutineDoc,
  saveSiteContent,
  uploadPublicAsset,
  type FirestoreGalleryItem,
  type FirestoreRoutinePeriod,
} from '../../services/firestoreService';
import {
  CLASS_OPTIONS,
  type GradeLevel,
  type Language,
  type SectionId,
  type SiteContent,
} from '../../types/portal';

interface ContentManagerTabProps {
  language: Language;
  canManageDirectory: boolean;
}

type SubTab = 'schoolInfo' | 'routines' | 'gallery';

export function ContentManagerTab({ language, canManageDirectory }: ContentManagerTabProps) {
  const isBn = language === 'bn';
  const [subTab, setSubTab] = useState<SubTab>('schoolInfo');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Public School Info & Homepage
  const [site, setSite] = useState<SiteContent>(DEFAULT_SITE_CONTENT);

  // Gallery
  const [gallery, setGallery] = useState<FirestoreGalleryItem[]>([]);
  const [galleryForm, setGalleryForm] = useState({
    figureNumber: 'FIG-01',
    category: 'campus' as FirestoreGalleryItem['category'],
    imageUrl: '',
    titleEn: '',
    titleBn: '',
    captionEn: '',
    captionBn: '',
  });

  // Gallery items are managed here; Teacher Profiles live in TeacherProfileTab.

  // Class Routines
  const [routineGrade, setRoutineGrade] = useState<GradeLevel>('1');
  const [routineSection, setRoutineSection] = useState<SectionId>('A');
  const [routineMeta, setRoutineMeta] = useState({
    academicYear: '2026',
    classTeacherEn: 'Class Teacher',
    classTeacherBn: 'শ্রেণি শিক্ষক',
    roomLabel: 'Room 101',
  });
  const [periods, setPeriods] = useState<FirestoreRoutinePeriod[]>([
    {
      day: 'Sunday',
      periodNumber: 1,
      timeRange: '09:00–09:40',
      subjectEn: 'Bangla',
      subjectBn: 'বাংলা',
      teacherLabel: 'Teacher',
      isBreak: false,
    },
  ]);

  const loadData = async (tab: SubTab) => {
    setFeedback(null);
    try {
      if (tab === 'schoolInfo') {
        const live = await getSiteContent();
        setSite(live ?? DEFAULT_SITE_CONTENT);
      } else if (tab === 'gallery') {
        setGallery(await listAllGalleryForStaff());
      } else if (tab === 'routines') {
        const live = await getClassRoutineDoc(routineGrade, routineSection);
        if (live) {
          setRoutineMeta({
            academicYear: live.academicYear,
            classTeacherEn: live.classTeacherEn,
            classTeacherBn: live.classTeacherBn,
            roomLabel: live.roomLabel,
          });
          setPeriods(live.periods);
        }
      }
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to load content.',
      });
    }
  };

  useEffect(() => {
    void loadData(subTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subTab, routineGrade, routineSection]);

  const handleAssetUpload = async (
    file: File | undefined,
    onDone: (url: string) => void,
    prefix: string,
  ) => {
    if (!file) return;
    setBusy(true);
    setFeedback(null);
    try {
      const url = await uploadPublicAsset(file, prefix);
      onDone(url);
      setFeedback({
        type: 'ok',
        text: isBn ? 'ফাইল সফলভাবে আপলোড হয়েছে।' : 'File uploaded to Firebase Storage.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? `${err.message} (Verify Firebase Storage is enabled and storage.rules deployed.)`
            : 'Upload failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSite = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await saveSiteContent(site);
      setFeedback({
        type: 'ok',
        text: isBn
          ? 'প্রতিষ্ঠানের তথ্য ও হোমপেজ কনটেন্ট সংরক্ষিত হয়েছে।'
          : 'Public institutional info & homepage content saved.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save site content.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRoutine = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await saveClassRoutineDoc({
        grade: routineGrade,
        section: routineSection,
        ...routineMeta,
        periods,
      });
      setFeedback({
        type: 'ok',
        text: isBn ? 'ক্লাস রুটিন সফলভাবে সংরক্ষিত হয়েছে।' : 'Class routine saved to Firestore.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save class routine.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAddGallery = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await createGalleryItemDoc({
        ...galleryForm,
        titleBn: galleryForm.titleBn || galleryForm.titleEn,
        published: true,
      });
      setGalleryForm({
        figureNumber: `FIG-0${gallery.length + 2}`,
        category: 'campus',
        imageUrl: '',
        titleEn: '',
        titleBn: '',
        captionEn: '',
        captionBn: '',
      });
      setFeedback({
        type: 'ok',
        text: isBn ? 'গ্যালারির ছবি যুক্ত হয়েছে।' : 'Gallery photo added.',
      });
      await loadData('gallery');
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save gallery photo.',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-1.5 p-1 bg-[#EFF4F0] rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('schoolInfo')}
          className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
            subTab === 'schoolInfo' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
          }`}
        >
          {isBn ? 'স্কুল তথ্য ও হোমপেজ' : 'School Info & Home'}
        </button>
        <button
          type="button"
          onClick={() => setSubTab('routines')}
          className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
            subTab === 'routines' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
          }`}
        >
          {isBn ? 'ক্লাস রুটিন' : 'Class Routines'}
        </button>
        {canManageDirectory && (
          <button
            type="button"
            onClick={() => setSubTab('gallery')}
            className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md cursor-pointer ${
              subTab === 'gallery' ? 'bg-white text-[#14532D] shadow-sm' : 'text-[#455950]'
            }`}
          >
            {isBn ? 'ফটো গ্যালারি' : 'Photo Gallery'}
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

      {/* SCHOOL INFO & HOMEPAGE */}
      {subTab === 'schoolInfo' && (
        <form
          onSubmit={handleSaveSite}
          className="bg-white border border-[#DCE5DF] rounded-xl p-6 sm:p-8 space-y-5"
        >
          <h3 className="font-display text-lg font-bold text-[#11221A]">
            {isBn ? 'প্রতিষ্ঠানের পরিচিতি, ইতিহাস ও হোমপেজ কনটেন্ট' : 'Public School Info & Homepage'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'হোমপেজ শিরোনাম (বাংলা)' : 'Hero Title (Bengali)'}
              </label>
              <input
                value={site.heroTitleBn}
                onChange={(e) => setSite((p) => ({ ...p, heroTitleBn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'হোমপেজ শিরোনাম (English)' : 'Hero Title (English)'}
              </label>
              <input
                value={site.heroTitleEn}
                onChange={(e) => setSite((p) => ({ ...p, heroTitleEn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'হোমপেজ বিবরণ (বাংলা)' : 'Hero Subtitle (Bengali)'}
              </label>
              <textarea
                rows={2}
                value={site.heroSubtitleBn}
                onChange={(e) => setSite((p) => ({ ...p, heroSubtitleBn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'হোমপেজ বিবরণ (English)' : 'Hero Subtitle (English)'}
              </label>
              <textarea
                rows={2}
                value={site.heroSubtitleEn}
                onChange={(e) => setSite((p) => ({ ...p, heroSubtitleEn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'লোগো URL বা আপলোড' : 'School Logo URL or Upload'}
              </label>
              <div className="flex gap-2">
                <input
                  value={site.logoUrl}
                  onChange={(e) => setSite((p) => ({ ...p, logoUrl: e.target.value }))}
                  placeholder="https://..."
                  className="flex-1 px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 border border-[#DCE5DF] rounded-lg text-xs cursor-pointer hover:bg-[#EFF4F0]">
                  <Upload className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      void handleAssetUpload(
                        e.target.files?.[0],
                        (url) => setSite((p) => ({ ...p, logoUrl: url })),
                        'logo',
                      )
                    }
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'ব্যানার ছবি URL বা আপলোড' : 'Hero Photo URL or Upload'}
              </label>
              <div className="flex gap-2">
                <input
                  value={site.heroImageUrl}
                  onChange={(e) => setSite((p) => ({ ...p, heroImageUrl: e.target.value }))}
                  placeholder="https://..."
                  className="flex-1 px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                />
                <label className="inline-flex items-center gap-1 px-3 py-2 border border-[#DCE5DF] rounded-lg text-xs cursor-pointer hover:bg-[#EFF4F0]">
                  <Upload className="w-3.5 h-3.5" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) =>
                      void handleAssetUpload(
                        e.target.files?.[0],
                        (url) => setSite((p) => ({ ...p, heroImageUrl: url })),
                        'hero',
                      )
                    }
                  />
                </label>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'প্রতিষ্ঠানের ইতিহাস (বাংলা)' : 'School History (Bengali)'}
              </label>
              <textarea
                rows={3}
                value={site.historyBn}
                onChange={(e) => setSite((p) => ({ ...p, historyBn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'প্রতিষ্ঠানের ইতিহাস (English)' : 'School History (English)'}
              </label>
              <textarea
                rows={3}
                value={site.historyEn}
                onChange={(e) => setSite((p) => ({ ...p, historyEn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'শিক্ষাগত লক্ষ্য (বাংলা)' : 'Educational Objectives (Bengali)'}
              </label>
              <textarea
                rows={2}
                value={site.objectivesBn}
                onChange={(e) => setSite((p) => ({ ...p, objectivesBn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'সুযোগ-সুবিধা (বাংলা)' : 'Facilities (Bengali)'}
              </label>
              <textarea
                rows={2}
                value={site.facilitiesBn}
                onChange={(e) => setSite((p) => ({ ...p, facilitiesBn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'অফিসিয়াল ঠিকানা (বাংলা)' : 'Official Address (Bengali)'}
              </label>
              <input
                value={site.addressBn}
                onChange={(e) => setSite((p) => ({ ...p, addressBn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#11221A] mb-1">
                {isBn ? 'স্থানীয় এলাকা / গ্রাম তথ্য (বাংলা)' : 'Village / Local Area Info (Bengali)'}
              </label>
              <input
                value={site.localAreaBn}
                onChange={(e) => setSite((p) => ({ ...p, localAreaBn: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-5 py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] disabled:opacity-60 cursor-pointer"
          >
            {isBn ? 'তথ্য সংরক্ষণ ও প্রকাশ করুন' : 'Save & Publish School Info'}
          </button>
        </form>
      )}

      {/* CLASS ROUTINES */}
      {subTab === 'routines' && (
        <form
          onSubmit={handleSaveRoutine}
          className="bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-4"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <select
              value={routineGrade}
              onChange={(e) => setRoutineGrade(e.target.value as GradeLevel)}
              className="px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
            >
              {CLASS_OPTIONS.map((cls) => (
                <option key={cls.value} value={cls.value}>{cls.label[language]}</option>
              ))}
            </select>
            <select
              value={routineSection}
              onChange={(e) => setRoutineSection(e.target.value as SectionId)}
              className="px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
            >
              <option value="A">{isBn ? 'শাখা ক (A)' : 'Section A'}</option>
              <option value="B">{isBn ? 'শাখা খ (B)' : 'Section B'}</option>
            </select>
            <input
              value={routineMeta.classTeacherBn}
              onChange={(e) => setRoutineMeta((p) => ({ ...p, classTeacherBn: e.target.value }))}
              className="px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              placeholder={isBn ? 'শ্রেণি শিক্ষক' : 'Class Teacher'}
            />
            <input
              value={routineMeta.roomLabel}
              onChange={(e) => setRoutineMeta((p) => ({ ...p, roomLabel: e.target.value }))}
              className="px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              placeholder="Room 101"
            />
          </div>

          <div className="space-y-2">
            {periods.map((per, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                <select
                  value={per.day}
                  onChange={(e) =>
                    setPeriods((p) =>
                      p.map((r, i) =>
                        i === idx ? { ...r, day: e.target.value as FirestoreRoutinePeriod['day'] } : r,
                      ),
                    )
                  }
                  className="col-span-3 sm:col-span-2 px-2 py-1.5 text-xs bg-white border border-[#DCE5DF] rounded"
                >
                  <option value="Sunday">Sunday</option>
                  <option value="Monday">Monday</option>
                  <option value="Tuesday">Tuesday</option>
                  <option value="Wednesday">Wednesday</option>
                  <option value="Thursday">Thursday</option>
                </select>
                <input
                  value={per.timeRange}
                  onChange={(e) =>
                    setPeriods((p) => p.map((r, i) => (i === idx ? { ...r, timeRange: e.target.value } : r)))
                  }
                  className="col-span-3 sm:col-span-2 px-2 py-1.5 text-xs border border-[#DCE5DF] rounded"
                  placeholder="09:00-09:40"
                />
                <input
                  value={per.subjectBn}
                  onChange={(e) =>
                    setPeriods((p) =>
                      p.map((r, i) => (i === idx ? { ...r, subjectBn: e.target.value, subjectEn: r.subjectEn || e.target.value } : r)),
                    )
                  }
                  className="col-span-3 px-2 py-1.5 text-xs border border-[#DCE5DF] rounded"
                  placeholder="বিষয়"
                />
                <input
                  value={per.teacherLabel}
                  onChange={(e) =>
                    setPeriods((p) => p.map((r, i) => (i === idx ? { ...r, teacherLabel: e.target.value } : r)))
                  }
                  className="col-span-2 sm:col-span-4 px-2 py-1.5 text-xs border border-[#DCE5DF] rounded"
                  placeholder="Teacher"
                />
                <button
                  type="button"
                  aria-label="Remove period"
                  onClick={() => setPeriods((p) => p.filter((_, i) => i !== idx))}
                  className="col-span-1 flex justify-center text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() =>
                setPeriods((p) => [
                  ...p,
                  {
                    day: 'Sunday',
                    periodNumber: p.length + 1,
                    timeRange: '09:45–10:25',
                    subjectEn: '',
                    subjectBn: '',
                    teacherLabel: '',
                    isBreak: false,
                  },
                ])
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#DCE5DF] rounded-lg hover:bg-[#EFF4F0] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isBn ? 'পিরিয়ড যোগ করুন' : 'Add Period'}</span>
            </button>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] cursor-pointer"
            >
              {isBn ? 'রুটিন সংরক্ষণ করুন' : 'Save Routine'}
            </button>
          </div>
        </form>
      )}

      {/* GALLERY */}
      {subTab === 'gallery' && canManageDirectory && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleAddGallery}
            className="lg:col-span-5 bg-white border border-[#DCE5DF] rounded-xl p-6 space-y-3 h-fit"
          >
            <h3 className="font-display text-lg font-bold text-[#11221A]">
              {isBn ? 'গ্যালারিতে ছবি যুক্ত করুন' : 'Add Gallery Photo'}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={galleryForm.figureNumber}
                onChange={(e) => setGalleryForm((p) => ({ ...p, figureNumber: e.target.value }))}
                className="px-3 py-2 text-sm font-mono border border-[#DCE5DF] rounded-lg"
                placeholder="FIG-01"
              />
              <select
                value={galleryForm.category}
                onChange={(e) =>
                  setGalleryForm((p) => ({
                    ...p,
                    category: e.target.value as FirestoreGalleryItem['category'],
                  }))
                }
                className="px-3 py-2 text-sm bg-white border border-[#DCE5DF] rounded-lg"
              >
                <option value="campus">Campus</option>
                <option value="academics">Academics</option>
                <option value="grounds">Grounds</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                required
                value={galleryForm.imageUrl}
                onChange={(e) => setGalleryForm((p) => ({ ...p, imageUrl: e.target.value }))}
                className="flex-1 px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
                placeholder="https://... or upload"
              />
              <label className="inline-flex items-center px-3 py-2 border border-[#DCE5DF] rounded-lg cursor-pointer hover:bg-[#EFF4F0]">
                <Upload className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) =>
                    void handleAssetUpload(
                      e.target.files?.[0],
                      (url) => setGalleryForm((p) => ({ ...p, imageUrl: url })),
                      'gallery',
                    )
                  }
                />
              </label>
            </div>
            <input
              required
              value={galleryForm.titleBn}
              onChange={(e) => setGalleryForm((p) => ({ ...p, titleBn: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              placeholder="শিরোনাম (বাংলা) *"
            />
            <input
              required
              value={galleryForm.titleEn}
              onChange={(e) => setGalleryForm((p) => ({ ...p, titleEn: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-[#DCE5DF] rounded-lg"
              placeholder="Title (English) *"
            />
            <button
              type="submit"
              disabled={busy}
              className="w-full py-2.5 rounded-lg bg-[#14532D] text-white text-sm font-medium hover:bg-[#0E3B20] cursor-pointer"
            >
              {isBn ? 'ছবি প্রকাশ করুন' : 'Publish Photo'}
            </button>
          </form>

          <div className="lg:col-span-7 bg-white border border-[#DCE5DF] rounded-xl divide-y divide-[#DCE5DF]">
            {gallery.length === 0 ? (
              <p className="p-6 text-sm text-[#455950]">
                {isBn ? 'Firestore গ্যালারিতে এখনও কোনো ছবি নেই।' : 'No live gallery photos yet.'}
              </p>
            ) : (
              gallery.map((g) => (
                <div key={g.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <img src={g.imageUrl} alt={g.titleEn} className="w-14 h-10 object-cover rounded border border-[#DCE5DF]" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#11221A] truncate">
                        {isBn ? g.titleBn : g.titleEn}
                      </p>
                      <p className="text-xs text-[#455950]">{g.figureNumber} · {g.category}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete photo"
                    onClick={async () => {
                      await deleteGalleryItemDoc(g.id);
                      await loadData('gallery');
                    }}
                    className="p-1.5 text-red-700 hover:bg-red-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
