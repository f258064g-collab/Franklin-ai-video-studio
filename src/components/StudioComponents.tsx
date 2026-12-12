import { useState, type ReactNode } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Film,
  Loader2,
  Settings2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ASPECT_RATIO_META,
  GENERATION_STATUS_LABEL,
  GenerationStatus,
  REPORT_STATUS_LABEL,
  ReportStatus,
  type VideoGeneration,
} from '../types/studio';

export function FranklinStudioLogo({ compact = false }: { compact?: boolean }) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="flex items-center gap-2.5 shrink-0">
      <div
        className={`${
          compact ? 'w-9 h-9' : 'w-11 h-11'
        } rounded-xl studio-accent-gradient p-0.5 border border-white/20 flex items-center justify-center overflow-hidden shrink-0`}
      >
        {!imgError ? (
          <img
            src="/assets/img_launcher_art.jpg"
            alt="Franklin AI Video Studio Logo"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover rounded-[10px]"
          />
        ) : (
          <Film className="w-5 h-5 text-white" />
        )}
      </div>
      <div className="min-w-0">
        <div
          className={`font-display font-bold tracking-tight text-[#F3F5FA] whitespace-nowrap ${
            compact ? 'text-sm' : 'text-lg'
          }`}
        >
          FRANKLIN AI
        </div>
        {!compact && (
          <div className="font-mono-tabular text-[10px] tracking-[0.18em] text-[#38BDF8] whitespace-nowrap">
            VIDEO STUDIO
          </div>
        )}
      </div>
    </div>
  );
}

export function GradientPrimaryButton({
  text,
  onClick,
  disabled = false,
  isLoading = false,
  icon,
  className = '',
  type = 'button',
}: {
  text: string;
  onClick?: () => void;
  disabled?: boolean;
  isLoading?: boolean;
  icon?: ReactNode;
  className?: string;
  type?: 'button' | 'submit';
}) {
  const isDisabled = disabled || isLoading;
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={isDisabled}
      className={`h-12 px-5 rounded-xl font-semibold text-sm text-white transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38BDF8] ${
        isDisabled
          ? 'bg-[#1A1E2E] text-[#A0AAC2] cursor-not-allowed opacity-70'
          : 'studio-accent-gradient cursor-pointer shadow-lg shadow-[#8B5CF6]/20'
      } ${className}`}
    >
      {isLoading ? (
        <Loader2 className="w-5 h-5 animate-spin" />
      ) : (
        <>
          {icon}
          <span>{text}</span>
        </>
      )}
    </button>
  );
}

export function StudioGlassCard({
  children,
  className = '',
  accentBorder = false,
}: {
  children: ReactNode;
  className?: string;
  accentBorder?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl bg-[#131622] border p-4 sm:p-5 ${
        accentBorder ? 'border-[#8B5CF6]/60' : 'border-[#2A314A]'
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function GenerationStatusBadge({ status }: { status: GenerationStatus }) {
  const label = GENERATION_STATUS_LABEL[status] ?? status;
  if (status === GenerationStatus.COMPLETED) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22C55E] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === GenerationStatus.PROCESSING || status === GenerationStatus.QUEUED) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] whitespace-nowrap shrink-0">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === GenerationStatus.CONFIG_REQUIRED) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B] whitespace-nowrap shrink-0">
        <Settings2 className="w-3.5 h-3.5" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EF4444] whitespace-nowrap shrink-0">
      <AlertCircle className="w-3.5 h-3.5" />
      <span>{label}</span>
    </span>
  );
}

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  const label = REPORT_STATUS_LABEL[status] ?? status;
  if (status === ReportStatus.RESOLVED) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22C55E] whitespace-nowrap shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>{label}</span>
      </span>
    );
  }
  if (status === ReportStatus.IN_REVIEW) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#38BDF8] whitespace-nowrap shrink-0">
        <Clock className="w-3.5 h-3.5" />
        <span>{label}</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F59E0B] whitespace-nowrap shrink-0">
      <AlertCircle className="w-3.5 h-3.5" />
      <span>{label}</span>
    </span>
  );
}

export function StudioVideoPreviewPlayer({
  generation,
  isSubmitting,
  onOpenSettings,
}: {
  generation: VideoGeneration | null;
  isSubmitting: boolean;
  onOpenSettings?: () => void;
}) {
  const ratioMeta = generation
    ? ASPECT_RATIO_META[generation.aspectRatio]
    : ASPECT_RATIO_META['16:9'];
  const status = generation?.status ?? null;
  const videoUrl = generation?.videoUrl;

  const hasReadyVideo = Boolean(videoUrl && status === GenerationStatus.COMPLETED);

  return (
    <div
      style={hasReadyVideo ? { aspectRatio: ratioMeta.cssAspect } : undefined}
      className={`w-full rounded-2xl bg-[#0D0F17] border border-[#2A314A] overflow-hidden flex items-center justify-center relative ${
        hasReadyVideo ? 'max-h-[460px]' : 'min-h-[220px] sm:min-h-[260px]'
      }`}
    >
      {hasReadyVideo ? (
        <video
          key={videoUrl!}
          src={videoUrl!}
          controls
          autoPlay
          loop
          playsInline
          className="w-full h-full object-contain bg-black"
        />
      ) : isSubmitting ||
        status === GenerationStatus.QUEUED ||
        status === GenerationStatus.PROCESSING ? (
        <div
          className="w-full min-h-[220px] sm:min-h-[260px] flex flex-col items-center justify-center gap-3 p-5 sm:p-6 text-center"
          style={{
            background:
              'radial-gradient(circle at center, rgba(139,92,246,0.22) 0%, rgba(59,130,246,0.12) 45%, #0D0F17 100%)',
          }}
        >
          <Loader2 className="w-10 h-10 text-[#38BDF8] animate-spin" />
          <div className="text-sm font-semibold text-[#F3F5FA]">
            {isSubmitting
              ? 'Dispatching to AI Video Engine...'
              : `${GENERATION_STATUS_LABEL[status!]} · ${generation?.progressPercent ?? 15}%`}
          </div>
          <div className="font-mono-tabular text-xs text-[#A0AAC2]">
            {generation?.providerName || 'Franklin Render Pipeline'}
          </div>
        </div>
      ) : status === GenerationStatus.CONFIG_REQUIRED ? (
        <div className="flex flex-col items-center justify-center gap-3 p-5 sm:p-6 text-center max-w-md">
          <Settings2 className="w-9 h-9 text-[#F59E0B]" />
          <h3 className="text-base font-semibold text-[#F3F5FA]">
            Live Video Engine Endpoint Required
          </h3>
          <p className="text-xs text-[#A0AAC2] leading-relaxed">
            {generation?.errorMessage ||
              'Configure a real video-generation backend URL in Settings or Admin Engine Config to render MP4 outputs.'}
          </p>
          {onOpenSettings && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="mt-1 px-4 py-2 rounded-xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 hover:bg-[#38BDF8]/20 text-xs font-semibold text-[#38BDF8] transition-colors cursor-pointer"
            >
              Configure Video Engine
            </button>
          )}
        </div>
      ) : status === GenerationStatus.FAILED ? (
        <div className="flex flex-col items-center justify-center gap-2.5 p-5 sm:p-6 text-center max-w-md">
          <AlertCircle className="w-9 h-9 text-[#EF4444]" />
          <h3 className="text-base font-semibold text-[#EF4444]">Generation Failed</h3>
          <p className="text-xs text-[#A0AAC2] leading-relaxed">
            {generation?.errorMessage || 'The video provider returned an error.'}
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 p-5 sm:p-6 text-center max-w-md">
          <div className="w-14 h-14 rounded-full bg-[#8B5CF6]/15 border border-[#8B5CF6]/40 flex items-center justify-center">
            <Film className="w-7 h-7 text-[#38BDF8]" />
          </div>
          <h3 className="text-base font-semibold text-[#F3F5FA]">Cinematic Preview Stage</h3>
          <p className="text-xs text-[#A0AAC2] leading-relaxed">
            Describe your scene or upload reference frames, enhance with AI Prompt Director, and
            render.
          </p>
        </div>
      )}
    </div>
  );
}

const REPORT_CATEGORIES = [
  'Generation Failure',
  'Quality Issue',
  'Content Safety',
  'API / Billing',
  'Feature Request',
] as const;

export function ReportIssueDialog({
  generationId,
  onClose,
  onSubmit,
}: {
  generationId: string | null;
  onClose: () => void;
  onSubmit: (category: string, description: string) => void;
}) {
  const [category, setCategory] = useState<string>(REPORT_CATEGORIES[0]);
  const [description, setDescription] = useState('');

  const canSubmit = description.trim().length >= 5;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-dialog-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#1A1E2E] border border-[#2A314A] p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#38BDF8]" />
            <h3 id="report-dialog-title" className="text-base font-semibold text-[#F3F5FA]">
              Report Studio Issue
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-[#A0AAC2] hover:text-white hover:bg-[#23283D] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {generationId && (
          <p className="font-mono-tabular text-xs text-[#A0AAC2]">
            Reference Job: {generationId}
          </p>
        )}

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#A0AAC2]" htmlFor="report-category">
            Category
          </label>
          <select
            id="report-category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3 py-2.5 text-sm text-[#F3F5FA] focus:outline-none focus:border-[#8B5CF6]"
          >
            {REPORT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-medium text-[#A0AAC2]" htmlFor="report-desc">
            Describe what happened
          </label>
          <textarea
            id="report-desc"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Share details about the render, prompt, or error..."
            className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3 py-2.5 text-sm text-[#F3F5FA] placeholder-[#6C7693] focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-sm font-medium text-[#A0AAC2] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => {
              if (!canSubmit) return;
              onSubmit(category, description.trim());
              onClose();
            }}
            className={`px-4 py-2 rounded-xl text-sm font-semibold text-white whitespace-nowrap shrink-0 ${
              canSubmit
                ? 'studio-accent-gradient cursor-pointer'
                : 'bg-[#23283D] text-[#6C7693] cursor-not-allowed'
            }`}
          >
            Submit Report
          </button>
        </div>
      </div>
    </div>
  );
}
