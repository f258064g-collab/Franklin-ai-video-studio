import { useState, type ReactNode } from 'react';
import { Camera, Film, LogIn, ShieldCheck, Sparkles, Loader2 } from 'lucide-react';
import { FranklinStudioLogo, StudioGlassCard } from '../components/StudioComponents';
import { isFirebaseConfigured, signInWithGoogle } from '../lib/firebase';

export function AuthScreen() {
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);

  async function handleGoogleSignIn() {
    setErrorMessage(null);
    setIsLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Sign in failed. Please try again.';
      setErrorMessage(msg);
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#06070B] text-[#F3F5FA] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-xl space-y-5">
        <FranklinStudioLogo />

        <div className="relative h-52 rounded-[22px] overflow-hidden border border-[#2A314A] bg-[#0D0F17]">
          {!heroImgError ? (
            <img
              src="/assets/img_studio_hero.jpg"
              alt="Franklin AI Video Studio Cinema Stage"
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#1A1E2E] via-[#0D0F17] to-[#06070B]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#06070B]/95 via-[#06070B]/40 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0 p-5 space-y-1">
            <h1 className="font-display text-2xl font-bold text-[#F3F5FA]">
              Next-Gen AI Cinema Engine
            </h1>
            <p className="text-xs sm:text-sm text-[#A0AAC2] leading-relaxed">
              Direct realistic scenes from text or animate uploaded imagery with precision camera
              choreography.
            </p>
          </div>
        </div>

        <StudioGlassCard>
          <div className="space-y-4">
            <FeatureRow
              icon={<Film className="w-5 h-5 text-[#38BDF8]" />}
              title="Text & Image-to-Video"
              subtitle="5s to 15s renders across 16:9, 9:16, and 1:1 up to 4K Ultra presets."
            />
            <FeatureRow
              icon={<Sparkles className="w-5 h-5 text-[#38BDF8]" />}
              title="AI Prompt Director"
              subtitle="Transform short ideas into cinematic lighting, lens, and motion prompts."
            />
            <FeatureRow
              icon={<Camera className="w-5 h-5 text-[#38BDF8]" />}
              title="Studio Motion Controls"
              subtitle="Zoom, pan, tracking shots, and motion intensity calibration."
            />
            <FeatureRow
              icon={<ShieldCheck className="w-5 h-5 text-[#38BDF8]" />}
              title="Private Cloud Library"
              subtitle="Your renders, prompt history, and studio settings stay isolated per account."
            />
          </div>
        </StudioGlassCard>

        {!isFirebaseConfigured && (
          <div className="rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/40 p-3.5 text-xs text-[#F59E0B]">
            Firebase web setup is pending confirmation. Accept the Firebase setup prompt in AI
            Studio to enable Google Sign-In and cloud persistence.
          </div>
        )}

        {errorMessage && (
          <div className="rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/45 p-3 text-xs text-[#EF4444]">
            {errorMessage}
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={isLoading || !isFirebaseConfigured}
          className={`w-full h-[54px] rounded-2xl font-semibold text-sm text-white flex items-center justify-center gap-2.5 transition-all duration-150 ${
            isLoading || !isFirebaseConfigured
              ? 'bg-[#1A1E2E] text-[#A0AAC2] cursor-not-allowed'
              : 'studio-accent-gradient cursor-pointer shadow-lg shadow-[#8B5CF6]/25'
          }`}
        >
          {isLoading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <LogIn className="w-5 h-5" />
              <span>Sign in with Google</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}

function FeatureRow({
  icon,
  title,
  subtitle,
}: {
  icon: ReactNode;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-[10px] bg-[#8B5CF6]/15 flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div>
        <div className="text-sm font-semibold text-[#F3F5FA]">{title}</div>
        <div className="text-xs text-[#A0AAC2] leading-relaxed">{subtitle}</div>
      </div>
    </div>
  );
}
