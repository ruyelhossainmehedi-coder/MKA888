import {
  SAMPLE_GALLERY,
  SAMPLE_NOTICES,
  SAMPLE_RESULTS,
  SAMPLE_ROUTINES,
  SAMPLE_TEACHERS,
} from '../data/sampleData';
import {
  DEFAULT_SITE_CONTENT,
  getClassRoutineDoc,
  getPublishedStudentResult,
  getSiteContent,
  listAdmissionFormFields,
  listPublishedGallery,
  listPublishedNotices,
  listPublishedTeachers,
  submitAdmissionToFirestore,
} from './firestoreService';
import type {
  AdmissionFormData,
  AdmissionFormField,
  AdmissionPreviewReceipt,
  ClassRoutine,
  GalleryItem,
  GradeLevel,
  NoticeItem,
  ResultSearchQuery,
  SampleResultRecord,
  SectionId,
  SiteContent,
  TeacherProfile,
} from '../types/portal';

/**
 * Portal Data Service — Connected to Cloud Firestore
 * Reads live published records from Firestore first; falls back to clearly labeled
 * sample placeholders when a collection has no live published records yet.
 */

export async function fetchSiteContent(): Promise<SiteContent> {
  const live = await getSiteContent();
  return live ?? DEFAULT_SITE_CONTENT;
}

export async function fetchAdmissionFormFields(): Promise<AdmissionFormField[]> {
  const all = await listAdmissionFormFields();
  return all.filter((f) => f.enabled).sort((a, b) => a.order - b.order);
}

export async function fetchNotices(): Promise<NoticeItem[]> {
  try {
    const live = await listPublishedNotices();
    if (live.length > 0) {
      return live.map((n) => ({
        id: n.id,
        referenceCode: n.referenceCode,
        category: n.category,
        date: n.date,
        pinned: n.pinned,
        title: { en: n.titleEn, bn: n.titleBn },
        summary: { en: n.summaryEn, bn: n.summaryBn },
        body: [{ en: n.bodyEn, bn: n.bodyBn }],
        isSamplePlaceholder: true,
      }));
    }
  } catch {
    // Graceful fallback to sample placeholders if offline/empty
  }
  return SAMPLE_NOTICES;
}

export async function fetchClassRoutine(
  grade: GradeLevel,
  section: SectionId,
): Promise<ClassRoutine | undefined> {
  try {
    const live = await getClassRoutineDoc(grade, section);
    if (live && live.periods.length > 0) {
      const days: ClassRoutine['days'] = {
        Sunday: [],
        Monday: [],
        Tuesday: [],
        Wednesday: [],
        Thursday: [],
      };
      for (const p of live.periods) {
        if (days[p.day]) {
          days[p.day].push({
            periodNumber: p.periodNumber,
            timeRange: p.timeRange,
            subject: { en: p.subjectEn, bn: p.subjectBn },
            roomLabel: live.roomLabel,
            teacherLabel: p.teacherLabel,
            isBreak: p.isBreak,
          });
        }
      }
      return {
        id: live.id,
        grade: live.grade,
        section: live.section,
        academicYear: live.academicYear,
        classTeacherPlaceholder: { en: live.classTeacherEn, bn: live.classTeacherBn },
        roomPlaceholder: live.roomLabel,
        days,
        isSamplePlaceholder: true,
      };
    }
  } catch {
    // Fallback to sample routine
  }
  return SAMPLE_ROUTINES.find((item) => item.grade === grade && item.section === section);
}

export async function fetchLivePublishedTeachers(): Promise<TeacherProfile[]> {
  try {
    const live = await listPublishedTeachers();
    return live.map((t) => ({
      id: t.id,
      code: t.code,
      initials: t.initials,
      displayName: { en: t.displayNameEn || t.displayNameBn, bn: t.displayNameBn },
      roleTitle: { en: t.roleTitleEn || t.roleTitleBn, bn: t.roleTitleBn },
      photoUrl: t.photoUrl || undefined,
      bio: t.bioBn || t.bioEn ? { en: t.bioEn || t.bioBn || '', bn: t.bioBn || t.bioEn || '' } : undefined,
      assignedClasses: (t.assignedClasses ?? []).filter((c): c is GradeLevel =>
        ['1', '2', '3', '4', '5'].includes(c),
      ),
      teachingSubjects: t.teachingSubjects ?? [],
      qualificationPlaceholder: { en: t.qualificationEn, bn: t.qualificationBn },
      subjects:
        t.teachingSubjects && t.teachingSubjects.length > 0
          ? t.teachingSubjects.map((s) => ({ en: s, bn: s }))
          : [{ en: t.subjectsEn, bn: t.subjectsBn }].filter((s) => s.en || s.bn),
      officeHoursPlaceholder: { en: t.officeHoursEn, bn: t.officeHoursBn },
      emailPlaceholder: '',
      isSamplePlaceholder: false,
    }));
  } catch {
    return [];
  }
}

export async function fetchTeachers(): Promise<TeacherProfile[]> {
  const live = await fetchLivePublishedTeachers();
  if (live.length > 0) return live;
  return SAMPLE_TEACHERS;
}

export async function fetchGalleryItems(): Promise<GalleryItem[]> {
  try {
    const live = await listPublishedGallery();
    if (live.length > 0) {
      return live.map((g) => ({
        id: g.id,
        figureNumber: g.figureNumber,
        category: g.category,
        imageSrc: g.imageUrl,
        title: { en: g.titleEn, bn: g.titleBn },
        caption: { en: g.captionEn, bn: g.captionBn },
        alt: { en: g.titleEn, bn: g.titleBn },
        isIllustrativePlaceholder: false,
      }));
    }
  } catch {
    // Fallback to bundled illustrative images
  }
  return SAMPLE_GALLERY;
}

export async function searchSampleResult(
  query: ResultSearchQuery,
): Promise<SampleResultRecord | null> {
  // Check exact composite ID in Firestore for published results first (no public listing allowed)
  const live = await getPublishedStudentResult(query);
  if (live) {
    return {
      sampleRoll: live.rollNumber,
      registrationPlaceholder: live.id,
      examType: live.examType,
      academicYear: live.academicYear,
      grade: live.grade,
      section: live.section,
      studentLabel: { en: live.studentName, bn: live.studentName },
      groupLabel: { en: live.groupLabel, bn: live.groupLabel },
      totalMarks: live.totalMarks,
      gpaPlaceholder: live.gpa,
      statusLabel: {
        en:
          live.status === 'published'
            ? 'Official Published Result'
            : `Result Status: ${live.status}`,
        bn:
          live.status === 'published'
            ? 'আনুষ্ঠানিকভাবে প্রকাশিত ফলাফল'
            : `ফলাফলের অবস্থা: ${live.status}`,
      },
      subjects: live.subjects.map((s) => ({
        code: s.code,
        subject: { en: s.subjectEn, bn: s.subjectBn },
        sampleMarks: s.marks,
        sampleGrade: s.grade,
        samplePoint: s.point,
      })),
      isSamplePlaceholder: false,
      isPublished: live.status === 'published',
    };
  }

  // Fallback solely for clearly labeled sample demo codes (SAMPLE-101 / SAMPLE-102)
  const normalizedRoll = query.rollNumber.trim().toUpperCase();
  const match = SAMPLE_RESULTS.find(
    (row) =>
      row.sampleRoll === normalizedRoll &&
      row.grade === query.grade &&
      row.examType === query.examType &&
      row.academicYear === query.academicYear,
  );
  return match ?? null;
}

export async function createAdmissionPreview(
  payload: AdmissionFormData,
  explicitApplicationId?: string,
): Promise<AdmissionPreviewReceipt> {
  const { referenceCode, applicationId } = await submitAdmissionToFirestore(
    payload,
    explicitApplicationId,
  );
  return {
    applicationId,
    previewReference: referenceCode,
    submittedAt: new Date().toLocaleString('en-GB', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    applyingClass: payload.applyingClass,
    applicantName: (payload.applicantNameBn || payload.applicantNameEn || payload.applicantName).trim(),
    applicantNameBn: payload.applicantNameBn.trim(),
    applicantNameEn: payload.applicantNameEn.trim(),
    guardianName: (payload.guardianNameBn || payload.guardianNameEn || payload.guardianName).trim(),
    birthRegNo: payload.birthRegNo.trim(),
    status: 'pending',
    storedInDatabase: true,
    hasPhoto: Boolean(payload.photoPath || payload.photoUrl),
    hasDocument: Boolean(payload.documentPath || payload.documentUrl),
  };
}
