export enum GenerationMode {
  TEXT_TO_VIDEO = 'TEXT_TO_VIDEO',
  IMAGE_TO_VIDEO = 'IMAGE_TO_VIDEO',
}

export const GENERATION_MODE_LABEL: Record<GenerationMode, string> = {
  [GenerationMode.TEXT_TO_VIDEO]: 'Text to Video',
  [GenerationMode.IMAGE_TO_VIDEO]: 'Image to Video',
};

export enum AspectRatioOption {
  RATIO_16_9 = '16:9',
  RATIO_9_16 = '9:16',
  RATIO_1_1 = '1:1',
}

export const ASPECT_RATIO_META: Record<
  AspectRatioOption,
  { label: string; cssAspect: string }
> = {
  [AspectRatioOption.RATIO_16_9]: { label: '16:9 Landscape', cssAspect: '16 / 9' },
  [AspectRatioOption.RATIO_9_16]: { label: '9:16 Vertical', cssAspect: '9 / 16' },
  [AspectRatioOption.RATIO_1_1]: { label: '1:1 Square', cssAspect: '1 / 1' },
};

export enum QualityPreset {
  STANDARD = 'Standard',
  HIGH = 'High',
  ULTRA = 'Ultra',
}

export const QUALITY_SPEC_LABEL: Record<QualityPreset, string> = {
  [QualityPreset.STANDARD]: '720p · 24fps',
  [QualityPreset.HIGH]: '1080p · 30fps',
  [QualityPreset.ULTRA]: '4K Master · 60fps',
};

export enum CameraMovement {
  STATIC = 'Static',
  ZOOM_IN = 'Zoom In',
  ZOOM_OUT = 'Zoom Out',
  PAN = 'Pan',
  TRACKING_SHOT = 'Tracking Shot',
  CINEMATIC_CAMERA = 'Cinematic Camera',
}

export enum VisualStyle {
  REALISTIC = 'Realistic',
  CINEMATIC = 'Cinematic',
  ANIMATION_3D = '3D Animation',
  CARTOON = 'Cartoon',
  DOCUMENTARY = 'Documentary',
  COMMERCIAL = 'Commercial',
}

export const VISUAL_STYLE_TAGLINE: Record<VisualStyle, string> = {
  [VisualStyle.REALISTIC]: 'Photoreal natural physics',
  [VisualStyle.CINEMATIC]: 'Anamorphic film grading',
  [VisualStyle.ANIMATION_3D]: 'Stylized CG render',
  [VisualStyle.CARTOON]: 'Expressive 2D cel motion',
  [VisualStyle.DOCUMENTARY]: 'Handheld authentic lens',
  [VisualStyle.COMMERCIAL]: 'Crisp studio product sheen',
};

export enum GenerationStatus {
  QUEUED = 'QUEUED',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  CONFIG_REQUIRED = 'CONFIG_REQUIRED',
}

export const GENERATION_STATUS_LABEL: Record<GenerationStatus, string> = {
  [GenerationStatus.QUEUED]: 'Queued',
  [GenerationStatus.PROCESSING]: 'Rendering',
  [GenerationStatus.COMPLETED]: 'Ready',
  [GenerationStatus.FAILED]: 'Failed',
  [GenerationStatus.CONFIG_REQUIRED]: 'Engine Setup Required',
};

export enum ReportStatus {
  OPEN = 'OPEN',
  IN_REVIEW = 'IN_REVIEW',
  RESOLVED = 'RESOLVED',
}

export const REPORT_STATUS_LABEL: Record<ReportStatus, string> = {
  [ReportStatus.OPEN]: 'Open',
  [ReportStatus.IN_REVIEW]: 'In Review',
  [ReportStatus.RESOLVED]: 'Resolved',
};

export enum VideoProviderType {
  RUNWAY = 'RUNWAY',
  KLING = 'KLING',
  CUSTOM_PROXY = 'CUSTOM_PROXY',
}

export const VIDEO_PROVIDER_NAME: Record<VideoProviderType, string> = {
  [VideoProviderType.RUNWAY]: 'Runway Gen-3 Turbo',
  [VideoProviderType.KLING]: 'Kling AI v1.6 Pro',
  [VideoProviderType.CUSTOM_PROXY]: 'Custom Studio Engine',
};

export const DURATION_OPTIONS = [5, 8, 10, 15] as const;

export interface UserProfile {
  id: string;
  userId: string;
  displayName: string;
  email: string;
  photoUrl?: string | null;
  role: 'creator' | 'admin';
  status: 'active' | 'suspended';
  preferredStyle: VisualStyle;
  preferredQuality: QualityPreset;
  preferredAspectRatio: AspectRatioOption;
  totalGenerations: number;
  totalPromptAssists: number;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface VideoGeneration {
  id: string;
  userId: string;
  userEmail: string;
  mode: GenerationMode;
  prompt: string;
  enhancedPrompt?: string | null;
  motionInstruction?: string | null;
  sourceImagePreview?: string | null;
  durationSeconds: number;
  aspectRatio: AspectRatioOption;
  quality: QualityPreset;
  cameraMovement: CameraMovement;
  visualStyle: VisualStyle;
  motionIntensity: number;
  providerName: string;
  providerJobId?: string | null;
  status: GenerationStatus;
  progressPercent: number;
  videoUrl?: string | null;
  errorMessage?: string | null;
  parentGenerationId?: string | null;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface UserReport {
  id: string;
  userId: string;
  userEmail: string;
  generationId?: string | null;
  category: string;
  description: string;
  status: ReportStatus;
  adminNotes?: string | null;
  createdAt?: Date | null;
  updatedAt?: Date | null;
}

export interface AppSettings {
  id: string;
  providerType: VideoProviderType;
  apiEndpointUrl: string;
  defaultQuality: QualityPreset;
  maxDurationSeconds: number;
  promptAssistantEnabled: boolean;
  maintenanceMode: boolean;
  announcementBanner: string;
  updatedBy: string;
  updatedAt?: Date | null;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  id: 'studio_config',
  providerType: VideoProviderType.RUNWAY,
  apiEndpointUrl: '',
  defaultQuality: QualityPreset.HIGH,
  maxDurationSeconds: 15,
  promptAssistantEnabled: true,
  maintenanceMode: false,
  announcementBanner: '',
  updatedBy: '',
  updatedAt: null,
};

export interface LocalProviderConfig {
  customEndpointOverride: string;
  apiToken: string;
  preferredProviderId: VideoProviderType;
}

export interface PromptEnhancementResult {
  enhancedPrompt: string;
  sceneDescription: string;
  subjectMovement: string;
  cameraDirection: string;
  lightingMood: string;
  environmentDetails: string;
  visualEffects: string;
  cinematicNotes: string;
  recommendedStyle: VisualStyle;
  recommendedCamera: CameraMovement;
  recommendedDuration: number;
}

export interface SelectedReferenceImage {
  id: string;
  name: string;
  dataUrl: string;
  mimeType: string;
  base64Data: string;
}

export interface PromptStarter {
  title: string;
  prompt: string;
  style: VisualStyle;
  camera: CameraMovement;
}

export const STUDIO_STARTERS: PromptStarter[] = [
  {
    title: 'Cyberpunk Tokyo Rain',
    prompt:
      'Sleek futuristic street in Shibuya at midnight during neon rain, wet asphalt reflections, holographic billboards, lone traveler with glowing umbrella',
    style: VisualStyle.CINEMATIC,
    camera: CameraMovement.TRACKING_SHOT,
  },
  {
    title: 'Luxury Watch Commercial',
    prompt:
      'Macro studio shot of a brushed titanium tourbillon timepiece rotating slowly through dramatic volumetric light beams and floating dust motes',
    style: VisualStyle.COMMERCIAL,
    camera: CameraMovement.ZOOM_IN,
  },
  {
    title: 'Alpine Documentary',
    prompt:
      'Golden hour drone glide over misty Dolomites ridge as clouds cascade through emerald pine valleys in crisp natural light',
    style: VisualStyle.DOCUMENTARY,
    camera: CameraMovement.PAN,
  },
  {
    title: 'Stylized 3D Mech',
    prompt:
      'Playful miniature ceramic robot tending a bioluminescent indoor greenhouse, soft subsurface scattering and warm rim lighting',
    style: VisualStyle.ANIMATION_3D,
    camera: CameraMovement.CINEMATIC_CAMERA,
  },
];

// Validation boundaries synchronized with firestore.rules & firebase-blueprint.json
export const STUDIO_LIMITS = {
  DISPLAY_NAME_MAX: 80,
  EMAIL_MAX: 160,
  PHOTO_URL_MAX: 500,
  PROMPT_MIN: 3,
  PROMPT_MAX: 2000,
  ENHANCED_PROMPT_MAX: 3000,
  MOTION_INSTRUCTION_MAX: 1000,
  SOURCE_IMAGE_PREVIEW_MAX: 1000,
  PROVIDER_NAME_MAX: 60,
  PROVIDER_JOB_ID_MAX: 128,
  VIDEO_URL_MAX: 1000,
  ERROR_MESSAGE_MAX: 600,
  REPORT_CATEGORY_MAX: 60,
  REPORT_DESC_MIN: 5,
  REPORT_DESC_MAX: 1000,
  ADMIN_NOTES_MAX: 500,
  ENDPOINT_URL_MAX: 300,
  ANNOUNCEMENT_MAX: 240,
} as const;

export function normalizeEnumValue<T extends string>(
  raw: unknown,
  validValues: readonly T[],
  fallback: T
): T {
  if (typeof raw === 'string' && (validValues as readonly string[]).includes(raw)) {
    return raw as T;
  }
  return fallback;
}
