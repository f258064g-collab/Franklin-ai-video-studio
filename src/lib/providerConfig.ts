import {
  GenerationStatus,
  normalizeEnumValue,
  VIDEO_PROVIDER_NAME,
  VideoProviderType,
  type AppSettings,
  type CameraMovement,
  type GenerationMode,
  type LocalProviderConfig,
  type PromptEnhancementResult,
  type VisualStyle,
} from '../types/studio';

const STORAGE_KEY = 'franklin_studio_provider_prefs';

const DEFAULT_LOCAL_CONFIG: LocalProviderConfig = {
  customEndpointOverride: '',
  apiToken: '',
  preferredProviderId: VideoProviderType.RUNWAY,
};

export function loadLocalProviderConfig(): LocalProviderConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LOCAL_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LocalProviderConfig>;
    return {
      customEndpointOverride: typeof parsed.customEndpointOverride === 'string' ? parsed.customEndpointOverride : '',
      apiToken: typeof parsed.apiToken === 'string' ? parsed.apiToken : '',
      preferredProviderId: normalizeEnumValue(
        parsed.preferredProviderId,
        Object.values(VideoProviderType),
        VideoProviderType.RUNWAY
      ),
    };
  } catch {
    return DEFAULT_LOCAL_CONFIG;
  }
}

export function saveLocalProviderConfig(config: LocalProviderConfig): LocalProviderConfig {
  const next: LocalProviderConfig = {
    customEndpointOverride: config.customEndpointOverride.trim(),
    apiToken: config.apiToken.trim(),
    preferredProviderId: config.preferredProviderId,
  };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

export function resolveActiveProvider(
  studioSettings: AppSettings,
  localConfig: LocalProviderConfig
): {
  providerType: VideoProviderType;
  providerDisplayName: string;
  endpointBaseUrl: string;
} {
  const hasLocalOverride = Boolean(localConfig.customEndpointOverride.trim());
  const providerType = normalizeEnumValue(
    hasLocalOverride
      ? localConfig.preferredProviderId
      : studioSettings.providerType || localConfig.preferredProviderId,
    Object.values(VideoProviderType),
    VideoProviderType.RUNWAY
  );
  const endpointBaseUrl =
    localConfig.customEndpointOverride.trim() || studioSettings.apiEndpointUrl.trim();
  return {
    providerType,
    providerDisplayName: VIDEO_PROVIDER_NAME[providerType],
    endpointBaseUrl,
  };
}

export async function enhanceTextPrompt(params: {
  rawPrompt: string;
  style: VisualStyle;
  camera: CameraMovement;
  durationSeconds: number;
  aspectRatio: string;
  motionIntensity: number;
}): Promise<PromptEnhancementResult> {
  const res = await fetch('/api/prompt-assistant/text', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as PromptEnhancementResult & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Unable to enhance prompt right now.');
  }
  return data;
}

export async function enhanceImagePrompt(params: {
  imageBase64: string;
  mimeType: string;
  motionInstruction: string;
  style: VisualStyle;
  camera: CameraMovement;
  durationSeconds: number;
  motionIntensity: number;
}): Promise<PromptEnhancementResult> {
  const res = await fetch('/api/prompt-assistant/image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = (await res.json()) as PromptEnhancementResult & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Image analysis failed. Please try again.');
  }
  return data;
}

export type VideoSubmitOutcome =
  | {
      outcome: 'SUBMITTED';
      providerName: string;
      providerJobId: string;
      initialStatus: GenerationStatus;
      progressPercent: number;
      immediateVideoUrl: string | null;
    }
  | {
      outcome: 'CONFIG_REQUIRED';
      providerName: string;
      reason: string;
    }
  | {
      outcome: 'FAILED';
      providerName: string;
      errorMessage: string;
    };

export async function submitVideoGenerationJob(params: {
  studioSettings: AppSettings;
  localConfig: LocalProviderConfig;
  request: {
    mode: GenerationMode;
    prompt: string;
    motionInstruction?: string | null;
    referenceImagesBase64: string[];
    durationSeconds: number;
    aspectRatio: string;
    quality: string;
    cameraMovement: string;
    visualStyle: string;
    motionIntensity: number;
    extendFromVideoUrl?: string | null;
  };
}): Promise<VideoSubmitOutcome> {
  const resolved = resolveActiveProvider(params.studioSettings, params.localConfig);
  const res = await fetch('/api/videos/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      endpointBaseUrl: resolved.endpointBaseUrl,
      apiKey: params.localConfig.apiToken,
      providerType: resolved.providerType,
      providerDisplayName: resolved.providerDisplayName,
      request: params.request,
    }),
  });
  if (!res.ok) {
    return {
      outcome: 'FAILED',
      providerName: resolved.providerDisplayName,
      errorMessage: `Video service error (${res.status}).`,
    };
  }
  return (await res.json()) as VideoSubmitOutcome;
}

export async function pollVideoGenerationJob(params: {
  studioSettings: AppSettings;
  localConfig: LocalProviderConfig;
  jobId: string;
}): Promise<{
  status: GenerationStatus;
  progressPercent: number;
  videoUrl: string | null;
  errorMessage: string | null;
}> {
  const resolved = resolveActiveProvider(params.studioSettings, params.localConfig);
  const res = await fetch('/api/videos/poll', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      endpointBaseUrl: resolved.endpointBaseUrl,
      apiKey: params.localConfig.apiToken,
      jobId: params.jobId,
    }),
  });
  if (!res.ok) {
    return {
      status: GenerationStatus.FAILED,
      progressPercent: 0,
      videoUrl: null,
      errorMessage: `Status check failed (${res.status}).`,
    };
  }
  return (await res.json()) as {
    status: GenerationStatus;
    progressPercent: number;
    videoUrl: string | null;
    errorMessage: string | null;
  };
}
