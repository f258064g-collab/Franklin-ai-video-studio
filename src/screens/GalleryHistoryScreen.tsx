import { useState } from 'react';
import {
  Copy,
  Download,
  Film,
  Flag,
  Loader2,
  Play,
  RefreshCw,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  GenerationStatusBadge,
  GradientPrimaryButton,
  ReportIssueDialog,
  StudioGlassCard,
  StudioVideoPreviewPlayer,
} from '../components/StudioComponents';
import {
  GENERATION_MODE_LABEL,
  GenerationMode,
  GenerationStatus,
  type VideoGeneration,
} from '../types/studio';

type GalleryFilter = 'ALL' | 'READY' | 'TEXT' | 'IMAGE' | 'ATTENTION';

const GALLERY_FILTERS: { id: GalleryFilter; label: string }[] = [
  { id: 'ALL', label: 'All' },
  { id: 'READY', label: 'Ready' },
  { id: 'TEXT', label: 'Text-to-Video' },
  { id: 'IMAGE', label: 'Image-to-Video' },
  { id: 'ATTENTION', label: 'Needs Setup / Failed' },
];

export function GalleryHistoryScreen({
  generations,
  isLoading,
  errorMessage,
  onNavigateToCreate,
  onOpenSettings,
  onReusePrompt,
  onRegenerate,
  onDownload,
  onDelete,
  onSubmitReport,
}: {
  generations: VideoGeneration[];
  isLoading: boolean;
  errorMessage: string | null;
  onNavigateToCreate: () => void;
  onOpenSettings: () => void;
  onReusePrompt: (gen: VideoGeneration) => void;
  onRegenerate: (
    gen: VideoGeneration,
    options?: { variationHint?: string; extend?: boolean }
  ) => void;
  onDownload: (videoUrl: string, titleHint: string) => void;
  onDelete: (generationId: string) => void;
  onSubmitReport: (category: string, description: string, generationId: string | null) => void;
}) {
  const [selectedFilter, setSelectedFilter] = useState<GalleryFilter>('ALL');
  const [previewItem, setPreviewItem] = useState<VideoGeneration | null>(null);
  const [reportTargetId, setReportTargetId] = useState<string | null>(null);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [emptyImgError, setEmptyImgError] = useState(false);

  const filtered = generations.filter((item) => {
    switch (selectedFilter) {
      case 'ALL':
        return true;
      case 'READY':
        return item.status === GenerationStatus.COMPLETED;
      case 'TEXT':
        return item.mode === GenerationMode.TEXT_TO_VIDEO;
      case 'IMAGE':
        return item.mode === GenerationMode.IMAGE_TO_VIDEO;
      case 'ATTENTION':
        return (
          item.status === GenerationStatus.FAILED ||
          item.status === GenerationStatus.CONFIG_REQUIRED
        );
    }
  });

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div>
        <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#F3F5FA]">
          Video Gallery &amp; History
        </h1>
        <p className="text-xs sm:text-sm text-[#A0AAC2]">
          Preview, download, remix, extend, or delete your private generations.
        </p>
      </div>

      {/* Filter Segmented Controls */}
      <div className="flex flex-wrap gap-2">
        {GALLERY_FILTERS.map((f) => {
          const active = selectedFilter === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setSelectedFilter(f.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                  : 'bg-[#131622] border-[#2A314A] text-[#A0AAC2] hover:text-white'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {isLoading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="w-8 h-8 text-[#38BDF8] animate-spin" />
        </div>
      ) : errorMessage ? (
        <StudioGlassCard>
          <p className="text-sm text-[#EF4444]">{errorMessage}</p>
        </StudioGlassCard>
      ) : filtered.length === 0 ? (
        <StudioGlassCard>
          <div className="py-6 flex flex-col items-center text-center gap-3">
            {!emptyImgError ? (
              <img
                src="/assets/img_empty_reel.jpg"
                alt="Empty gallery reel"
                referrerPolicy="no-referrer"
                onError={() => setEmptyImgError(true)}
                className="w-36 h-36 rounded-2xl object-cover"
              />
            ) : (
              <div className="w-36 h-36 rounded-2xl bg-[#1A1E2E] flex items-center justify-center">
                <Film className="w-10 h-10 text-[#38BDF8]" />
              </div>
            )}
            <h2 className="text-base font-semibold text-[#F3F5FA]">No videos in this view yet</h2>
            <p className="text-xs text-[#A0AAC2]">
              Generate your first cinematic clip in the Studio workspace.
            </p>
            <GradientPrimaryButton
              text="Open Studio Workspace"
              onClick={onNavigateToCreate}
              className="mt-1"
            />
          </div>
        </StudioGlassCard>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((gen) => (
            <StudioGlassCard key={gen.id} className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="font-mono-tabular text-[11px] text-[#38BDF8] truncate">
                  {GENERATION_MODE_LABEL[gen.mode]} · {gen.providerName}
                </div>
                <GenerationStatusBadge status={gen.status} />
              </div>

              <p className="text-sm font-medium text-[#F3F5FA] leading-relaxed line-clamp-3">
                {gen.prompt}
              </p>

              <div className="font-mono-tabular text-[11px] text-[#A0AAC2]">
                {gen.durationSeconds}s · {gen.aspectRatio} · {gen.quality} · {gen.visualStyle} ·{' '}
                {gen.cameraMovement} ({gen.motionIntensity}% motion)
              </div>

              {gen.errorMessage && (
                <div className="rounded-xl bg-[#1A1E2E] border border-[#2A314A] p-2.5 text-xs text-[#A0AAC2]">
                  {gen.errorMessage}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setPreviewItem(gen)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#38BDF8] text-xs font-medium text-[#F3F5FA] whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
                {gen.videoUrl && (
                  <>
                    <button
                      type="button"
                      onClick={() => onDownload(gen.videoUrl!, gen.prompt)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#38BDF8] text-xs font-medium text-[#38BDF8] whitespace-nowrap cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onRegenerate(gen, {
                          variationHint: 'seamless temporal extension',
                          extend: true,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#8B5CF6] text-xs font-medium text-[#F3F5FA] whitespace-nowrap cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Extend</span>
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => onReusePrompt(gen)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#8B5CF6] text-xs font-medium text-[#F3F5FA] whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Reuse Prompt</span>
                </button>
                <button
                  type="button"
                  onClick={() => onRegenerate(gen)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#8B5CF6] text-xs font-medium text-[#F3F5FA] whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Regenerate</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onRegenerate(gen, {
                      variationHint: 'similar visual theme with fresh composition',
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#8B5CF6] text-xs font-medium text-[#F3F5FA] whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Similar</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReportTargetId(gen.id);
                    setShowReportDialog(true);
                  }}
                  aria-label="Report issue"
                  className="p-2 rounded-lg text-[#A0AAC2] hover:text-white hover:bg-[#1A1E2E] cursor-pointer"
                >
                  <Flag className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(gen.id)}
                  aria-label="Delete generation"
                  className="p-2 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/15 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </StudioGlassCard>
          ))}
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-[#1A1E2E] border border-[#2A314A] p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-[#F3F5FA]">Video Preview</h3>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close preview"
                className="p-1.5 rounded-lg text-[#A0AAC2] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <StudioVideoPreviewPlayer
              generation={previewItem}
              isSubmitting={false}
              onOpenSettings={() => {
                setPreviewItem(null);
                onOpenSettings();
              }}
            />
            <p className="text-xs text-[#F3F5FA] leading-relaxed">{previewItem.prompt}</p>
            <div className="font-mono-tabular text-[11px] text-[#38BDF8]">
              {previewItem.durationSeconds}s · {previewItem.aspectRatio} · {previewItem.quality} ·{' '}
              {previewItem.visualStyle} · {previewItem.cameraMovement}
            </div>
            <div className="flex items-center justify-end gap-2">
              {previewItem.videoUrl && (
                <button
                  type="button"
                  onClick={() => onDownload(previewItem.videoUrl!, previewItem.prompt)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#38BDF8] hover:underline cursor-pointer"
                >
                  Download MP4
                </button>
              )}
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="px-4 py-2 rounded-xl bg-[#23283D] text-xs font-semibold text-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {showReportDialog && (
        <ReportIssueDialog
          generationId={reportTargetId}
          onClose={() => setShowReportDialog(false)}
          onSubmit={(cat, desc) => onSubmitReport(cat, desc, reportTargetId)}
        />
      )}
    </div>
  );
}
