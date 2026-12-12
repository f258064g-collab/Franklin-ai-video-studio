import { useEffect, useState } from 'react';
import {
  Bug,
  Check,
  Copy,
  Link2,
  LogOut,
  Save,
  Server,
  Shield,
  User,
} from 'lucide-react';
import {
  GradientPrimaryButton,
  ReportIssueDialog,
  ReportStatusBadge,
  StudioGlassCard,
} from '../components/StudioComponents';
import {
  AspectRatioOption,
  QualityPreset,
  VIDEO_PROVIDER_NAME,
  VideoProviderType,
  VisualStyle,
  type AppSettings,
  type LocalProviderConfig,
  type UserProfile,
  type UserReport,
} from '../types/studio';

export function ProfileSettingsScreen({
  userProfile,
  currentUserEmail,
  currentUserName,
  currentUserPhotoUrl,
  isAdmin,
  studioSettings,
  localConfig,
  reports,
  onSavePreferences,
  onSaveLocalProviderConfig,
  onSubmitReport,
  onOpenAdminDashboard,
  onSignOut,
}: {
  userProfile: UserProfile | null;
  currentUserEmail: string;
  currentUserName: string;
  currentUserPhotoUrl: string | null;
  isAdmin: boolean;
  studioSettings: AppSettings;
  localConfig: LocalProviderConfig;
  reports: UserReport[];
  onSavePreferences: (params: {
    displayName: string;
    preferredStyle: VisualStyle;
    preferredQuality: QualityPreset;
    preferredAspectRatio: AspectRatioOption;
  }) => void;
  onSaveLocalProviderConfig: (config: LocalProviderConfig) => void;
  onSubmitReport: (category: string, description: string) => void;
  onOpenAdminDashboard: () => void;
  onSignOut: () => void;
}) {
  const [displayName, setDisplayName] = useState(
    userProfile?.displayName || currentUserName || 'Creator'
  );
  const [preferredStyle, setPreferredStyle] = useState<VisualStyle>(
    userProfile?.preferredStyle ?? VisualStyle.CINEMATIC
  );
  const [preferredQuality, setPreferredQuality] = useState<QualityPreset>(
    userProfile?.preferredQuality ?? QualityPreset.HIGH
  );
  const [preferredAspect, setPreferredAspect] = useState<AspectRatioOption>(
    userProfile?.preferredAspectRatio ?? AspectRatioOption.RATIO_16_9
  );

  const [selectedProvider, setSelectedProvider] = useState<VideoProviderType>(
    localConfig.preferredProviderId
  );
  const [endpointInput, setEndpointInput] = useState(localConfig.customEndpointOverride);
  const [apiTokenInput, setApiTokenInput] = useState(localConfig.apiToken);
  const [showReportDialog, setShowReportDialog] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  useEffect(() => {
    if (userProfile) {
      setDisplayName(userProfile.displayName);
      setPreferredStyle(userProfile.preferredStyle);
      setPreferredQuality(userProfile.preferredQuality);
      setPreferredAspect(userProfile.preferredAspectRatio);
    }
  }, [userProfile]);

  useEffect(() => {
    setSelectedProvider(localConfig.preferredProviderId);
    setEndpointInput(localConfig.customEndpointOverride);
    setApiTokenInput(localConfig.apiToken);
  }, [localConfig]);

  const avatarUrl = userProfile?.photoUrl || currentUserPhotoUrl;
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const directLinks = [
    { label: 'Open Studio Home', url: `${origin}/#home` },
    { label: 'Open Create Workspace', url: `${origin}/#create` },
    { label: 'Open Video Gallery', url: `${origin}/#gallery` },
  ];

  async function handleCopyLink(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl((curr) => (curr === url ? null : curr)), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#F3F5FA]">
        Profile &amp; Studio Settings
      </h1>

      {/* Account Header */}
      <StudioGlassCard className="space-y-4">
        <div className="flex items-center gap-3.5">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt="Profile avatar"
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-[#2A314A]"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#8B5CF6]/20 flex items-center justify-center">
              <User className="w-6 h-6 text-[#38BDF8]" />
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-base font-semibold text-[#F3F5FA] truncate">
              {userProfile?.displayName || currentUserName || 'Creator'}
            </div>
            <div className="text-xs text-[#A0AAC2] truncate">{currentUserEmail}</div>
            <div className="font-mono-tabular text-[11px] font-medium text-[#38BDF8]">
              {isAdmin ? 'ROLE: STUDIO ADMIN' : 'ROLE: CREATOR'}
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-[#2A314A] font-mono-tabular text-xs text-[#A0AAC2]">
          <span>Generations: {userProfile?.totalGenerations ?? 0}</span>
          <span>AI Assists: {userProfile?.totalPromptAssists ?? 0}</span>
        </div>
      </StudioGlassCard>

      {/* Role-Based Admin Console Entry */}
      {isAdmin && (
        <StudioGlassCard accentBorder>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-[#38BDF8] shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-[#F3F5FA]">Admin Console</h2>
                <p className="text-xs text-[#A0AAC2]">
                  Manage users, API usage, failures, reports, and studio settings.
                </p>
              </div>
            </div>
            <GradientPrimaryButton
              text="Open"
              onClick={onOpenAdminDashboard}
              className="h-10 px-5"
            />
          </div>
        </StudioGlassCard>
      )}

      {/* Creator Preferences */}
      <StudioGlassCard className="space-y-4">
        <h2 className="text-sm font-semibold text-[#F3F5FA]">Creator Preferences</h2>
        <div className="space-y-1.5">
          <label htmlFor="pref-display-name" className="block text-xs text-[#A0AAC2]">
            Display Name
          </label>
          <input
            id="pref-display-name"
            type="text"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3.5 py-2.5 text-sm text-[#F3F5FA] focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-[#F3F5FA]">Default Visual Style</div>
          <div className="flex flex-wrap gap-2">
            {Object.values(VisualStyle).map((style) => (
              <button
                key={style}
                type="button"
                onClick={() => setPreferredStyle(style)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap cursor-pointer ${
                  preferredStyle === style
                    ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                    : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2] hover:text-white'
                }`}
              >
                {style}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-[#F3F5FA]">Default Quality</div>
          <div className="flex flex-wrap gap-2">
            {Object.values(QualityPreset).map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setPreferredQuality(q)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap cursor-pointer ${
                  preferredQuality === q
                    ? 'bg-[#3B82F6]/25 border-[#3B82F6] text-white'
                    : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2] hover:text-white'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-[#F3F5FA]">Default Aspect Ratio</div>
          <div className="flex flex-wrap gap-2">
            {Object.values(AspectRatioOption).map((ratio) => (
              <button
                key={ratio}
                type="button"
                onClick={() => setPreferredAspect(ratio)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap cursor-pointer ${
                  preferredAspect === ratio
                    ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                    : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2] hover:text-white'
                }`}
              >
                {ratio}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onSavePreferences({
              displayName,
              preferredStyle,
              preferredQuality,
              preferredAspectRatio: preferredAspect,
            })
          }
          className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#2A314A] bg-[#1A1E2E] hover:border-[#8B5CF6] text-xs font-semibold text-[#F3F5FA] cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Save Profile Preferences</span>
        </button>
      </StudioGlassCard>

      {/* Video Engine Connection */}
      <StudioGlassCard className="space-y-3.5">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="text-sm font-semibold text-[#F3F5FA]">
            Video Engine Connection (Browser-Local)
          </h2>
        </div>
        <p className="text-xs text-[#A0AAC2] leading-relaxed">
          Studio global endpoint: {studioSettings.apiEndpointUrl || 'Not configured'}. You may set
          a personal proxy URL &amp; bearer token stored locally in this browser.
        </p>

        <div className="flex flex-wrap gap-2">
          {Object.values(VideoProviderType).map((provider) => (
            <button
              key={provider}
              type="button"
              onClick={() => setSelectedProvider(provider)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap cursor-pointer ${
                selectedProvider === provider
                  ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                  : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2] hover:text-white'
              }`}
            >
              {VIDEO_PROVIDER_NAME[provider]}
            </button>
          ))}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="local-endpoint" className="block text-xs text-[#A0AAC2]">
            Video Proxy Base URL (https://...)
          </label>
          <input
            id="local-endpoint"
            type="url"
            value={endpointInput}
            onChange={(e) => setEndpointInput(e.target.value)}
            placeholder="https://your-video-proxy.example.com/v1"
            className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3.5 py-2.5 text-sm text-[#F3F5FA] placeholder-[#6C7693] focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="local-token" className="block text-xs text-[#A0AAC2]">
            Provider Bearer Token (kept local)
          </label>
          <input
            id="local-token"
            type="password"
            value={apiTokenInput}
            onChange={(e) => setApiTokenInput(e.target.value)}
            placeholder="••••••••••••"
            className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3.5 py-2.5 text-sm text-[#F3F5FA] placeholder-[#6C7693] focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>

        <button
          type="button"
          onClick={() =>
            onSaveLocalProviderConfig({
              customEndpointOverride: endpointInput,
              apiToken: apiTokenInput,
              preferredProviderId: selectedProvider,
            })
          }
          className="w-full py-2.5 px-4 rounded-xl border border-[#2A314A] bg-[#1A1E2E] hover:border-[#8B5CF6] text-xs font-semibold text-[#F3F5FA] cursor-pointer"
        >
          Save Local Engine Config
        </button>
      </StudioGlassCard>

      {/* Direct Studio Links */}
      <StudioGlassCard className="space-y-3">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-[#38BDF8]" />
          <h2 className="text-sm font-semibold text-[#F3F5FA]">Direct Studio Links</h2>
        </div>
        <p className="text-xs text-[#A0AAC2]">
          Copy or bookmark these direct routes to jump straight into a studio view.
        </p>
        <div className="space-y-2.5">
          {directLinks.map((link) => (
            <div key={link.label} className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F3F5FA]">{link.label}</div>
                <div className="font-mono-tabular text-[11px] text-[#38BDF8] truncate">
                  {link.url}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCopyLink(link.url)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#38BDF8] text-xs font-medium text-[#F3F5FA] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedUrl === link.url ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </StudioGlassCard>

      {/* Support Reports */}
      <StudioGlassCard className="space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bug className="w-4 h-4 text-[#38BDF8]" />
            <h2 className="text-sm font-semibold text-[#F3F5FA]">Support &amp; Issue Reports</h2>
          </div>
          <button
            type="button"
            onClick={() => setShowReportDialog(true)}
            className="px-3.5 py-1.5 rounded-xl border border-[#2A314A] bg-[#1A1E2E] hover:border-[#8B5CF6] text-xs font-semibold text-[#F3F5FA] whitespace-nowrap cursor-pointer"
          >
            New Report
          </button>
        </div>

        {reports.length === 0 ? (
          <p className="text-xs text-[#A0AAC2]">No submitted reports yet.</p>
        ) : (
          <div className="space-y-2.5">
            {reports.map((report) => (
              <div
                key={report.id}
                className="rounded-xl bg-[#1A1E2E] border border-[#2A314A] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#F3F5FA]">{report.category}</span>
                  <ReportStatusBadge status={report.status} />
                </div>
                <p className="text-xs text-[#A0AAC2] leading-relaxed">{report.description}</p>
                {report.adminNotes && (
                  <p className="text-xs text-[#38BDF8]">Admin response: {report.adminNotes}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </StudioGlassCard>

      {/* Sign Out */}
      <button
        type="button"
        onClick={onSignOut}
        className="w-full h-12 rounded-2xl bg-[#EF4444]/15 border border-[#EF4444]/45 hover:bg-[#EF4444]/25 text-sm font-semibold text-[#EF4444] flex items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        <LogOut className="w-4 h-4" />
        <span>Sign Out</span>
      </button>

      {showReportDialog && (
        <ReportIssueDialog
          generationId={null}
          onClose={() => setShowReportDialog(false)}
          onSubmit={(cat, desc) => onSubmitReport(cat, desc)}
        />
      )}
    </div>
  );
}
