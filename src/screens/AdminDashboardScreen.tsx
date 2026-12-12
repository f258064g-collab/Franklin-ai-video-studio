import { useEffect, useState } from 'react';
import { ArrowLeft, Shield, X } from 'lucide-react';
import {
  GenerationStatusBadge,
  GradientPrimaryButton,
  ReportStatusBadge,
  StudioGlassCard,
} from '../components/StudioComponents';
import {
  DURATION_OPTIONS,
  GenerationStatus,
  QualityPreset,
  REPORT_STATUS_LABEL,
  ReportStatus,
  VIDEO_PROVIDER_NAME,
  VideoProviderType,
  type AppSettings,
  type UserProfile,
  type UserReport,
  type VideoGeneration,
} from '../types/studio';

type AdminTab = 'overview' | 'users' | 'jobs' | 'settings';

export function AdminDashboardScreen({
  users,
  generations,
  reports,
  studioSettings,
  banner,
  onClearBanner,
  onUpdateUserRoleAndStatus,
  onUpdateReport,
  onSaveStudioSettings,
  onBack,
}: {
  users: UserProfile[];
  generations: VideoGeneration[];
  reports: UserReport[];
  studioSettings: AppSettings;
  banner: string | null;
  onClearBanner: () => void;
  onUpdateUserRoleAndStatus: (
    user: UserProfile,
    role: 'creator' | 'admin',
    status: 'active' | 'suspended'
  ) => void;
  onUpdateReport: (reportId: string, status: ReportStatus, notes: string) => void;
  onSaveStudioSettings: (settings: AppSettings) => void;
  onBack: () => void;
}) {
  const [selectedTab, setSelectedTab] = useState<AdminTab>('overview');
  const [reportToEdit, setReportToEdit] = useState<UserReport | null>(null);
  const [onlyFailures, setOnlyFailures] = useState(false);

  // Metrics
  const completedCount = generations.filter(
    (g) => g.status === GenerationStatus.COMPLETED
  ).length;
  const failedCount = generations.filter((g) => g.status === GenerationStatus.FAILED).length;
  const openReportsCount = reports.filter((r) => r.status !== ReportStatus.RESOLVED).length;
  const finished = completedCount + failedCount;
  const successRatePercent = finished > 0 ? Math.round((completedCount * 100) / finished) : 100;

  const providerBreakdown = generations.reduce<Record<string, number>>((acc, gen) => {
    acc[gen.providerName] = (acc[gen.providerName] ?? 0) + 1;
    return acc;
  }, {});

  const filteredJobs = generations.filter(
    (g) =>
      !onlyFailures ||
      g.status === GenerationStatus.FAILED ||
      g.status === GenerationStatus.CONFIG_REQUIRED
  );

  return (
    <div className="min-h-screen bg-[#06070B] text-[#F3F5FA]">
      {/* Top Bar */}
      <header className="bg-[#0D0F17] border-b border-[#2A314A] px-4 sm:px-6 h-15 flex items-center gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to studio"
          className="p-2 rounded-xl text-[#F3F5FA] hover:bg-[#1A1E2E] cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-[#38BDF8]" />
          <h1 className="font-display text-lg font-semibold">Studio Admin Console</h1>
        </div>
      </header>

      <div className="max-w-5xl mx-auto">
        {/* Tabs */}
        <div className="bg-[#0D0F17] border-b border-[#2A314A] px-4 sm:px-6 flex gap-6 overflow-x-auto">
          {(
            [
              ['overview', 'Overview'],
              ['users', 'Users'],
              ['jobs', 'Jobs'],
              ['settings', 'Settings'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSelectedTab(id)}
              className={`py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                selectedTab === id
                  ? 'border-[#8B5CF6] text-white'
                  : 'border-transparent text-[#A0AAC2] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-4 sm:p-6 space-y-5">
          {banner && (
            <div className="rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/45 px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-xs sm:text-sm text-[#22C55E]">{banner}</span>
              <button
                type="button"
                onClick={onClearBanner}
                className="text-xs font-semibold text-[#38BDF8] cursor-pointer"
              >
                OK
              </button>
            </div>
          )}

          {selectedTab === 'overview' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <AdminKpiCard
                  label="Registered Users"
                  value={String(users.length)}
                  accent="text-[#8B5CF6]"
                />
                <AdminKpiCard
                  label="Total Requests"
                  value={String(generations.length)}
                  accent="text-[#3B82F6]"
                />
                <AdminKpiCard
                  label="Success Rate"
                  value={`${successRatePercent}%`}
                  accent="text-[#22C55E]"
                />
                <AdminKpiCard
                  label="Failures"
                  value={String(failedCount)}
                  accent="text-[#EF4444]"
                />
                <AdminKpiCard
                  label="Open Reports"
                  value={String(openReportsCount)}
                  accent="text-[#F59E0B]"
                />
              </div>

              <StudioGlassCard className="space-y-3">
                <h2 className="text-sm font-semibold text-[#F3F5FA]">API Provider Usage</h2>
                {Object.keys(providerBreakdown).length === 0 ? (
                  <p className="text-xs text-[#A0AAC2]">No API requests recorded yet.</p>
                ) : (
                  <div className="space-y-2">
                    {Object.entries(providerBreakdown).map(([provider, count]) => (
                      <div
                        key={provider}
                        className="flex items-center justify-between text-xs py-1 border-b border-[#2A314A]/50 last:border-b-0"
                      >
                        <span className="text-[#F3F5FA]">{provider}</span>
                        <span className="font-mono-tabular font-semibold text-[#38BDF8]">
                          {count} requests
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </StudioGlassCard>

              <div className="space-y-3">
                <h2 className="text-base font-semibold text-[#F3F5FA]">User Reports Queue</h2>
                {reports.length === 0 ? (
                  <StudioGlassCard>
                    <p className="text-xs text-[#A0AAC2]">
                      All clear — no user reports filed.
                    </p>
                  </StudioGlassCard>
                ) : (
                  <div className="space-y-3">
                    {reports.map((report) => (
                      <StudioGlassCard key={report.id} className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#F3F5FA]">
                            {report.category} · {report.userEmail}
                          </span>
                          <ReportStatusBadge status={report.status} />
                        </div>
                        <p className="text-xs text-[#A0AAC2]">{report.description}</p>
                        <button
                          type="button"
                          onClick={() => setReportToEdit(report)}
                          className="px-3.5 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#38BDF8] text-xs font-medium text-[#F3F5FA] cursor-pointer"
                        >
                          Update Status / Notes
                        </button>
                      </StudioGlassCard>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {selectedTab === 'users' && (
            <div className="space-y-3">
              {users.map((user) => (
                <StudioGlassCard key={user.userId} className="space-y-3">
                  <div>
                    <div className="text-sm font-semibold text-[#F3F5FA]">{user.displayName}</div>
                    <div className="text-xs text-[#A0AAC2]">{user.email}</div>
                    <div className="font-mono-tabular text-[11px] text-[#38BDF8] mt-1">
                      Role: {user.role} · Status: {user.status} · Renders: {user.totalGenerations}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateUserRoleAndStatus(
                          user,
                          user.role,
                          user.status === 'active' ? 'suspended' : 'active'
                        )
                      }
                      className="px-3.5 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#F59E0B] text-xs font-medium text-[#F3F5FA] cursor-pointer"
                    >
                      {user.status === 'active' ? 'Suspend' : 'Reactivate'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateUserRoleAndStatus(
                          user,
                          user.role === 'admin' ? 'creator' : 'admin',
                          user.status
                        )
                      }
                      className="px-3.5 py-1.5 rounded-lg border border-[#2A314A] bg-[#0D0F17] hover:border-[#8B5CF6] text-xs font-medium text-[#F3F5FA] cursor-pointer"
                    >
                      {user.role === 'admin' ? 'Revoke Admin' : 'Grant Admin'}
                    </button>
                  </div>
                </StudioGlassCard>
              ))}
            </div>
          )}

          {selectedTab === 'jobs' && (
            <div className="space-y-3.5">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyFailures(false)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                    !onlyFailures
                      ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                      : 'bg-[#131622] border-[#2A314A] text-[#A0AAC2]'
                  }`}
                >
                  All Requests
                </button>
                <button
                  type="button"
                  onClick={() => setOnlyFailures(true)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                    onlyFailures
                      ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                      : 'bg-[#131622] border-[#2A314A] text-[#A0AAC2]'
                  }`}
                >
                  Failures &amp; Config
                </button>
              </div>
              {filteredJobs.map((gen) => (
                <StudioGlassCard key={gen.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-[11px] text-[#38BDF8]">
                      {gen.userEmail}
                    </span>
                    <GenerationStatusBadge status={gen.status} />
                  </div>
                  <p className="text-xs text-[#F3F5FA] line-clamp-2">{gen.prompt}</p>
                  <div className="font-mono-tabular text-[11px] text-[#A0AAC2]">
                    {gen.providerName} · {gen.durationSeconds}s · {gen.quality} · {gen.aspectRatio}
                  </div>
                  {gen.errorMessage && (
                    <p className="text-xs text-[#EF4444]">{gen.errorMessage}</p>
                  )}
                </StudioGlassCard>
              ))}
            </div>
          )}

          {selectedTab === 'settings' && (
            <AdminSettingsForm settings={studioSettings} onSave={onSaveStudioSettings} />
          )}
        </div>
      </div>

      {reportToEdit && (
        <TriageReportModal
          report={reportToEdit}
          onClose={() => setReportToEdit(null)}
          onSave={(status, notes) => {
            onUpdateReport(reportToEdit.id, status, notes);
            setReportToEdit(null);
          }}
        />
      )}
    </div>
  );
}

function AdminKpiCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent: string;
}) {
  return (
    <div className="rounded-2xl bg-[#1A1E2E] border border-[#2A314A] p-4 space-y-1">
      <div className="font-mono-tabular text-[11px] text-[#A0AAC2]">{label}</div>
      <div className={`font-display text-2xl font-bold font-mono-tabular ${accent}`}>{value}</div>
    </div>
  );
}

function AdminSettingsForm({
  settings,
  onSave,
}: {
  settings: AppSettings;
  onSave: (settings: AppSettings) => void;
}) {
  const [providerType, setProviderType] = useState<VideoProviderType>(settings.providerType);
  const [endpointUrl, setEndpointUrl] = useState(settings.apiEndpointUrl);
  const [defaultQuality, setDefaultQuality] = useState<QualityPreset>(settings.defaultQuality);
  const [maxDuration, setMaxDuration] = useState<number>(settings.maxDurationSeconds || 15);
  const [promptAssistEnabled, setPromptAssistEnabled] = useState(settings.promptAssistantEnabled);
  const [maintenanceMode, setMaintenanceMode] = useState(settings.maintenanceMode);
  const [banner, setBanner] = useState(settings.announcementBanner);

  useEffect(() => {
    setProviderType(settings.providerType);
    setEndpointUrl(settings.apiEndpointUrl);
    setDefaultQuality(settings.defaultQuality);
    setMaxDuration(settings.maxDurationSeconds || 15);
    setPromptAssistEnabled(settings.promptAssistantEnabled);
    setMaintenanceMode(settings.maintenanceMode);
    setBanner(settings.announcementBanner);
  }, [settings]);

  return (
    <StudioGlassCard className="space-y-4">
      <h2 className="text-base font-semibold text-[#F3F5FA]">
        Global Video Engine &amp; App Settings
      </h2>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#F3F5FA]">Default Provider</div>
        <div className="flex flex-wrap gap-2">
          {Object.values(VideoProviderType).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setProviderType(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                providerType === p
                  ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                  : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2]'
              }`}
            >
              {VIDEO_PROVIDER_NAME[p]}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="admin-endpoint" className="block text-xs text-[#A0AAC2]">
          Global Video Backend Proxy URL
        </label>
        <input
          id="admin-endpoint"
          type="url"
          value={endpointUrl}
          onChange={(e) => setEndpointUrl(e.target.value)}
          placeholder="https://studio-api.example.com/v1"
          className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3.5 py-2.5 text-sm text-[#F3F5FA] focus:outline-none focus:border-[#8B5CF6]"
        />
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#F3F5FA]">Max Clip Duration</div>
        <div className="flex flex-wrap gap-2">
          {DURATION_OPTIONS.map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => setMaxDuration(sec)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border font-mono-tabular cursor-pointer ${
                maxDuration === sec
                  ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                  : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2]'
              }`}
            >
              {sec}s
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-[#F3F5FA]">Default Quality</div>
        <div className="flex flex-wrap gap-2">
          {Object.values(QualityPreset).map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setDefaultQuality(q)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                defaultQuality === q
                  ? 'bg-[#3B82F6]/25 border-[#3B82F6] text-white'
                  : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2]'
              }`}
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3 pt-1">
        <label className="flex items-center justify-between gap-3 text-sm text-[#F3F5FA] cursor-pointer">
          <span>Enable AI Prompt Assistant</span>
          <input
            type="checkbox"
            checked={promptAssistEnabled}
            onChange={(e) => setPromptAssistEnabled(e.target.checked)}
            className="w-4 h-4 accent-[#8B5CF6]"
          />
        </label>
        <label className="flex items-center justify-between gap-3 text-sm text-[#F3F5FA] cursor-pointer">
          <span>Studio Maintenance Mode</span>
          <input
            type="checkbox"
            checked={maintenanceMode}
            onChange={(e) => setMaintenanceMode(e.target.checked)}
            className="w-4 h-4 accent-[#8B5CF6]"
          />
        </label>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="admin-banner" className="block text-xs text-[#A0AAC2]">
          Studio Announcement Banner
        </label>
        <input
          id="admin-banner"
          type="text"
          value={banner}
          onChange={(e) => setBanner(e.target.value)}
          className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3.5 py-2.5 text-sm text-[#F3F5FA] focus:outline-none focus:border-[#8B5CF6]"
        />
      </div>

      <GradientPrimaryButton
        text="Save Global Studio Settings"
        onClick={() =>
          onSave({
            ...settings,
            providerType,
            apiEndpointUrl: endpointUrl.trim(),
            defaultQuality,
            maxDurationSeconds: maxDuration,
            promptAssistantEnabled: promptAssistEnabled,
            maintenanceMode,
            announcementBanner: banner.trim(),
          })
        }
        className="w-full"
      />
    </StudioGlassCard>
  );
}

function TriageReportModal({
  report,
  onClose,
  onSave,
}: {
  report: UserReport;
  onClose: () => void;
  onSave: (status: ReportStatus, notes: string) => void;
}) {
  const [status, setStatus] = useState<ReportStatus>(report.status);
  const [notes, setNotes] = useState(report.adminNotes ?? '');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#1A1E2E] border border-[#2A314A] p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-semibold text-[#F3F5FA]">Triage User Report</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-[#A0AAC2] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="font-mono-tabular text-xs text-[#38BDF8]">
          {report.userEmail} · {report.category}
        </div>
        <p className="text-xs text-[#A0AAC2]">{report.description}</p>
        <div className="flex flex-wrap gap-2">
          {Object.values(ReportStatus).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatus(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer ${
                status === st
                  ? 'bg-[#8B5CF6]/25 border-[#8B5CF6] text-white'
                  : 'bg-[#0D0F17] border-[#2A314A] text-[#A0AAC2]'
              }`}
            >
              {REPORT_STATUS_LABEL[st]}
            </button>
          ))}
        </div>
        <div className="space-y-1.5">
          <label htmlFor="admin-res-notes" className="block text-xs text-[#A0AAC2]">
            Admin Resolution Notes
          </label>
          <textarea
            id="admin-res-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full rounded-xl bg-[#0D0F17] border border-[#2A314A] px-3 py-2 text-sm text-[#F3F5FA] focus:outline-none focus:border-[#8B5CF6]"
          />
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#A0AAC2] hover:text-white cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(status, notes)}
            className="px-4 py-2 rounded-xl studio-accent-gradient text-xs font-semibold text-white cursor-pointer"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
