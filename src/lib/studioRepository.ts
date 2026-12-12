import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  AspectRatioOption,
  CameraMovement,
  DEFAULT_APP_SETTINGS,
  GenerationMode,
  GenerationStatus,
  normalizeEnumValue,
  QualityPreset,
  ReportStatus,
  STUDIO_LIMITS,
  VideoProviderType,
  VisualStyle,
  type AppSettings,
  type UserProfile,
  type UserReport,
  type VideoGeneration,
} from '../types/studio';

const BOOTSTRAP_ADMIN_EMAIL = 'f258064g@gmail.com';
const STUDIO_SETTINGS_DOC_ID = 'studio_config';

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return value;
  return null;
}

function mapUserProfile(id: string, data: DocumentData): UserProfile {
  return {
    id,
    userId: String(data.userId ?? id),
    displayName: String(data.displayName ?? 'Creator'),
    email: String(data.email ?? ''),
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : null,
    role: data.role === 'admin' ? 'admin' : 'creator',
    status: data.status === 'suspended' ? 'suspended' : 'active',
    preferredStyle: normalizeEnumValue(
      data.preferredStyle,
      Object.values(VisualStyle),
      VisualStyle.CINEMATIC
    ),
    preferredQuality: normalizeEnumValue(
      data.preferredQuality,
      Object.values(QualityPreset),
      QualityPreset.HIGH
    ),
    preferredAspectRatio: normalizeEnumValue(
      data.preferredAspectRatio,
      Object.values(AspectRatioOption),
      AspectRatioOption.RATIO_16_9
    ),
    totalGenerations: Number(data.totalGenerations ?? 0),
    totalPromptAssists: Number(data.totalPromptAssists ?? 0),
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapVideoGeneration(id: string, data: DocumentData): VideoGeneration {
  return {
    id,
    userId: String(data.userId ?? ''),
    userEmail: String(data.userEmail ?? ''),
    mode: normalizeEnumValue(
      data.mode,
      Object.values(GenerationMode),
      GenerationMode.TEXT_TO_VIDEO
    ),
    prompt: String(data.prompt ?? ''),
    enhancedPrompt: typeof data.enhancedPrompt === 'string' ? data.enhancedPrompt : null,
    motionInstruction: typeof data.motionInstruction === 'string' ? data.motionInstruction : null,
    sourceImagePreview: typeof data.sourceImagePreview === 'string' ? data.sourceImagePreview : null,
    durationSeconds: Number(data.durationSeconds ?? 5),
    aspectRatio: normalizeEnumValue(
      data.aspectRatio,
      Object.values(AspectRatioOption),
      AspectRatioOption.RATIO_16_9
    ),
    quality: normalizeEnumValue(
      data.quality,
      Object.values(QualityPreset),
      QualityPreset.HIGH
    ),
    cameraMovement: normalizeEnumValue(
      data.cameraMovement,
      Object.values(CameraMovement),
      CameraMovement.CINEMATIC_CAMERA
    ),
    visualStyle: normalizeEnumValue(
      data.visualStyle,
      Object.values(VisualStyle),
      VisualStyle.CINEMATIC
    ),
    motionIntensity: Number(data.motionIntensity ?? 65),
    providerName: String(data.providerName ?? 'Runway Gen-3 Turbo'),
    providerJobId: typeof data.providerJobId === 'string' ? data.providerJobId : null,
    status: normalizeEnumValue(
      data.status,
      Object.values(GenerationStatus),
      GenerationStatus.QUEUED
    ),
    progressPercent: Number(data.progressPercent ?? 0),
    videoUrl: typeof data.videoUrl === 'string' ? data.videoUrl : null,
    errorMessage: typeof data.errorMessage === 'string' ? data.errorMessage : null,
    parentGenerationId: typeof data.parentGenerationId === 'string' ? data.parentGenerationId : null,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapUserReport(id: string, data: DocumentData): UserReport {
  return {
    id,
    userId: String(data.userId ?? ''),
    userEmail: String(data.userEmail ?? ''),
    generationId: typeof data.generationId === 'string' ? data.generationId : null,
    category: String(data.category ?? 'Generation Failure'),
    description: String(data.description ?? ''),
    status: normalizeEnumValue(
      data.status,
      Object.values(ReportStatus),
      ReportStatus.OPEN
    ),
    adminNotes: typeof data.adminNotes === 'string' ? data.adminNotes : null,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
  };
}

function mapAppSettings(id: string, data: DocumentData): AppSettings {
  return {
    id,
    providerType: normalizeEnumValue(
      data.providerType,
      Object.values(VideoProviderType),
      VideoProviderType.RUNWAY
    ),
    apiEndpointUrl: String(data.apiEndpointUrl ?? ''),
    defaultQuality: normalizeEnumValue(
      data.defaultQuality,
      Object.values(QualityPreset),
      QualityPreset.HIGH
    ),
    maxDurationSeconds: Number(data.maxDurationSeconds ?? 15),
    promptAssistantEnabled:
      typeof data.promptAssistantEnabled === 'boolean' ? data.promptAssistantEnabled : true,
    maintenanceMode: typeof data.maintenanceMode === 'boolean' ? data.maintenanceMode : false,
    announcementBanner: String(data.announcementBanner ?? ''),
    updatedBy: String(data.updatedBy ?? ''),
    updatedAt: toDate(data.updatedAt),
  };
}

function requireAuthUid(): string {
  const uid = auth?.currentUser?.uid;
  if (!uid) {
    throw new Error('User must be signed in with Google before accessing Firestore.');
  }
  return uid;
}

function requireDb() {
  if (!db) {
    throw new Error('Firestore is not initialized.');
  }
  return db;
}

export async function ensureUserProfileExists(params: {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string | null;
}): Promise<void> {
  const firestore = requireDb();
  const path = `users/${params.uid}`;
  try {
    const activeUid = requireAuthUid();
    if (activeUid !== params.uid) {
      throw new Error('Signed-in user changed.');
    }
    const ref = doc(firestore, 'users', params.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const emailClean = (params.email || 'creator@franklinstudio.ai').slice(0, STUDIO_LIMITS.EMAIL_MAX);
      const fallbackName = emailClean.split('@')[0] || 'Creator';
      const payload: Record<string, unknown> = {
        userId: params.uid,
        displayName: (params.displayName.trim() || fallbackName).slice(0, STUDIO_LIMITS.DISPLAY_NAME_MAX),
        email: emailClean,
        role: 'creator',
        status: 'active',
        preferredStyle: VisualStyle.CINEMATIC,
        preferredQuality: QualityPreset.HIGH,
        preferredAspectRatio: AspectRatioOption.RATIO_16_9,
        totalGenerations: 0,
        totalPromptAssists: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (params.photoUrl && params.photoUrl.trim()) {
        payload.photoUrl = params.photoUrl.trim().slice(0, STUDIO_LIMITS.PHOTO_URL_MAX);
      }
      await setDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export function subscribeUserProfile(
  uid: string,
  onData: (profile: UserProfile | null) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const path = `users/${uid}`;
  return onSnapshot(
    doc(firestore, 'users', uid),
    (snap) => {
      onData(snap.exists() ? mapUserProfile(snap.id, snap.data()) : null);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeIsAdmin(
  uid: string,
  email: string | null,
  emailVerified: boolean,
  onData: (isAdmin: boolean) => void
): Unsubscribe {
  if (emailVerified && email === BOOTSTRAP_ADMIN_EMAIL) {
    onData(true);
    return () => {};
  }
  const firestore = requireDb();
  return onSnapshot(
    doc(firestore, 'admins', uid),
    (snap) => {
      onData(snap.exists());
    },
    () => {
      onData(false);
    }
  );
}

export function subscribeUserGenerations(
  uid: string,
  onData: (items: VideoGeneration[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const path = 'generations';
  const q = query(collection(firestore, path), where('userId', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapVideoGeneration(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeUserReports(
  uid: string,
  onData: (items: UserReport[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const path = 'reports';
  const q = query(collection(firestore, path), where('userId', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapUserReport(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeStudioSettings(
  onData: (settings: AppSettings) => void
): Unsubscribe {
  const firestore = requireDb();
  const ref = doc(firestore, 'app_settings', STUDIO_SETTINGS_DOC_ID);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        onData(mapAppSettings(snap.id, snap.data()));
      } else {
        onData(DEFAULT_APP_SETTINGS);
      }
    },
    () => {
      onData(DEFAULT_APP_SETTINGS);
    }
  );
}

export function subscribeAllUsers(
  onData: (users: UserProfile[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const path = 'users';
  const q = query(collection(firestore, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapUserProfile(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAllGenerations(
  onData: (items: VideoGeneration[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const path = 'generations';
  const q = query(collection(firestore, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapVideoGeneration(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeAllReports(
  onData: (items: UserReport[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const firestore = requireDb();
  const path = 'reports';
  const q = query(collection(firestore, path), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => mapUserReport(d.id, d.data()))
        .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createGenerationRecord(
  draft: Omit<VideoGeneration, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const firestore = requireDb();
  const uid = requireAuthUid();
  const cleanPrompt = draft.prompt.trim().slice(0, STUDIO_LIMITS.PROMPT_MAX);
  if (cleanPrompt.length < STUDIO_LIMITS.PROMPT_MIN) {
    throw new Error('Prompt must be at least 3 characters.');
  }

  const payload: Record<string, unknown> = {
    userId: uid,
    userEmail: (draft.userEmail || 'creator@studio').slice(0, STUDIO_LIMITS.EMAIL_MAX),
    mode: draft.mode,
    prompt: cleanPrompt,
    durationSeconds: draft.durationSeconds,
    aspectRatio: draft.aspectRatio,
    quality: draft.quality,
    cameraMovement: draft.cameraMovement,
    visualStyle: draft.visualStyle,
    motionIntensity: Math.max(1, Math.min(100, Math.round(draft.motionIntensity))),
    providerName: draft.providerName.slice(0, STUDIO_LIMITS.PROVIDER_NAME_MAX),
    status: draft.status,
    progressPercent: Math.max(0, Math.min(100, Math.round(draft.progressPercent))),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  if (draft.enhancedPrompt?.trim()) {
    payload.enhancedPrompt = draft.enhancedPrompt.trim().slice(0, STUDIO_LIMITS.ENHANCED_PROMPT_MAX);
  }
  if (draft.motionInstruction?.trim()) {
    payload.motionInstruction = draft.motionInstruction
      .trim()
      .slice(0, STUDIO_LIMITS.MOTION_INSTRUCTION_MAX);
  }
  if (draft.sourceImagePreview?.trim()) {
    payload.sourceImagePreview = draft.sourceImagePreview
      .trim()
      .slice(0, STUDIO_LIMITS.SOURCE_IMAGE_PREVIEW_MAX);
  }
  if (draft.parentGenerationId?.trim()) {
    payload.parentGenerationId = draft.parentGenerationId.trim().slice(0, 128);
  }

  let docPath = 'generations';
  try {
    const docRef = await addDoc(collection(firestore, 'generations'), payload);
    docPath = `generations/${docRef.id}`;

    // Best-effort increment on user profile
    try {
      await updateDoc(doc(firestore, 'users', uid), {
        totalGenerations: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch (counterErr) {
      console.warn('Failed to increment totalGenerations counter:', counterErr);
    }

    return docRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, docPath);
  }
}

export async function updateGenerationProgress(params: {
  generationId: string;
  status: GenerationStatus;
  progressPercent: number;
  providerJobId?: string | null;
  videoUrl?: string | null;
  errorMessage?: string | null;
}): Promise<void> {
  const firestore = requireDb();
  requireAuthUid();
  const docPath = `generations/${params.generationId}`;
  try {
    const updateMap: Record<string, unknown> = {
      status: params.status,
      progressPercent: Math.max(0, Math.min(100, Math.round(params.progressPercent))),
      updatedAt: serverTimestamp(),
    };
    if (params.providerJobId?.trim()) {
      updateMap.providerJobId = params.providerJobId
        .trim()
        .slice(0, STUDIO_LIMITS.PROVIDER_JOB_ID_MAX);
    }
    if (params.videoUrl?.trim()) {
      updateMap.videoUrl = params.videoUrl.trim().slice(0, STUDIO_LIMITS.VIDEO_URL_MAX);
    }
    if (params.errorMessage?.trim()) {
      updateMap.errorMessage = params.errorMessage
        .trim()
        .slice(0, STUDIO_LIMITS.ERROR_MESSAGE_MAX);
    }
    await updateDoc(doc(firestore, 'generations', params.generationId), updateMap);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function deleteGenerationRecord(generationId: string): Promise<void> {
  const firestore = requireDb();
  requireAuthUid();
  const docPath = `generations/${generationId}`;
  try {
    await deleteDoc(doc(firestore, 'generations', generationId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, docPath);
  }
}

export async function updateUserPreferences(params: {
  displayName: string;
  preferredStyle: VisualStyle;
  preferredQuality: QualityPreset;
  preferredAspectRatio: AspectRatioOption;
}): Promise<void> {
  const firestore = requireDb();
  const uid = requireAuthUid();
  const cleanName = params.displayName.trim().slice(0, STUDIO_LIMITS.DISPLAY_NAME_MAX);
  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }
  const docPath = `users/${uid}`;
  try {
    await updateDoc(doc(firestore, 'users', uid), {
      displayName: cleanName,
      preferredStyle: params.preferredStyle,
      preferredQuality: params.preferredQuality,
      preferredAspectRatio: params.preferredAspectRatio,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function incrementPromptAssistCount(): Promise<void> {
  const firestore = requireDb();
  const uid = auth?.currentUser?.uid;
  if (!uid) return;
  const docPath = `users/${uid}`;
  try {
    await updateDoc(doc(firestore, 'users', uid), {
      totalPromptAssists: increment(1),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function submitUserReport(params: {
  category: string;
  description: string;
  generationId?: string | null;
}): Promise<void> {
  const firestore = requireDb();
  const uid = requireAuthUid();
  const email = (auth?.currentUser?.email || 'creator@franklinstudio.ai').slice(
    0,
    STUDIO_LIMITS.EMAIL_MAX
  );
  const cleanDesc = params.description.trim().slice(0, STUDIO_LIMITS.REPORT_DESC_MAX);
  if (cleanDesc.length < STUDIO_LIMITS.REPORT_DESC_MIN) {
    throw new Error('Please provide at least 5 characters describing the issue.');
  }
  const payload: Record<string, unknown> = {
    userId: uid,
    userEmail: email,
    category: params.category.slice(0, STUDIO_LIMITS.REPORT_CATEGORY_MAX),
    description: cleanDesc,
    status: ReportStatus.OPEN,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.generationId?.trim()) {
    payload.generationId = params.generationId.trim().slice(0, 128);
  }
  try {
    await addDoc(collection(firestore, 'reports'), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'reports');
  }
}

export async function adminUpdateReport(params: {
  reportId: string;
  newStatus: ReportStatus;
  adminNotes: string;
}): Promise<void> {
  const firestore = requireDb();
  requireAuthUid();
  const docPath = `reports/${params.reportId}`;
  try {
    const payload: Record<string, unknown> = {
      status: params.newStatus,
      updatedAt: serverTimestamp(),
    };
    const notes = params.adminNotes.trim().slice(0, STUDIO_LIMITS.ADMIN_NOTES_MAX);
    if (notes) {
      payload.adminNotes = notes;
    }
    await updateDoc(doc(firestore, 'reports', params.reportId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function adminUpdateUserRoleAndStatus(params: {
  targetUserId: string;
  role: 'creator' | 'admin';
  status: 'active' | 'suspended';
  email: string;
}): Promise<void> {
  const firestore = requireDb();
  const adminUid = requireAuthUid();
  const docPath = `users/${params.targetUserId}`;
  try {
    await updateDoc(doc(firestore, 'users', params.targetUserId), {
      role: params.role,
      status: params.status,
      updatedAt: serverTimestamp(),
    });

    const adminRef = doc(firestore, 'admins', params.targetUserId);
    const existingAdmin = await getDoc(adminRef);
    if (params.role === 'admin') {
      if (!existingAdmin.exists()) {
        await setDoc(adminRef, {
          userId: params.targetUserId,
          email: params.email.slice(0, STUDIO_LIMITS.EMAIL_MAX),
          grantedBy: adminUid,
          createdAt: serverTimestamp(),
        });
      }
    } else if (existingAdmin.exists()) {
      await deleteDoc(adminRef);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, docPath);
  }
}

export async function adminSaveStudioSettings(settings: AppSettings): Promise<void> {
  const firestore = requireDb();
  const adminUid = requireAuthUid();
  const docPath = `app_settings/${STUDIO_SETTINGS_DOC_ID}`;
  try {
    const allowedDurations = [5, 8, 10, 15];
    const maxDurationSeconds = allowedDurations.includes(settings.maxDurationSeconds)
      ? settings.maxDurationSeconds
      : 15;
    await setDoc(doc(firestore, 'app_settings', STUDIO_SETTINGS_DOC_ID), {
      providerType: settings.providerType,
      apiEndpointUrl: settings.apiEndpointUrl.trim().slice(0, STUDIO_LIMITS.ENDPOINT_URL_MAX),
      defaultQuality: settings.defaultQuality,
      maxDurationSeconds,
      promptAssistantEnabled: settings.promptAssistantEnabled,
      maintenanceMode: settings.maintenanceMode,
      announcementBanner: settings.announcementBanner.trim().slice(0, STUDIO_LIMITS.ANNOUNCEMENT_MAX),
      updatedBy: adminUid.slice(0, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, docPath);
  }
}
