import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const IS_PROD = process.env.NODE_ENV === 'production';
const PORT =
  !IS_PROD || process.env.PORT === process.env.NGINX_PORT
    ? Number(process.env.DEFAULT_APP_PORT || 3000)
    : Number(process.env.PORT || 3000);

const VISUAL_STYLE_VALUES = [
  'Realistic',
  'Cinematic',
  '3D Animation',
  'Cartoon',
  'Documentary',
  'Commercial',
] as const;

const CAMERA_MOVEMENT_VALUES = [
  'Static',
  'Zoom In',
  'Zoom Out',
  'Pan',
  'Tracking Shot',
  'Cinematic Camera',
] as const;

const SYSTEM_INSTRUCTION =
  'You are the Lead AI Cinematographer & Prompt Director for Franklin AI Video Studio. ' +
  'Transform concise user ideas or image-animation requests into production-ready, cinematic AI video prompts. ' +
  'Always preserve the recognizable identity of any subject in uploaded images while specifying realistic micro-expressions, ' +
  'natural physics, camera choreography, volumetric lighting, and environmental motion.';

const PROMPT_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    enhancedPrompt: {
      type: Type.STRING,
      description:
        'A rich, cohesive master prompt ready for a high-end AI video generator combining scene, motion, camera, lighting, environment, and VFX.',
    },
    sceneDescription: {
      type: Type.STRING,
      description: 'Detailed visual composition and setting.',
    },
    subjectMovement: {
      type: Type.STRING,
      description: 'Specific subject actions, expressions, and body or object physics.',
    },
    cameraDirection: {
      type: Type.STRING,
      description: 'Lens choice, framing, angle, and camera motion path.',
    },
    lightingMood: {
      type: Type.STRING,
      description: 'Key light, rim light, color temperature, shadows, and atmosphere.',
    },
    environmentDetails: {
      type: Type.STRING,
      description: 'Background motion, weather, textures, and ambient particles.',
    },
    visualEffects: {
      type: Type.STRING,
      description: 'Depth of field, motion blur, reflections, lens flares, or stylization.',
    },
    cinematicNotes: {
      type: Type.STRING,
      description: 'Color grade, pacing, and director notes.',
    },
    recommendedStyle: {
      type: Type.STRING,
      enum: [...VISUAL_STYLE_VALUES],
      description: 'Best matching visual style preset.',
    },
    recommendedCamera: {
      type: Type.STRING,
      enum: [...CAMERA_MOVEMENT_VALUES],
      description: 'Best matching camera movement preset.',
    },
    recommendedDuration: {
      type: Type.INTEGER,
      description: 'Recommended clip duration in seconds: 5, 8, 10, or 15.',
    },
  },
  required: [
    'enhancedPrompt',
    'sceneDescription',
    'subjectMovement',
    'cameraDirection',
    'lightingMood',
    'environmentDetails',
    'visualEffects',
    'cinematicNotes',
    'recommendedStyle',
    'recommendedCamera',
    'recommendedDuration',
  ],
};

function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientAiError(err: unknown): boolean {
  const message = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  if (/\b(?:400|401|403)\b/.test(message)) return false;
  if (/\b(?:429|503|504)\b/.test(message)) return true;
  return [
    'unavailable',
    'overloaded',
    'high demand',
    'resource exhausted',
    'resource_exhausted',
    'quota',
    'rate limit',
    'too many requests',
    'deadline exceeded',
    'timeout',
  ].some((phrase) => message.includes(phrase));
}

function normalizeEnhancementJson(
  rawText: string,
  fallbackStyle: string,
  fallbackCamera: string,
  fallbackDuration: number
) {
  const parsed = JSON.parse(rawText) as Record<string, unknown>;
  const rawDuration = Number(parsed.recommendedDuration ?? fallbackDuration);
  const allowedDurations = [5, 8, 10, 15];
  const recommendedDuration = allowedDurations.reduce((best, curr) =>
    Math.abs(curr - rawDuration) < Math.abs(best - rawDuration) ? curr : best
  );

  const recommendedStyle = VISUAL_STYLE_VALUES.includes(
    parsed.recommendedStyle as (typeof VISUAL_STYLE_VALUES)[number]
  )
    ? String(parsed.recommendedStyle)
    : fallbackStyle;

  const recommendedCamera = CAMERA_MOVEMENT_VALUES.includes(
    parsed.recommendedCamera as (typeof CAMERA_MOVEMENT_VALUES)[number]
  )
    ? String(parsed.recommendedCamera)
    : fallbackCamera;

  const sceneDescription = String(parsed.sceneDescription ?? '');
  const enhancedPrompt = String(parsed.enhancedPrompt ?? '').trim() || sceneDescription;

  return {
    enhancedPrompt,
    sceneDescription,
    subjectMovement: String(parsed.subjectMovement ?? ''),
    cameraDirection: String(parsed.cameraDirection ?? ''),
    lightingMood: String(parsed.lightingMood ?? ''),
    environmentDetails: String(parsed.environmentDetails ?? ''),
    visualEffects: String(parsed.visualEffects ?? ''),
    cinematicNotes: String(parsed.cinematicNotes ?? ''),
    recommendedStyle,
    recommendedCamera,
    recommendedDuration,
  };
}

async function generatePromptWithFallback(
  contents: string | { parts: Array<Record<string, unknown>> },
  fallbackStyle: string,
  fallbackCamera: string,
  fallbackDuration: number
) {
  const ai = createGeminiClient();

  const callModel = async (model: string, thinkingLevel: ThinkingLevel, timeoutMs: number) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await ai.models.generateContent({
        model,
        contents: contents as Parameters<typeof ai.models.generateContent>[0]['contents'],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: PROMPT_RESPONSE_SCHEMA,
          thinkingConfig: { thinkingLevel },
          abortSignal: controller.signal,
        },
      });
      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('AI Prompt Assistant returned an empty response.');
      }
      return normalizeEnhancementJson(text, fallbackStyle, fallbackCamera, fallbackDuration);
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await callModel('gemini-4-hydrogen', ThinkingLevel.LOW, 25_000);
  } catch (err) {
    if (!isTransientAiError(err)) {
      throw err;
    }
    return await callModel('gemini-3.5-flash-lite', ThinkingLevel.MINIMAL, 35_000);
  }
}

function normalizeEndpointUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function mapProviderStatus(rawStatus: unknown): 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED' {
  const upper = String(rawStatus ?? 'PROCESSING').toUpperCase();
  if (upper === 'COMPLETED' || upper === 'SUCCEEDED' || upper === 'READY') return 'COMPLETED';
  if (upper === 'FAILED' || upper === 'ERROR') return 'FAILED';
  if (upper === 'QUEUED') return 'QUEUED';
  return 'PROCESSING';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '16mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.post('/api/prompt-assistant/text', async (req, res) => {
    try {
      const {
        rawPrompt = '',
        style = 'Cinematic',
        camera = 'Cinematic Camera',
        durationSeconds = 5,
        aspectRatio = '16:9',
        motionIntensity = 65,
      } = req.body ?? {};

      const trimmedPrompt = String(rawPrompt).trim();
      if (trimmedPrompt.length < 3) {
        res.status(400).json({
          error: 'Enter a short scene idea (at least 3 characters) for the AI Prompt Assistant to expand.',
        });
        return;
      }

      const instruction = [
        'Expand and elevate this video concept into a cinema-grade AI video generation prompt.',
        `User concept: "${trimmedPrompt}"`,
        `Target visual style: ${style}`,
        `Target camera movement: ${camera}`,
        `Target duration: ${Number(durationSeconds)}s`,
        `Aspect ratio: ${aspectRatio}`,
        `Motion intensity: ${Number(motionIntensity)} / 100`,
      ].join('\n');

      const result = await generatePromptWithFallback(
        instruction,
        String(style),
        String(camera),
        Number(durationSeconds) || 5
      );
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to enhance prompt right now.';
      const statusCode = /api_key_invalid|permission_denied|403|401/i.test(msg)
        ? 403
        : /resource_exhausted|429|quota/i.test(msg)
          ? 429
          : 500;
      res.status(statusCode).json({ error: msg });
    }
  });

  app.post('/api/prompt-assistant/image', async (req, res) => {
    try {
      const {
        imageBase64 = '',
        mimeType = 'image/jpeg',
        motionInstruction = '',
        style = 'Cinematic',
        camera = 'Cinematic Camera',
        durationSeconds = 5,
        motionIntensity = 65,
      } = req.body ?? {};

      const cleanBase64 = String(imageBase64).replace(/^data:[^;]+;base64,/, '').trim();
      if (!cleanBase64) {
        res.status(400).json({ error: 'A reference image is required for image analysis.' });
        return;
      }

      const instruction = [
        "Analyze this reference image and craft an Image-to-Video animation prompt that strictly preserves the subject's recognizable appearance, outfit, and key features.",
        `User animation instruction: "${
          String(motionInstruction).trim() ||
          'Bring this scene to life with subtle natural movement and cinematic camera parallax.'
        }"`,
        `Target visual style: ${style}`,
        `Target camera movement: ${camera}`,
        `Duration: ${Number(durationSeconds)}s`,
        `Motion intensity: ${Number(motionIntensity)} / 100`,
      ].join('\n');

      const result = await generatePromptWithFallback(
        {
          parts: [
            {
              inlineData: {
                mimeType: String(mimeType || 'image/jpeg'),
                data: cleanBase64,
              },
            },
            { text: instruction },
          ],
        },
        String(style),
        String(camera),
        Number(durationSeconds) || 5
      );
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image analysis failed. Please try again.';
      const statusCode = /api_key_invalid|permission_denied|403|401/i.test(msg)
        ? 403
        : /resource_exhausted|429|quota/i.test(msg)
          ? 429
          : 500;
      res.status(statusCode).json({ error: msg });
    }
  });

  app.post('/api/videos/generate', async (req, res) => {
    const {
      endpointBaseUrl = '',
      apiKey = '',
      providerType = 'RUNWAY',
      providerDisplayName = 'Runway Gen-3 Turbo',
      request: videoReq = {},
    } = req.body ?? {};

    const normalizedBase = normalizeEndpointUrl(endpointBaseUrl);
    if (!normalizedBase) {
      res.json({
        outcome: 'CONFIG_REQUIRED',
        providerName: String(providerDisplayName),
        reason:
          `No live AI video backend URL is configured for ${providerDisplayName}. ` +
          'Configure your studio video proxy endpoint in Settings (or Admin Engine Config) to render real MP4 outputs. ' +
          'Franklin AI never simulates fake videos.',
      });
      return;
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      };
      if (typeof apiKey === 'string' && apiKey.trim()) {
        headers.Authorization = `Bearer ${apiKey.trim()}`;
      }

      const payload: Record<string, unknown> = {
        provider: providerType,
        mode: videoReq.mode,
        prompt: videoReq.prompt,
        durationSeconds: videoReq.durationSeconds,
        aspectRatio: videoReq.aspectRatio,
        quality: videoReq.quality,
        cameraMovement: videoReq.cameraMovement,
        visualStyle: videoReq.visualStyle,
        motionIntensity: videoReq.motionIntensity,
      };
      if (videoReq.motionInstruction) {
        payload.motionInstruction = videoReq.motionInstruction;
      }
      if (videoReq.extendFromVideoUrl) {
        payload.extendFromVideoUrl = videoReq.extendFromVideoUrl;
      }
      if (Array.isArray(videoReq.referenceImagesBase64) && videoReq.referenceImagesBase64.length > 0) {
        payload.referenceImages = videoReq.referenceImagesBase64;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 45_000);
      try {
        const upstream = await fetch(`${normalizedBase}/videos/generate`, {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        const bodyText = await upstream.text();
        if (!upstream.ok) {
          res.json({
            outcome: 'FAILED',
            providerName: String(providerDisplayName),
            errorMessage: `Provider HTTP ${upstream.status}: ${(bodyText || upstream.statusText).slice(0, 240)}`,
          });
          return;
        }
        const json = JSON.parse(bodyText) as Record<string, unknown>;
        const jobId = String(json.jobId ?? json.id ?? '').trim();
        if (!jobId) {
          res.json({
            outcome: 'FAILED',
            providerName: String(providerDisplayName),
            errorMessage: 'Video backend response did not include a jobId.',
          });
          return;
        }
        const initialStatus = mapProviderStatus(json.status);
        const rawProgress = Number(
          json.progressPercent ?? (initialStatus === 'COMPLETED' ? 100 : 15)
        );
        res.json({
          outcome: 'SUBMITTED',
          providerName: String(providerDisplayName),
          providerJobId: jobId,
          initialStatus,
          progressPercent: Math.max(0, Math.min(100, rawProgress)),
          immediateVideoUrl: typeof json.videoUrl === 'string' && json.videoUrl.trim() ? json.videoUrl.trim() : null,
        });
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      res.json({
        outcome: 'FAILED',
        providerName: String(providerDisplayName),
        errorMessage: `Unable to reach video backend (${normalizedBase}): ${
          err instanceof Error ? err.message : 'Network error'
        }`,
      });
    }
  });

  app.post('/api/videos/poll', async (req, res) => {
    const { endpointBaseUrl = '', apiKey = '', jobId = '' } = req.body ?? {};
    const normalizedBase = normalizeEndpointUrl(endpointBaseUrl);
    if (!normalizedBase) {
      res.json({
        status: 'CONFIG_REQUIRED',
        progressPercent: 0,
        errorMessage: 'Video endpoint URL is missing.',
      });
      return;
    }

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
      };
      if (typeof apiKey === 'string' && apiKey.trim()) {
        headers.Authorization = `Bearer ${apiKey.trim()}`;
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 30_000);
      try {
        const upstream = await fetch(
          `${normalizedBase}/videos/jobs/${encodeURIComponent(String(jobId))}`,
          {
            method: 'GET',
            headers,
            signal: controller.signal,
          }
        );
        const bodyText = await upstream.text();
        if (!upstream.ok) {
          res.json({
            status: 'FAILED',
            progressPercent: 0,
            errorMessage: `Polling failed (HTTP ${upstream.status}): ${bodyText.slice(0, 200)}`,
          });
          return;
        }
        const json = JSON.parse(bodyText) as Record<string, unknown>;
        const status = mapProviderStatus(json.status);
        const progressPercent = Math.max(
          0,
          Math.min(100, Number(json.progressPercent ?? (status === 'COMPLETED' ? 100 : 45)))
        );
        res.json({
          status,
          progressPercent,
          videoUrl: typeof json.videoUrl === 'string' && json.videoUrl.trim() ? json.videoUrl.trim() : null,
          errorMessage:
            typeof json.errorMessage === 'string' && json.errorMessage.trim()
              ? json.errorMessage.trim()
              : null,
        });
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      res.json({
        status: 'FAILED',
        progressPercent: 0,
        errorMessage: `Status check failed: ${err instanceof Error ? err.message : 'Network error'}`,
      });
    }
  });

  if (IS_PROD) {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Franklin Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Franklin Studio server:', err);
  process.exit(1);
});
