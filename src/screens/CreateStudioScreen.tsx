import { useRef, type ChangeEvent } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  ImagePlus,
  Loader2,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import {
  GenerationStatusBadge,
  GradientPrimaryButton,
  StudioGlassCard,
  StudioVideoPreviewPlayer,
} from '../components/StudioComponents';
import {
  ASPECT_RATIO_META,
  AspectRatioOption,
  CameraMovement,
  DURATION_OPTIONS,
  GenerationMode,
  PromptEnhancementResult,
  QUALITY_SPEC_LABEL,
  QualityPreset,
  VISUAL_STYLE_TAGLINE,
  VisualStyle,
  type AppSettings,
  type SelectedReferenceImage,
  type VideoGeneration,
} from '../types/studio';

export interface StudioWorkspaceState {
  mode: GenerationMode;
  prompt: string;
  enhancedPromptApplied: string | null;
  motionInstruction: string;
  referenceImages: SelectedReferenceImage[];
  durationSeconds: number;
  aspectRatio: AspectRatioOption;
  quality: QualityPreset;
  cameraMovement: CameraMovement;
  visualStyle: VisualStyle;
  motionIntensity: number;
  showAdvancedSettings: boolean;
  isSubmitting: boolean;
  activePreviewGenerationId: string | null;
  bannerMessage: string | null;
  errorMessage: string | null;
}

export type PromptAssistState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; result: PromptEnhancementResult }
  | { status: 'error'; message: string };

async function resizeImageFileToJpeg(file: File, maxDim = 768): Promise<SelectedReferenceImage> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Unable to read selected image.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Unable to decode selected image.'));
    image.src = dataUrl;
  });

  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.drawImage(img, 0, 0, width, height);

  const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.82);
  const base64Data = compressedDataUrl.split(',')[1] ?? '';

  return {
    id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name,
    dataUrl: compressedDataUrl,
    mimeType: 'image/jpeg',
    base64Data,
  };
}

export function CreateStudioScreen({
  workspace,
  promptAssistState,
  studioSettings,
  generations,
  onUpdateWorkspace,
  onClearBanner,
  onAddReferenceImages,
  onRemoveReferenceImage,
  onRunPromptAssistant,
  onApplyEnhancedPrompt,
  onDismissPromptAssistant,
  onSubmitGeneration,
  onRegenerateItem,
  onDownloadVideo,
  onOpenSettings,
}: {
  workspace: StudioWorkspaceState;
  promptAssistState: PromptAssistState;
  studioSettings: AppSettings;
  generations: VideoGeneration[];
  onUpdateWorkspace: (patch: Partial<StudioWorkspaceState>) => void;
  onClearBanner: () => void;
  onAddReferenceImages: (images: SelectedReferenceImage[]) => void;
  onRemoveReferenceImage: (id: string) => void;
  onRunPromptAssistant: () => void;
  onApplyEnhancedPrompt: (result: PromptEnhancementResult) => void;
  onDismissPromptAssistant: () => void;
  onSubmitGeneration: () => void;
  onRegenerateItem: (
    item: VideoGeneration,
    options?: { variationHint?: string; extend?: boolean }
  ) => void;
  onDownloadVideo: (videoUrl: string, titleHint: string) => void;
  onOpenSettings: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeGeneration =
    generations.find((g) => g.id === workspace.activePreviewGenerationId) ?? null;
  const maxAllowed = Math.max(5, Math.min(15, studioSettings.maxDurationSeconds || 15));

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []).slice(0, 4);
    e.target.value = '';
    if (files.length === 0) return;
    try {
      const processed = await Promise.all(files.map((f) => resizeImageFileToJpeg(f)));
      onAddReferenceImages(processed);
    } catch (err) {
      onUpdateWorkspace({
        errorMessage:
          err instanceof Error ? err.message : 'Could not process selected reference images.',
      });
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#F3F5FA]">
            Creation Workspace
          </h1>
          <p className="text-xs sm:text-sm text-[#A0AAC2]">
            Direct realistic scenes &amp; motion choreography
          </p>
        </div>
        {activeGeneration && <GenerationStatusBadge status={activeGeneration.status} />}
      </div>

      {/* Mode Tabs */}
      <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#131622] border border-[#2A314A]">
        <button
          type="button"
          onClick={() =>
            onUpdateWorkspace({ mode: GenerationMode.TEXT_TO_VIDEO, errorMessage: null })
          }
          className={`py-2.5 px-4 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
            workspace.mode === GenerationMode.TEXT_TO_VIDEO
              ? 'bg-[#23283D] text-white'
              : 'text-[#A0AAC2] hover:text-white'
          }`}
        >
          Text-to-Video
        </button>
        <button
          type="button"
          onClick={() =>
            onUpdateWorkspace({ mode: GenerationMode.IMAGE_TO_VIDEO, errorMessage: null })
          }
          className={`py-2.5 px-4 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
            workspace.mode === GenerationMode.IMAGE_TO_VIDEO
              ? 'bg-[#23283D] text-white'
              : 'text-[#A0AAC2] hover:text-white'
          }`}
        >
          Image-to-Video
        </button>
      </div>

      {/* Video Preview Stage */}
      <StudioVideoPreviewPlayer
        generation={activeGeneration}
        isSubmitting={workspace.isSubmitting}
        onOpenSettings={onOpenSettings}
      />

      {/* Quick Post-Generation Actions */}
      {activeGeneration && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onRegenerateItem(activeGeneration)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2A314A] bg-[#131622] hover:border-[#8B5CF6]/60 text-xs font-medium text-[#F3F5FA] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Regenerate</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onRegenerateItem(activeGeneration, {
                variationHint: 'alternative camera angle and dynamic lighting variation',
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2A314A] bg-[#131622] hover:border-[#8B5CF6]/60 text-xs font-medium text-[#F3F5FA] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Alt Version</span>
          </button>
          {activeGeneration.videoUrl && (
            <>
              <button
                type="button"
                onClick={() =>
                  onRegenerateItem(activeGeneration, {
                    variationHint: 'seamless temporal continuation extending scene',
                    extend: true,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2A314A] bg-[#131622] hover:border-[#8B5CF6]/60 text-xs font-medium text-[#F3F5FA] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5" />
                <span>Extend</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  onDownloadVideo(activeGeneration.videoUrl!, activeGeneration.prompt)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2A314A] bg-[#131622] hover:border-[#38BDF8]/60 text-xs font-medium text-[#38BDF8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download</span>
              </button>
            </>
          )}
        </div>
      )}

      {/* Feedback / Error Banner */}
      {(workspace.bannerMessage || workspace.errorMessage) && (
        <div
          className={`rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 ${
            workspace.errorMessage
              ? 'bg-[#EF4444]/15 border-[#EF4444]/45 text-[#EF4444]'
              : 'bg-[#22C55E]/15 border-[#22C55E]/45 text-[#22C55E]'
          }`}
        >
          <p className="text-xs sm:text-sm leading-relaxed">
            {workspace.errorMessage ?? workspace.bannerMessage}
          </p>
          <button
            type="button"
            onClick={onClearBanner}
            aria-label="Dismiss message"
            className="p-1 rounded-lg text-[#A0AAC2] hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Image Upload Area (Image-to-Video mode) */}
      {workspace.mode === GenerationMode.IMAGE_TO_VIDEO && (
        <StudioGlassCard className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#F3F5FA]">
                Reference Frames ({workspace.referenceImages.length}/4)
              </h2>
              <p className="text-xs text-[#A0AAC2]">
                Subject identity &amp; appearance are preserved during animation.
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#2A314A] bg-[#1A1E2E] hover:border-[#8B5CF6] text-xs font-semibold text-[#F3F5FA] whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
            >
              <ImagePlus className="w-4 h-4 text-[#38BDF8]" />
              <span>Add Image</span>
            </button>
          </div>

          {workspace.referenceImages.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {workspace.referenceImages.map((img) => (
                <div
                  key={img.id}
                  className="relative w-22 h-22 rounded-xl overflow-hidden border border-[#2A314A]"
                >
                  <img
                    src={img.dataUrl}
                    alt={img.name || 'Reference frame'}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => onRemoveReferenceImage(img.id)}
                    aria-label="Remove reference image"
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#06070B]/80 text-white flex items-center justify-center hover:bg-[#EF4444] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="motion-instruction"
              className="block text-xs font-medium text-[#A0AAC2]"
            >
              How should this image animate?
            </label>
            <textarea
              id="motion-instruction"
              rows={2}
              value={workspace.motionInstruction}
              onChange={(e) =>
                onUpdateWorkspace({ motionInstruction: e.target.value, errorMessage: null })
              }
              placeholder="e.g., Gentle breeze in hair, subtle smile, slow dolly push-in, drifting fog"
              className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3.5 py-2.5 text-sm text-[#F3F5FA] placeholder-[#6C7693] focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>
        </StudioGlassCard>
      )}

      {/* Scene Prompt + AI Prompt Assistant */}
      <StudioGlassCard className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="scene-prompt" className="text-sm font-semibold text-[#F3F5FA]">
            {workspace.mode === GenerationMode.TEXT_TO_VIDEO
              ? 'Scene Prompt'
              : 'Scene Context & Style Prompt'}
          </label>
          <button
            type="button"
            onClick={onRunPromptAssistant}
            disabled={promptAssistState.status === 'loading'}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#38BDF8] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            {promptAssistState.status === 'loading' ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Directing...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>AI Prompt Assistant</span>
              </>
            )}
          </button>
        </div>

        <textarea
          id="scene-prompt"
          rows={4}
          value={workspace.prompt}
          onChange={(e) => onUpdateWorkspace({ prompt: e.target.value, errorMessage: null })}
          placeholder="Describe subjects, action, camera angle, lighting, and atmosphere..."
          className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3.5 py-2.5 text-sm text-[#F3F5FA] placeholder-[#6C7693] focus:outline-none focus:border-[#8B5CF6]"
        />

        {promptAssistState.status === 'error' && (
          <p className="text-xs text-[#EF4444]">{promptAssistState.message}</p>
        )}

        {promptAssistState.status === 'success' && (
          <div className="rounded-xl bg-[#1A1E2E] border border-[#38BDF8]/45 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#38BDF8]">AI Director Proposal</span>
              <span className="font-mono-tabular text-[11px] text-[#A0AAC2]">
                {promptAssistState.result.recommendedStyle} ·{' '}
                {promptAssistState.result.recommendedCamera} ·{' '}
                {promptAssistState.result.recommendedDuration}s
              </span>
            </div>
            <p className="text-xs text-[#F3F5FA] leading-relaxed">
              {promptAssistState.result.enhancedPrompt}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <DirectorDetail label="Scene" value={promptAssistState.result.sceneDescription} />
              <DirectorDetail
                label="Subject Motion"
                value={promptAssistState.result.subjectMovement}
              />
              <DirectorDetail label="Camera" value={promptAssistState.result.cameraDirection} />
              <DirectorDetail label="Lighting" value={promptAssistState.result.lightingMood} />
              <DirectorDetail
                label="Environment"
                value={promptAssistState.result.environmentDetails}
              />
              <DirectorDetail
                label="VFX & Grade"
                value={`${promptAssistState.result.visualEffects}${
                  promptAssistState.result.cinematicNotes
                    ? ` — ${promptAssistState.result.cinematicNotes}`
                    : ''
                }`}
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onDismissPromptAssistant}
                className="px-3.5 py-2 rounded-xl text-xs font-medium text-[#A0AAC2] hover:text-white cursor-pointer"
              >
                Dismiss
              </button>
              <GradientPrimaryButton
                text="Apply to Studio"
                onClick={() => onApplyEnhancedPrompt(promptAssistState.result)}
                className="h-10 px-4 text-xs"
              />
            </div>
          </div>
        )}
      </StudioGlassCard>

      {/* Duration, Aspect Ratio, Render Quality */}
      <StudioGlassCard className="space-y-4">
        <div className="space-y-2">
          <div className="text-sm font-semibold text-[#F3F5FA]">Duration</div>
          <div className="flex flex-wrap gap-2">
            {DURATION_OPTIONS.map((sec) => {
              const enabled = sec <= maxAllowed;
              const selected = workspace.durationSeconds === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  disabled={!enabled}
                  onClick={() => enabled && onUpdateWorkspace({ durationSeconds: sec })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors font-mono-tabular whitespace-nowrap ${
                    !enabled
                      ? 'bg-[#0D0F17] border-[#2A314A]/50 text-[#6C7693] cursor-not-allowed opacity-50'
                      : selected
                        ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white cursor-pointer'
                        : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2] hover:text-white cursor-pointer'
                  }`}
                >
                  {sec}s
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold text-[#F3F5FA]">Aspect Ratio</div>
          <div className="flex flex-wrap gap-2">
            {Object.values(AspectRatioOption).map((ratio) => {
              const selected = workspace.aspectRatio === ratio;
              return (
                <button
                  key={ratio}
                  type="button"
                  onClick={() => onUpdateWorkspace({ aspectRatio: ratio })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    selected
                      ? 'bg-[#3B82F6]/25 border-[#3B82F6] text-white'
                      : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2] hover:text-white'
                  }`}
                >
                  {ASPECT_RATIO_META[ratio].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-semibold text-[#F3F5FA]">Render Quality</div>
          <div className="flex flex-wrap gap-2">
            {Object.values(QualityPreset).map((q) => {
              const selected = workspace.quality === q;
              return (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateWorkspace({ quality: q })}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                    selected
                      ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                      : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2] hover:text-white'
                  }`}
                >
                  {q} ({QUALITY_SPEC_LABEL[q]})
                </button>
              );
            })}
          </div>
        </div>
      </StudioGlassCard>

      {/* Visual Style Selector */}
      <StudioGlassCard className="space-y-2.5">
        <div className="text-sm font-semibold text-[#F3F5FA]">Visual Style</div>
        <div className="flex flex-wrap gap-2">
          {Object.values(VisualStyle).map((style) => {
            const selected = workspace.visualStyle === style;
            return (
              <button
                key={style}
                type="button"
                onClick={() => onUpdateWorkspace({ visualStyle: style })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                  selected
                    ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                    : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2] hover:text-white'
                }`}
              >
                {style}
              </button>
            );
          })}
        </div>
        <p className="text-xs text-[#A0AAC2]">{VISUAL_STYLE_TAGLINE[workspace.visualStyle]}</p>
      </StudioGlassCard>

      {/* Advanced Camera & Motion */}
      <StudioGlassCard className="space-y-3">
        <button
          type="button"
          onClick={() =>
            onUpdateWorkspace({ showAdvancedSettings: !workspace.showAdvancedSettings })
          }
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-[#38BDF8]" />
            <div>
              <div className="text-sm font-semibold text-[#F3F5FA]">Advanced Camera &amp; Motion</div>
              <div className="font-mono-tabular text-[11px] text-[#A0AAC2]">
                {workspace.cameraMovement} · Motion {workspace.motionIntensity}%
              </div>
            </div>
          </div>
          {workspace.showAdvancedSettings ? (
            <ChevronUp className="w-4 h-4 text-[#A0AAC2]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#A0AAC2]" />
          )}
        </button>

        {workspace.showAdvancedSettings && (
          <div className="pt-3 border-t border-[#2A314A] space-y-4">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-[#F3F5FA]">Camera Movement</div>
              <div className="flex flex-wrap gap-2">
                {Object.values(CameraMovement).map((cam) => {
                  const selected = workspace.cameraMovement === cam;
                  return (
                    <button
                      key={cam}
                      type="button"
                      onClick={() => onUpdateWorkspace({ cameraMovement: cam })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                        selected
                          ? 'bg-[#3B82F6]/25 border-[#3B82F6] text-white'
                          : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2] hover:text-white'
                      }`}
                    >
                      {cam}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#F3F5FA]">Motion Intensity</span>
                <span className="font-mono-tabular font-semibold text-[#38BDF8]">
                  {workspace.motionIntensity}%
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={100}
                value={workspace.motionIntensity}
                onChange={(e) => onUpdateWorkspace({ motionIntensity: Number(e.target.value) })}
                className="w-full accent-[#8B5CF6] cursor-pointer"
              />
            </div>
          </div>
        )}
      </StudioGlassCard>

      {/* Primary Generate CTA */}
      <GradientPrimaryButton
        text={
          workspace.mode === GenerationMode.TEXT_TO_VIDEO
            ? 'Generate AI Video'
            : 'Animate Reference Image'
        }
        onClick={onSubmitGeneration}
        isLoading={workspace.isSubmitting}
        icon={<Film className="w-4 h-4" />}
        className="w-full"
      />
    </div>
  );
}

function DirectorDetail({ label, value }: { label: string; value: string }) {
  if (!value.trim()) return null;
  return (
    <div className="space-y-0.5">
      <div className="font-mono-tabular text-[10px] font-semibold tracking-wider text-[#38BDF8]">
        {label.toUpperCase()}
      </div>
      <div className="text-xs text-[#A0AAC2] leading-relaxed">{value}</div>
    </div>
  );
}
