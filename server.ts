import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

interface StoredVideo {
  id: string;
  buffer: Buffer;
  mimeType: string;
  createdAt: number;
}

const MAX_CACHED_VIDEOS = 16;
const videoCache = new Map<string, StoredVideo>();

function cacheVideo(buffer: Buffer, mimeType: string): string {
  if (videoCache.size >= MAX_CACHED_VIDEOS) {
    const oldestKey = videoCache.keys().next().value;
    if (oldestKey) {
      videoCache.delete(oldestKey);
    }
  }
  const id = crypto.randomUUID();
  videoCache.set(id, {
    id,
    buffer,
    mimeType,
    createdAt: Date.now(),
  });
  return id;
}

function parseApiError(err: unknown): {
  status: number;
  message: string;
  code: string;
  requiresPaidKey: boolean;
} {
  const anyErr = err as Record<string, unknown> | undefined;
  const rawMessage =
    typeof anyErr?.message === 'string'
      ? anyErr.message
      : typeof err === 'string'
        ? err
        : 'Video generation failed.';

  let status = typeof anyErr?.status === 'number' ? anyErr.status : 500;
  let message = rawMessage;
  let code = typeof anyErr?.code === 'string' ? anyErr.code : 'VIDEO_GENERATION_ERROR';

  try {
    const jsonMatch = rawMessage.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed?.error) {
        status = typeof parsed.error.code === 'number' ? parsed.error.code : status;
        message = parsed.error.message || message;
        code = parsed.error.status || code;
      }
    }
  } catch {
    // Keep original message if not JSON-wrapped
  }

  const lower = `${message} ${code}`.toLowerCase();
  const requiresPaidKey =
    status === 403 ||
    status === 429 ||
    lower.includes('permission_denied') ||
    lower.includes('resource_exhausted') ||
    lower.includes('billing') ||
    lower.includes('paid') ||
    lower.includes('quota') ||
    lower.includes('api_key_invalid');

  if (status < 400 || status > 599) {
    status = 500;
  }

  return { status, message, code, requiresPaidKey };
}

const VALID_ASPECT_RATIOS = new Set(['9:16', '16:9']);
const VALID_RESOLUTIONS = new Set(['360p', '720p', '1080p', '4k']);
const VALID_DURATIONS = new Set([
  '3s', '4s', '5s', '6s', '7s', '8s', '9s', '10s', '11s', '12s', '13s', '14s', '15s',
]);

let cachedVideoAi: { apiKey: string; client: GoogleGenAI } | null = null;

function getVideoAiClient(apiKey: string): GoogleGenAI {
  if (!cachedVideoAi || cachedVideoAi.apiKey !== apiKey) {
    cachedVideoAi = {
      apiKey,
      client: new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: {
          apiVersion: 'v1beta',
          timeout: 300_000,
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      }),
    };
  }
  return cachedVideoAi.client;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '30mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/videos/generate', async (req: Request, res: Response) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(401).json({
          error:
            'GEMINI_API_KEY is not configured. Open Settings > Secrets in AI Studio and select a billing-enabled API key.',
          code: 'API_KEY_MISSING',
          requiresPaidKey: true,
        });
        return;
      }

      const {
        prompt,
        aspectRatio = '9:16',
        duration = '10s',
        resolution = '720p',
        imageBase64,
        imageMimeType,
        previousInteractionId,
      } = req.body ?? {};

      if (typeof prompt !== 'string' || !prompt.trim()) {
        res.status(400).json({
          error: 'Please enter a scene prompt before generating a video.',
          code: 'INVALID_PROMPT',
          requiresPaidKey: false,
        });
        return;
      }

      if (!VALID_ASPECT_RATIOS.has(aspectRatio)) {
        res.status(400).json({
          error: 'Aspect ratio must be either 9:16 or 16:9.',
          code: 'INVALID_ASPECT_RATIO',
          requiresPaidKey: false,
        });
        return;
      }

      const safeDuration = VALID_DURATIONS.has(duration) ? duration : '10s';
      const safeResolution = VALID_RESOLUTIONS.has(resolution) ? resolution : '720p';

      const ai = getVideoAiClient(apiKey);

      type InputBlock =
        | { type: 'image'; mime_type: string; data: string }
        | { type: 'text'; text: string };

      const hasImage =
        typeof imageBase64 === 'string' &&
        imageBase64.length > 0 &&
        typeof imageMimeType === 'string' &&
        imageMimeType.startsWith('image/');

      let inputPayload: string | InputBlock[];
      if (hasImage) {
        const cleanBase64 = imageBase64.includes(',')
          ? imageBase64.split(',')[1]
          : imageBase64;
        inputPayload = [
          {
            type: 'image',
            mime_type: imageMimeType,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: prompt.trim(),
          },
        ];
      } else {
        inputPayload = prompt.trim();
      }

      const interaction = await ai.interactions.create(
        {
          model: 'gemini-omni-1.2-flash',
          ...(typeof previousInteractionId === 'string' && previousInteractionId.trim()
            ? { previous_interaction_id: previousInteractionId.trim() }
            : {}),
          input: inputPayload,
          background: false,
          store: true,
          stream: false,
          response_format: {
            type: 'video',
            aspect_ratio: aspectRatio as '9:16' | '16:9',
            duration: safeDuration,
            resolution: safeResolution,
          },
        },
        { timeout: 300000 }
      );

      let videoPart = interaction.output_video as
        | { data?: string; uri?: string; mime_type?: string }
        | null
        | undefined;

      if (!videoPart && Array.isArray(interaction.steps)) {
        for (const step of interaction.steps) {
          if (step.type === 'model_output' && Array.isArray(step.content)) {
            const found = step.content.find(
              (block: { type?: string }) => block.type === 'video'
            ) as { data?: string; uri?: string; mime_type?: string } | undefined;
            if (found) {
              videoPart = found;
            }
          }
        }
      }

      if (!videoPart || (!videoPart.data && !videoPart.uri)) {
        res.status(502).json({
          error: 'The model completed without returning a video stream. Please try adjusting your prompt.',
          code: 'EMPTY_VIDEO_OUTPUT',
          requiresPaidKey: false,
        });
        return;
      }

      const mimeType = videoPart.mime_type || 'video/mp4';
      let videoBuffer: Buffer | null = null;

      if (videoPart.data) {
        videoBuffer = Buffer.from(videoPart.data, 'base64');
      } else if (videoPart.uri) {
        const uriResponse = await fetch(videoPart.uri, {
          headers: { 'x-goog-api-key': apiKey },
        });
        if (!uriResponse.ok) {
          throw new Error(`Failed to fetch generated video asset (${uriResponse.status}).`);
        }
        const arrBuf = await uriResponse.arrayBuffer();
        videoBuffer = Buffer.from(arrBuf);
      }

      if (!videoBuffer || videoBuffer.length === 0) {
        res.status(502).json({
          error: 'Generated video payload was empty.',
          code: 'EMPTY_VIDEO_BUFFER',
          requiresPaidKey: false,
        });
        return;
      }

      const videoId = cacheVideo(videoBuffer, mimeType);
      res.json({
        id: videoId,
        interactionId: interaction.id,
        videoUrl: `/api/videos/${videoId}`,
        mimeType,
        aspectRatio,
        duration: safeDuration,
        resolution: safeResolution,
        byteSize: videoBuffer.length,
      });
    } catch (err) {
      const parsed = parseApiError(err);
      console.error('[Video Generation Error]', parsed.code, parsed.message);
      res.status(parsed.status).json({
        error: parsed.message,
        code: parsed.code,
        requiresPaidKey: parsed.requiresPaidKey,
      });
    }
  });

  app.get('/api/videos/:id', (req: Request, res: Response) => {
    const entry = videoCache.get(req.params.id);
    if (!entry) {
      res.status(404).json({ error: 'Video not found or expired from session cache.' });
      return;
    }

    const total = entry.buffer.length;
    const range = req.headers.range;

    res.setHeader('Content-Type', entry.mimeType);
    res.setHeader('Accept-Ranges', 'bytes');

    if (req.query.download === '1') {
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="kinoreel-${entry.id.slice(0, 8)}.mp4"`
      );
    }

    if (range) {
      const parts = range.replace(/bytes=/, '').split('-');
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : total - 1;

      if (Number.isNaN(start) || start >= total || end >= total) {
        res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
        return;
      }

      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(chunkSize));
      res.end(entry.buffer.subarray(start, end + 1));
      return;
    }

    res.setHeader('Content-Length', String(total));
    res.end(entry.buffer);
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build artifacts not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KinoReel server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
