import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { Film, Home, Loader2, User as UserIcon, Video } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  auth,
  isFirebaseConfigured,
  signOutFromStudio,
} from './lib/firebase';
import {
  enhanceImagePrompt,
  enhanceTextPrompt,
  loadLocalProviderConfig,
  pollVideoGenerationJob,
  resolveActiveProvider,
  saveLocalProviderConfig,
  submitVideoGenerationJob,
} from './lib/providerConfig';
import {
  adminSaveStudioSettings,
  adminUpdateReport,
  adminUpdateUserRoleAndStatus,
  createGenerationRecord,
  deleteGenerationRecord,
  ensureUserProfileExists,
  incrementPromptAssistCount,
  submitUserReport,
  subscribeAllGenerations,
  subscribeAllReports,
  subscribeAllUsers,
  subscribeIsAdmin,
  subscribeStudioSettings,
  subscribeUserGenerations,
  subscribeUserProfile,
  subscribeUserReports,
  updateGenerationProgress,
  updateUserPreferences,
} from './lib/studioRepository';
import { AdminDashboardScreen } from './screens/AdminDashboardScreen';
import { AuthScreen } from './screens/AuthScreen';
import {
  CreateStudioScreen,
  type PromptAssistState,
  type StudioWorkspaceState,
} from './screens/CreateStudioScreen';
import { DashboardScreen } from './screens/DashboardScreen';
import { GalleryHistoryScreen } from './screens/GalleryHistoryScreen';
import { ProfileSettingsScreen } from './screens/ProfileSettingsScreen';
import {
  AspectRatioOption,
  CameraMovement,
  DEFAULT_APP_SETTINGS,
  GenerationMode,
  GenerationStatus,
  QualityPreset,
  VisualStyle,
  type AppSettings,
  type LocalProviderConfig,
  type PromptEnhancementResult,
  type PromptStarter,
  type ReportStatus,
  type SelectedReferenceImage,
  type UserProfile,
  type UserReport,
  type VideoGeneration,
} from './types/studio';

type StudioRoute = 'home' | 'create' | 'gallery' | 'studio' | 'admin';

function parseHashRoute(): StudioRoute {
  const raw = window.location.hash.replace(/^#\/?/, '').toLowerCase();
  if (raw === 'create' || raw === 'gallery' || raw === 'studio' || raw === 'admin') {
    return raw;
  }
  return 'home';
}

const INITIAL_WORKSPACE: StudioWorkspaceState = {
  mode: GenerationMode.TEXT_TO_VIDEO,
  prompt: '',
  enhancedPromptApplied: null,
  motionInstruction: '',
  referenceImages: [],
  durationSeconds: 5,
  aspectRatio: AspectRatioOption.RATIO_16_9,
  quality: QualityPreset.HIGH,
  cameraMovement: CameraMovement.CINEMATIC_CAMERA,
  visualStyle: VisualStyle.CINEMATIC,
  motionIntensity: 65,
  showAdvancedSettings: false,
  isSubmitting: false,
  activePreviewGenerationId: null,
  bannerMessage: null,
  errorMessage: null,
};

export function App() {
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      setCurrentUser(null);
      return;
    }
    const unsub = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#06070B] text-[#F3F5FA] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[#38BDF8] animate-spin" />
          <p className="text-xs text-[#A0AAC2]">Initializing Franklin Studio...</p>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      {!currentUser ? (
        <AuthScreen />
      ) : (
        <AuthenticatedStudioShell key={currentUser.uid} user={currentUser} />
      )}
    </ErrorBoundary>
  );
}

function AuthenticatedStudioShell({ user }: { user: User }) {
  const [route, setRoute] = useState<StudioRoute>(parseHashRoute);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [studioSettings, setStudioSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [localConfig, setLocalConfig] = useState<LocalProviderConfig>(() =>
    loadLocalProviderConfig()
  );

  const [generations, setGenerations] = useState<VideoGeneration[]>([]);
  const [generationsLoading, setGenerationsLoading] = useState(true);
  const [generationsError, setGenerationsError] = useState<string | null>(null);

  const [reports, setReports] = useState<UserReport[]>([]);
  const [workspace, setWorkspace] = useState<StudioWorkspaceState>(INITIAL_WORKSPACE);
  const [promptAssistState, setPromptAssistState] = useState<PromptAssistState>({ status: 'idle' });
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  // Admin state
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [allGenerations, setAllGenerations] = useState<VideoGeneration[]>([]);
  const [allReports, setAllReports] = useState<UserReport[]>([]);
  const [adminBanner, setAdminBanner] = useState<string | null>(null);

  const pollingAbortRef = useRef<AbortController | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  const navigate = useCallback((nextRoute: StudioRoute) => {
    setRoute(nextRoute);
    const nextHash = `#${nextRoute}`;
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', nextHash);
    }
  }, []);

  useEffect(() => {
    const onHashChange = () => setRoute(parseHashRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    return () => {
      pollingAbortRef.current?.abort();
    };
  }, []);

  // Ensure profile exists & subscribe to user streams
  useEffect(() => {
    let active = true;
    void ensureUserProfileExists({
      uid: user.uid,
      displayName: user.displayName ?? '',
      email: user.email ?? '',
      photoUrl: user.photoURL,
    }).catch((err) => {
      if (active) {
        console.warn('ensureUserProfileExists warning:', err);
      }
    });

    const unsubProfile = subscribeUserProfile(
      user.uid,
      (profile) => setUserProfile(profile),
      (err) => setAsyncError(err)
    );

    const unsubAdmin = subscribeIsAdmin(
      user.uid,
      user.email,
      user.emailVerified,
      (adminFlag) => setIsAdmin(adminFlag)
    );

    const unsubGenerations = subscribeUserGenerations(
      user.uid,
      (list) => {
        setGenerations(list);
        setGenerationsLoading(false);
        setGenerationsError(null);
      },
      (err) => {
        setGenerationsLoading(false);
        setGenerationsError(err.message);
      }
    );

    const unsubReports = subscribeUserReports(
      user.uid,
      (list) => setReports(list),
      (err) => console.warn('Reports subscription error:', err)
    );

    const unsubSettings = subscribeStudioSettings((settings) => {
      setStudioSettings(settings);
    });

    return () => {
      active = false;
      unsubProfile();
      unsubAdmin();
      unsubGenerations();
      unsubReports();
      unsubSettings();
    };
  }, [user.uid, user.email, user.emailVerified, user.displayName, user.photoURL]);

  // Admin subscriptions (only active when on admin route & isAdmin === true)
  useEffect(() => {
    if (!isAdmin || route !== 'admin') return;

    const unsubUsers = subscribeAllUsers(
      (list) => setAllUsers(list),
      (err) => setAsyncError(err)
    );
    const unsubGens = subscribeAllGenerations(
      (list) => setAllGenerations(list),
      (err) => setAsyncError(err)
    );
    const unsubReps = subscribeAllReports(
      (list) => setAllReports(list),
      (err) => setAsyncError(err)
    );

    return () => {
      unsubUsers();
      unsubGens();
      unsubReps();
    };
  }, [isAdmin, route]);

  const updateWorkspace = useCallback((patch: Partial<StudioWorkspaceState>) => {
    setWorkspace((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUseStarter = useCallback(
    (starter: PromptStarter) => {
      setWorkspace((prev) => ({
        ...prev,
        mode: GenerationMode.TEXT_TO_VIDEO,
        prompt: starter.prompt,
        visualStyle: starter.style,
        cameraMovement: starter.camera,
        errorMessage: null,
      }));
      navigate('create');
    },
    [navigate]
  );

  const handleOpenGeneration = useCallback(
    (gen: VideoGeneration) => {
      setWorkspace((prev) => ({ ...prev, activePreviewGenerationId: gen.id }));
      navigate('create');
    },
    [navigate]
  );

  const handleAddReferenceImages = useCallback((incoming: SelectedReferenceImage[]) => {
    setWorkspace((prev) => ({
      ...prev,
      mode: GenerationMode.IMAGE_TO_VIDEO,
      referenceImages: [...prev.referenceImages, ...incoming].slice(0, 4),
      errorMessage: null,
    }));
  }, []);

  const handleRemoveReferenceImage = useCallback((id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      referenceImages: prev.referenceImages.filter((img) => img.id !== id),
    }));
  }, []);

  const handleRunPromptAssistant = useCallback(async () => {
    if (!studioSettings.promptAssistantEnabled) {
      setPromptAssistState({
        status: 'error',
        message: 'AI Prompt Assistant is currently disabled by studio administrators.',
      });
      return;
    }

    if (workspace.mode === GenerationMode.TEXT_TO_VIDEO && workspace.prompt.trim().length < 3) {
      setPromptAssistState({
        status: 'error',
        message:
          'Enter a short scene idea (at least 3 characters) for the AI Prompt Assistant to expand.',
      });
      return;
    }

    if (
      workspace.mode === GenerationMode.IMAGE_TO_VIDEO &&
      workspace.referenceImages.length === 0 &&
      workspace.prompt.trim().length < 3
    ) {
      setPromptAssistState({
        status: 'error',
        message: 'Upload a reference image or describe the animation first.',
      });
      return;
    }

    setPromptAssistState({ status: 'loading' });
    try {
      let result: PromptEnhancementResult;
      if (
        workspace.mode === GenerationMode.IMAGE_TO_VIDEO &&
        workspace.referenceImages.length > 0
      ) {
        const lead = workspace.referenceImages[0];
        const instruction = [workspace.prompt.trim(), workspace.motionInstruction.trim()]
          .filter(Boolean)
          .join('. ');
        result = await enhanceImagePrompt({
          imageBase64: lead.base64Data,
          mimeType: lead.mimeType,
          motionInstruction: instruction,
          style: workspace.visualStyle,
          camera: workspace.cameraMovement,
          durationSeconds: workspace.durationSeconds,
          motionIntensity: workspace.motionIntensity,
        });
      } else {
        result = await enhanceTextPrompt({
          rawPrompt: workspace.prompt.trim(),
          style: workspace.visualStyle,
          camera: workspace.cameraMovement,
          durationSeconds: workspace.durationSeconds,
          aspectRatio: workspace.aspectRatio,
          motionIntensity: workspace.motionIntensity,
        });
      }
      setPromptAssistState({ status: 'success', result });
      void incrementPromptAssistCount().catch(() => {});
    } catch (err) {
      setPromptAssistState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Unable to enhance prompt right now.',
      });
    }
  }, [studioSettings.promptAssistantEnabled, workspace]);

  const handleApplyEnhancedPrompt = useCallback(
    (result: PromptEnhancementResult) => {
      const maxAllowed = Math.max(5, Math.min(15, studioSettings.maxDurationSeconds || 15));
      setWorkspace((prev) => ({
        ...prev,
        prompt: result.enhancedPrompt,
        enhancedPromptApplied: result.enhancedPrompt,
        visualStyle: result.recommendedStyle,
        cameraMovement: result.recommendedCamera,
        durationSeconds: Math.min(result.recommendedDuration, maxAllowed),
        bannerMessage: 'Cinematic prompt and camera direction applied.',
      }));
    },
    [studioSettings.maxDurationSeconds]
  );

  const startPollingJob = useCallback(
    (generationId: string, providerJobId: string, activeSettings: AppSettings, activeLocal: LocalProviderConfig) => {
      pollingAbortRef.current?.abort();
      const controller = new AbortController();
      pollingAbortRef.current = controller;

      void (async () => {
        for (let attempt = 0; attempt < 40; attempt += 1) {
          if (controller.signal.aborted) return;
          await new Promise((r) => setTimeout(r, 3000));
          if (controller.signal.aborted) return;

          const statusRes = await pollVideoGenerationJob({
            studioSettings: activeSettings,
            localConfig: activeLocal,
            jobId: providerJobId,
          });

          await updateGenerationProgress({
            generationId,
            status: statusRes.status,
            progressPercent: statusRes.progressPercent,
            providerJobId,
            videoUrl: statusRes.videoUrl,
            errorMessage: statusRes.errorMessage,
          });

          if (
            statusRes.status === GenerationStatus.COMPLETED ||
            statusRes.status === GenerationStatus.FAILED ||
            statusRes.status === GenerationStatus.CONFIG_REQUIRED
          ) {
            return;
          }
        }
      })();
    },
    []
  );

  const submitGeneration = useCallback(
    async (options?: {
      sourceWorkspace?: StudioWorkspaceState;
      parentGenerationId?: string | null;
      extendFromVideoUrl?: string | null;
      variationHint?: string | null;
    }) => {
      const current = options?.sourceWorkspace ?? workspace;
      const parentGenerationId = options?.parentGenerationId ?? null;
      const extendFromVideoUrl = options?.extendFromVideoUrl ?? null;
      const variationHint = options?.variationHint ?? null;

      if (userProfile?.status === 'suspended') {
        updateWorkspace({
          errorMessage: 'Your creator account is currently suspended. Contact studio support.',
        });
        return;
      }

      if (studioSettings.maintenanceMode && !isAdmin) {
        updateWorkspace({
          errorMessage:
            'Franklin Studio is in scheduled maintenance mode. Please check back shortly.',
        });
        return;
      }

      let effectivePrompt = current.prompt.trim();
      if (variationHint?.trim()) {
        effectivePrompt = `${effectivePrompt} (${variationHint.trim()})`;
      }
      if (!effectivePrompt) {
        if (current.mode === GenerationMode.IMAGE_TO_VIDEO) {
          effectivePrompt =
            current.motionInstruction.trim() || 'Animate reference image with natural cinematic motion';
        }
      }

      if (effectivePrompt.length < 3) {
        updateWorkspace({
          errorMessage: 'Please enter a video prompt (at least 3 characters).',
        });
        return;
      }

      if (
        current.mode === GenerationMode.IMAGE_TO_VIDEO &&
        current.referenceImages.length === 0 &&
        !extendFromVideoUrl
      ) {
        updateWorkspace({
          errorMessage: 'Upload at least one reference image for Image-to-Video.',
        });
        return;
      }

      const maxAllowed = Math.max(5, Math.min(15, studioSettings.maxDurationSeconds || 15));
      const cappedDuration = Math.min(current.durationSeconds, maxAllowed);
      const resolved = resolveActiveProvider(studioSettings, localConfig);

      updateWorkspace({ isSubmitting: true, errorMessage: null, bannerMessage: null });

      let generationId: string;
      try {
        generationId = await createGenerationRecord({
          userId: user.uid,
          userEmail: user.email || 'creator@franklinstudio.ai',
          mode: current.mode,
          prompt: effectivePrompt,
          enhancedPrompt: current.enhancedPromptApplied,
          motionInstruction: current.motionInstruction.trim() || null,
          sourceImagePreview: current.referenceImages[0]?.name || null,
          durationSeconds: cappedDuration,
          aspectRatio: current.aspectRatio,
          quality: current.quality,
          cameraMovement: current.cameraMovement,
          visualStyle: current.visualStyle,
          motionIntensity: current.motionIntensity,
          providerName: resolved.providerDisplayName,
          providerJobId: null,
          status: GenerationStatus.QUEUED,
          progressPercent: 5,
          videoUrl: null,
          errorMessage: null,
          parentGenerationId,
        });
      } catch (err) {
        updateWorkspace({
          isSubmitting: false,
          errorMessage: err instanceof Error ? err.message : 'Failed to create generation job.',
        });
        return;
      }

      updateWorkspace({ activePreviewGenerationId: generationId });

      const outcome = await submitVideoGenerationJob({
        studioSettings,
        localConfig,
        request: {
          mode: current.mode,
          prompt: effectivePrompt,
          motionInstruction: current.motionInstruction.trim() || null,
          referenceImagesBase64: current.referenceImages.map((img) => img.dataUrl),
          durationSeconds: cappedDuration,
          aspectRatio: current.aspectRatio,
          quality: current.quality,
          cameraMovement: current.cameraMovement,
          visualStyle: current.visualStyle,
          motionIntensity: current.motionIntensity,
          extendFromVideoUrl,
        },
      });

      if (outcome.outcome === 'SUBMITTED') {
        await updateGenerationProgress({
          generationId,
          status: outcome.initialStatus,
          progressPercent: outcome.progressPercent,
          providerJobId: outcome.providerJobId,
          videoUrl: outcome.immediateVideoUrl,
        });
        updateWorkspace({
          isSubmitting: false,
          bannerMessage: `Submitted to ${outcome.providerName} (Job ${outcome.providerJobId}).`,
        });
        if (
          outcome.initialStatus === GenerationStatus.QUEUED ||
          outcome.initialStatus === GenerationStatus.PROCESSING
        ) {
          startPollingJob(generationId, outcome.providerJobId, studioSettings, localConfig);
        }
      } else if (outcome.outcome === 'CONFIG_REQUIRED') {
        await updateGenerationProgress({
          generationId,
          status: GenerationStatus.CONFIG_REQUIRED,
          progressPercent: 0,
          errorMessage: outcome.reason,
        });
        updateWorkspace({
          isSubmitting: false,
          errorMessage: outcome.reason,
        });
      } else {
        await updateGenerationProgress({
          generationId,
          status: GenerationStatus.FAILED,
          progressPercent: 0,
          errorMessage: outcome.errorMessage,
        });
        updateWorkspace({
          isSubmitting: false,
          errorMessage: outcome.errorMessage,
        });
      }
    },
    [
      isAdmin,
      localConfig,
      startPollingJob,
      studioSettings,
      updateWorkspace,
      user.email,
      user.uid,
      userProfile?.status,
      workspace,
    ]
  );

  const reusePromptInWorkspace = useCallback((item: VideoGeneration): StudioWorkspaceState => {
    const nextState: StudioWorkspaceState = {
      ...workspace,
      mode: item.mode,
      prompt: item.prompt,
      enhancedPromptApplied: item.enhancedPrompt ?? null,
      motionInstruction: item.motionInstruction ?? '',
      durationSeconds: Math.max(5, Math.min(15, item.durationSeconds)),
      aspectRatio: item.aspectRatio,
      quality: item.quality,
      cameraMovement: item.cameraMovement,
      visualStyle: item.visualStyle,
      motionIntensity: Math.max(1, Math.min(100, item.motionIntensity)),
      activePreviewGenerationId: item.id,
      bannerMessage: 'Loaded prompt and camera parameters into Studio.',
      errorMessage: null,
    };
    setWorkspace(nextState);
    return nextState;
  }, [workspace]);

  const handleRegenerateItem = useCallback(
    (item: VideoGeneration, options?: { variationHint?: string; extend?: boolean }) => {
      const nextWorkspace = reusePromptInWorkspace(item);
      navigate('create');
      void submitGeneration({
        sourceWorkspace: nextWorkspace,
        parentGenerationId: item.id,
        extendFromVideoUrl: options?.extend ? item.videoUrl ?? null : null,
        variationHint: options?.variationHint ?? null,
      });
    },
    [navigate, reusePromptInWorkspace, submitGeneration]
  );

  const handleDownloadVideo = useCallback(
    (videoUrl: string, titleHint: string) => {
      const safeName =
        titleHint
          .replace(/[^a-zA-Z0-9_-]/g, '_')
          .slice(0, 32)
          .replace(/^_+|_+$/g, '') || 'franklin_video';
      const anchor = document.createElement('a');
      anchor.href = videoUrl;
      anchor.download = `FranklinStudio_${safeName}.mp4`;
      anchor.rel = 'noopener noreferrer';
      anchor.target = '_blank';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      updateWorkspace({ bannerMessage: 'Video download initiated.' });
    },
    [updateWorkspace]
  );

  const handleDeleteGeneration = useCallback(
    async (generationId: string) => {
      try {
        await deleteGenerationRecord(generationId);
        setWorkspace((prev) => ({
          ...prev,
          activePreviewGenerationId:
            prev.activePreviewGenerationId === generationId ? null : prev.activePreviewGenerationId,
          bannerMessage: 'Generation removed from your library.',
        }));
      } catch (err) {
        updateWorkspace({
          errorMessage: err instanceof Error ? err.message : 'Delete failed.',
        });
      }
    },
    [updateWorkspace]
  );

  if (route === 'admin') {
    if (!isAdmin) {
      navigate('studio');
      return null;
    }
    return (
      <AdminDashboardScreen
        users={allUsers}
        generations={allGenerations}
        reports={allReports}
        studioSettings={studioSettings}
        banner={adminBanner}
        onClearBanner={() => setAdminBanner(null)}
        onUpdateUserRoleAndStatus={async (target, role, status) => {
          try {
            await adminUpdateUserRoleAndStatus({
              targetUserId: target.userId,
              role,
              status,
              email: target.email,
            });
            setAdminBanner(`Updated ${target.displayName} (${role} · ${status}).`);
          } catch (err) {
            setAdminBanner(err instanceof Error ? err.message : 'Failed to update user.');
          }
        }}
        onUpdateReport={async (reportId, status: ReportStatus, notes) => {
          try {
            await adminUpdateReport({ reportId, newStatus: status, adminNotes: notes });
            setAdminBanner(`Report marked ${status}.`);
          } catch (err) {
            setAdminBanner(err instanceof Error ? err.message : 'Failed to update report.');
          }
        }}
        onSaveStudioSettings={async (settings) => {
          try {
            await adminSaveStudioSettings(settings);
            setAdminBanner('Global studio engine settings saved.');
          } catch (err) {
            setAdminBanner(err instanceof Error ? err.message : 'Failed to save studio settings.');
          }
        }}
        onBack={() => navigate('studio')}
      />
    );
  }

  const navItems: { id: Exclude<StudioRoute, 'admin'>; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'create', label: 'Create', icon: Film },
    { id: 'gallery', label: 'Gallery', icon: Video },
    { id: 'studio', label: 'Studio', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen bg-[#06070B] text-[#F3F5FA] flex flex-col md:flex-row">
      {/* Desktop Navigation Rail */}
      <aside className="hidden md:flex md:flex-col md:w-22 lg:w-56 shrink-0 bg-[#0D0F17] border-r border-[#2A314A] p-3 lg:p-4 gap-2 sticky top-0 h-screen">
        <div className="px-2 py-2 mb-3 hidden lg:block">
          <span className="font-display font-bold text-base tracking-tight text-[#F3F5FA] whitespace-nowrap">
            FRANKLIN STUDIO
          </span>
        </div>
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`flex items-center justify-center lg:justify-start gap-3 px-3 py-3 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#8B5CF6]/20 text-white border border-[#8B5CF6]/40'
                  : 'text-[#A0AAC2] hover:text-white hover:bg-[#131622] border border-transparent'
              }`}
            >
              <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-[#38BDF8]' : ''}`} />
              <span className="hidden lg:inline">{item.label}</span>
            </button>
          );
        })}
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 pb-20 md:pb-6">
        {route === 'home' && (
          <DashboardScreen
            userProfile={userProfile}
            studioSettings={studioSettings}
            localConfig={localConfig}
            generations={generations}
            onNavigateCreate={() => navigate('create')}
            onNavigateGallery={() => navigate('gallery')}
            onNavigateSettings={() => navigate('studio')}
            onUseStarter={handleUseStarter}
            onOpenGeneration={handleOpenGeneration}
          />
        )}

        {route === 'create' && (
          <CreateStudioScreen
            workspace={workspace}
            promptAssistState={promptAssistState}
            studioSettings={studioSettings}
            generations={generations}
            onUpdateWorkspace={updateWorkspace}
            onClearBanner={() => updateWorkspace({ bannerMessage: null, errorMessage: null })}
            onAddReferenceImages={handleAddReferenceImages}
            onRemoveReferenceImage={handleRemoveReferenceImage}
            onRunPromptAssistant={handleRunPromptAssistant}
            onApplyEnhancedPrompt={handleApplyEnhancedPrompt}
            onDismissPromptAssistant={() => setPromptAssistState({ status: 'idle' })}
            onSubmitGeneration={() => void submitGeneration()}
            onRegenerateItem={handleRegenerateItem}
            onDownloadVideo={handleDownloadVideo}
            onOpenSettings={() => navigate('studio')}
          />
        )}

        {route === 'gallery' && (
          <GalleryHistoryScreen
            generations={generations}
            isLoading={generationsLoading}
            errorMessage={generationsError}
            onNavigateToCreate={() => navigate('create')}
            onOpenSettings={() => navigate('studio')}
            onReusePrompt={(gen) => {
              reusePromptInWorkspace(gen);
              navigate('create');
            }}
            onRegenerate={handleRegenerateItem}
            onDownload={handleDownloadVideo}
            onDelete={(id) => void handleDeleteGeneration(id)}
            onSubmitReport={async (category, description, generationId) => {
              try {
                await submitUserReport({ category, description, generationId });
                updateWorkspace({ bannerMessage: 'Support report submitted to studio admins.' });
              } catch (err) {
                updateWorkspace({
                  errorMessage:
                    err instanceof Error ? err.message : 'Failed to submit report.',
                });
              }
            }}
          />
        )}

        {route === 'studio' && (
          <ProfileSettingsScreen
            userProfile={userProfile}
            currentUserEmail={user.email ?? ''}
            currentUserName={user.displayName ?? ''}
            currentUserPhotoUrl={user.photoURL}
            isAdmin={isAdmin}
            studioSettings={studioSettings}
            localConfig={localConfig}
            reports={reports}
            onSavePreferences={async (prefs) => {
              try {
                await updateUserPreferences(prefs);
                updateWorkspace({ bannerMessage: 'Studio profile preferences saved.' });
              } catch (err) {
                updateWorkspace({
                  errorMessage:
                    err instanceof Error ? err.message : 'Failed to save profile.',
                });
              }
            }}
            onSaveLocalProviderConfig={(cfg) => {
              const saved = saveLocalProviderConfig(cfg);
              setLocalConfig(saved);
              updateWorkspace({
                bannerMessage: 'Local video engine credentials updated securely in browser.',
              });
            }}
            onSubmitReport={async (category, description) => {
              try {
                await submitUserReport({ category, description, generationId: null });
                updateWorkspace({ bannerMessage: 'Support report submitted to studio admins.' });
              } catch (err) {
                updateWorkspace({
                  errorMessage:
                    err instanceof Error ? err.message : 'Failed to submit report.',
                });
              }
            }}
            onOpenAdminDashboard={() => navigate('admin')}
            onSignOut={() => void signOutFromStudio()}
          />
        )}
      </main>

      {/* Mobile Bottom Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0D0F17]/95 backdrop-blur-md border-t border-[#2A314A] grid grid-cols-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`py-2.5 flex flex-col items-center justify-center gap-1 text-[11px] font-medium cursor-pointer ${
                active ? 'text-white' : 'text-[#A0AAC2]'
              }`}
            >
              <Icon className={`w-5 h-5 ${active ? 'text-[#38BDF8]' : ''}`} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
export default App;
