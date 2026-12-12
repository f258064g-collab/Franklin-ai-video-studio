import { useState } from 'react';
import {
  Film,
  FolderOpen,
  Megaphone,
  Play,
  Settings,
  Sparkles,
  Video,
} from 'lucide-react';
import {
  FranklinStudioLogo,
  GenerationStatusBadge,
  GradientPrimaryButton,
  StudioGlassCard,
} from '../components/StudioComponents';
import {
  STUDIO_STARTERS,
  VIDEO_PROVIDER_NAME,
  VideoProviderType,
  GenerationStatus,
  type AppSettings,
  type LocalProviderConfig,
  type PromptStarter,
  type UserProfile,
  type VideoGeneration,
} from '../types/studio';

export function DashboardScreen({
  userProfile,
  studioSettings,
  localConfig,
  generations,
  onNavigateCreate,
  onNavigateGallery,
  onNavigateSettings,
  onUseStarter,
  onOpenGeneration,
}: {
  userProfile: UserProfile | null;
  studioSettings: AppSettings;
  localConfig: LocalProviderConfig;
  generations: VideoGeneration[];
  onNavigateCreate: () => void;
  onNavigateGallery: () => void;
  onNavigateSettings: () => void;
  onUseStarter: (starter: PromptStarter) => void;
  onOpenGeneration: (generation: VideoGeneration) => void;
}) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [emptyImgError, setEmptyImgError] = useState(false);

  const endpointConfigured =
    Boolean(localConfig.customEndpointOverride.trim()) ||
    Boolean(studioSettings.apiEndpointUrl.trim());
  const activeProvider =
    studioSettings.providerType || localConfig.preferredProviderId || VideoProviderType.RUNWAY;
  const activeProviderName = VIDEO_PROVIDER_NAME[activeProvider];
  const firstName = userProfile?.displayName?.split(' ')[0] || 'Director';

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Header row */}
      <div className="flex items-center justify-between gap-4">
        <FranklinStudioLogo compact />
        <button
          type="button"
          onClick={onNavigateSettings}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#A0AAC2] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Settings className="w-4 h-4" />
          <span>Studio Setup</span>
        </button>
      </div>

      {/* Announcement or maintenance banner */}
      {(studioSettings.announcementBanner.trim() || studioSettings.maintenanceMode) && (
        <div
          className={`rounded-2xl border px-4 py-3 flex items-center gap-3 ${
            studioSettings.maintenanceMode
              ? 'bg-[#F59E0B]/15 border-[#F59E0B]/45'
              : 'bg-[#38BDF8]/15 border-[#38BDF8]/45'
          }`}
        >
          <Megaphone
            className={`w-5 h-5 shrink-0 ${
              studioSettings.maintenanceMode ? 'text-[#F59E0B]' : 'text-[#38BDF8]'
            }`}
          />
          <p className="text-xs sm:text-sm text-[#F3F5FA]">
            {studioSettings.maintenanceMode
              ? 'Maintenance Mode Active: New renders are temporarily paused by studio admins.'
              : studioSettings.announcementBanner}
          </p>
        </div>
      )}

      {/* Hero Stage */}
      <div className="relative h-56 sm:h-64 rounded-[22px] overflow-hidden border border-[#2A314A] bg-[#0D0F17]">
        {!heroImgError ? (
          <img
            src="/assets/img_studio_hero.jpg"
            alt="Franklin AI Studio Hero"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1A1E2E] via-[#0D0F17] to-[#06070B]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#06070B]/95 via-[#06070B]/45 to-[#06070B]/20" />
        <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6 space-y-3">
          <div className="font-mono-tabular text-xs font-medium text-[#38BDF8]">
            Welcome back, {firstName}
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F3F5FA] text-balance">
            Create Cinema-Grade AI Video
          </h1>
          <GradientPrimaryButton
            text="Create Video"
            onClick={onNavigateCreate}
            icon={<Film className="w-4 h-4" />}
            className="w-full sm:w-auto sm:min-w-[220px]"
          />
        </div>
      </div>

      {/* Metric Tiles */}
      <div className="grid grid-cols-3 gap-3">
        <MetricTile label="Renders" value={String(generations.length)} accentClass="text-[#8B5CF6]" />
        <MetricTile
          label="AI Prompts"
          value={String(userProfile?.totalPromptAssists ?? 0)}
          accentClass="text-[#3B82F6]"
        />
        <MetricTile
          label="Engine"
          value={endpointConfigured ? 'Online' : 'Needs URL'}
          accentClass={endpointConfigured ? 'text-[#38BDF8]' : 'text-[#F59E0B]'}
        />
      </div>

      {/* Active Provider Status */}
      <StudioGlassCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-sm font-semibold text-[#F3F5FA]">
              Active Provider: {activeProviderName}
            </div>
            <p className="text-xs text-[#A0AAC2]">
              {endpointConfigured
                ? 'Connected to configured video API endpoint.'
                : 'AI Prompt Assistant is live. Add a video API URL in Studio Setup to dispatch live renders.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateSettings}
            className="text-xs font-semibold text-[#38BDF8] hover:underline whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            Configure
          </button>
        </div>
      </StudioGlassCard>

      {/* Director Prompt Starters */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="text-base font-semibold text-[#F3F5FA]">Director Prompt Starters</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {STUDIO_STARTERS.map((starter) => (
            <button
              key={starter.title}
              type="button"
              onClick={() => onUseStarter(starter)}
              className="text-left rounded-2xl bg-[#131622] border border-[#2A314A] hover:border-[#8B5CF6]/70 p-4 space-y-2 transition-colors cursor-pointer"
            >
              <div className="font-mono-tabular text-[11px] text-[#38BDF8] truncate">
                {starter.style} · {starter.camera}
              </div>
              <div className="text-sm font-semibold text-[#F3F5FA]">{starter.title}</div>
              <p className="text-xs text-[#A0AAC2] line-clamp-2 leading-relaxed">
                {starter.prompt}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Recent Generations */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-[#8B5CF6]" />
            <h2 className="text-base font-semibold text-[#F3F5FA]">Recent Generations</h2>
          </div>
          <button
            type="button"
            onClick={onNavigateGallery}
            className="text-xs font-semibold text-[#38BDF8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            View Gallery
          </button>
        </div>

        {generations.length === 0 ? (
          <StudioGlassCard>
            <div className="flex items-center gap-4">
              {!emptyImgError ? (
                <img
                  src="/assets/img_empty_reel.jpg"
                  alt="No generations yet"
                  referrerPolicy="no-referrer"
                  onError={() => setEmptyImgError(true)}
                  className="w-18 h-18 rounded-xl object-cover shrink-0"
                />
              ) : (
                <div className="w-18 h-18 rounded-xl bg-[#1A1E2E] flex items-center justify-center shrink-0">
                  <Film className="w-7 h-7 text-[#38BDF8]" />
                </div>
              )}
              <div className="space-y-1">
                <div className="text-sm font-semibold text-[#F3F5FA]">
                  Your cinema reel is ready
                </div>
                <p className="text-xs text-[#A0AAC2]">
                  Start with Text-to-Video or animate an image in the Studio workspace.
                </p>
              </div>
            </div>
          </StudioGlassCard>
        ) : (
          <div className="space-y-2.5">
            {generations.slice(0, 5).map((gen) => (
              <button
                key={gen.id}
                type="button"
                onClick={() => onOpenGeneration(gen)}
                className="w-full text-left rounded-2xl bg-[#131622] border border-[#2A314A] hover:border-[#8B5CF6]/60 p-3.5 flex items-center gap-3.5 transition-colors cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-[#1A1E2E] flex items-center justify-center shrink-0">
                  {gen.status === GenerationStatus.COMPLETED ? (
                    <Play className="w-5 h-5 text-[#38BDF8]" />
                  ) : (
                    <FolderOpen className="w-5 h-5 text-[#38BDF8]" />
                  )}
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="text-sm font-semibold text-[#F3F5FA] truncate">{gen.prompt}</div>
                  <div className="font-mono-tabular text-[11px] text-[#A0AAC2] truncate">
                    {gen.durationSeconds}s · {gen.aspectRatio} · {gen.visualStyle} · {gen.quality}
                  </div>
                </div>
                <GenerationStatusBadge status={gen.status} />
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function MetricTile({
  label,
  value,
  accentClass,
}: {
  label: string;
  value: string;
  accentClass: string;
}) {
  return (
    <div className="rounded-2xl bg-[#131622] border border-[#2A314A] p-3.5 sm:p-4 space-y-1">
      <div className="font-mono-tabular text-[11px] text-[#A0AAC2]">{label}</div>
      <div className={`font-display text-xl sm:text-2xl font-bold truncate font-mono-tabular ${accentClass}`}>
        {value}
      </div>
    </div>
  );
}
