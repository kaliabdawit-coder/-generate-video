import { useEffect, useRef, useState } from 'react';
import { Clapperboard, Play, Sparkles } from 'lucide-react';
import {
  AspectRatio,
  GeneratedReel,
  ScenePreset,
  UploadedImage,
  VideoDuration,
  VideoResolution,
} from './types/studio';
import {
  ATTACHED_SAMPLE_IMAGE_URL,
  HYENA_AMHARIC_LINE,
  SCENE_PRESETS,
} from './data/presets';
import { formatBytes, loadImageFromUrl } from './utils/imageLoader';
import { PhotoUploadPanel } from './components/PhotoUploadPanel';
import { ScreeningStage } from './components/ScreeningStage';

const ASPECT_OPTIONS: { value: AspectRatio; label: string; hint: string }[] = [
  { value: '9:16', label: '9:16 Portrait', hint: 'TikTok, Reels, Shorts' },
  { value: '16:9', label: '16:9 Landscape', hint: 'YouTube & Widescreen' },
];

const DURATION_OPTIONS: VideoDuration[] = ['5s', '8s', '10s', '12s', '15s'];
const RESOLUTION_OPTIONS: VideoResolution[] = ['360p', '720p', '1080p'];

export default function App() {
  const defaultPreset = SCENE_PRESETS[0];

  const [selectedPresetId, setSelectedPresetId] = useState<string>(defaultPreset.id);
  const [prompt, setPrompt] = useState<string>(defaultPreset.prompt);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>(defaultPreset.aspectRatio);
  const [duration, setDuration] = useState<VideoDuration>(defaultPreset.duration);
  const [resolution, setResolution] = useState<VideoResolution>(defaultPreset.resolution);
  const [uploadedImage, setUploadedImage] = useState<UploadedImage | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [errorState, setErrorState] = useState<{
    message: string;
    code?: string;
    requiresPaidKey?: boolean;
  } | null>(null);

  const [reels, setReels] = useState<GeneratedReel[]>([]);
  const [activeReel, setActiveReel] = useState<GeneratedReel | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const promptInputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isGenerating) {
      setElapsedSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isGenerating]);

  const applyPreset = async (preset: ScenePreset) => {
    setSelectedPresetId(preset.id);
    setPrompt(preset.prompt);
    setAspectRatio(preset.aspectRatio);
    setDuration(preset.duration);
    setResolution(preset.resolution);
    setErrorState(null);

    if (preset.useAttachedImage) {
      try {
        const loaded = await loadImageFromUrl(
          ATTACHED_SAMPLE_IMAGE_URL,
          'attached-comedy-reference.png'
        );
        setUploadedImage(loaded);
      } catch (err) {
        setErrorState({
          message:
            err instanceof Error ? err.message : 'Unable to load the attached sample photo.',
        });
      }
    } else {
      setUploadedImage(null);
    }

    document.getElementById('director-studio')?.scrollIntoView({ behavior: 'smooth' });
  };

  const resetStudio = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsGenerating(false);
    setSelectedPresetId(defaultPreset.id);
    setPrompt(defaultPreset.prompt);
    setAspectRatio(defaultPreset.aspectRatio);
    setDuration(defaultPreset.duration);
    setResolution(defaultPreset.resolution);
    setUploadedImage(null);
    setActiveReel(null);
    setErrorState(null);
    promptInputRef.current?.focus();
  };

  const insertAmharicLine = () => {
    setPrompt((prev) => {
      if (prev.includes('ሰው ሁሉ እኔን ይስቅብኛል')) return prev;
      const trimmed = prev.trim();
      const addition = `The character speaks in a funny Ethiopian Amharic comedy voice with natural lip-sync: "${HYENA_AMHARIC_LINE}"`;
      return trimmed ? `${trimmed}\n\n${addition}` : addition;
    });
  };

  const runGeneration = async (options?: {
    overridePrompt?: string;
    previousInteractionId?: string;
    omitImage?: boolean;
  }) => {
    const activePrompt = (options?.overridePrompt ?? prompt).trim();
    if (!activePrompt) {
      setErrorState({
        message: 'Please enter a scene description before generating a video.',
        code: 'EMPTY_PROMPT',
      });
      return;
    }

    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    setIsGenerating(true);
    setErrorState(null);

    try {
      const response = await fetch('/api/videos/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          prompt: activePrompt,
          aspectRatio: options?.previousInteractionId && activeReel
            ? activeReel.aspectRatio
            : aspectRatio,
          duration,
          resolution,
          ...(options?.previousInteractionId
            ? { previousInteractionId: options.previousInteractionId }
            : {}),
          ...(!options?.omitImage && !options?.previousInteractionId && uploadedImage
            ? {
                imageBase64: uploadedImage.base64,
                imageMimeType: uploadedImage.mimeType,
              }
            : {}),
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        setErrorState({
          message: data.error || 'Video generation failed.',
          code: data.code,
          requiresPaidKey: Boolean(data.requiresPaidKey),
        });
        return;
      }

      const newReel: GeneratedReel = {
        id: data.id,
        interactionId: data.interactionId,
        videoUrl: data.videoUrl,
        mimeType: data.mimeType || 'video/mp4',
        aspectRatio: data.aspectRatio,
        duration: data.duration,
        resolution: data.resolution,
        byteSize: data.byteSize || 0,
        prompt: activePrompt,
        sourceImageName:
          !options?.previousInteractionId && uploadedImage ? uploadedImage.name : undefined,
        createdAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setReels((prev) => [newReel, ...prev]);
      setActiveReel(newReel);
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') {
        return;
      }
      setErrorState({
        message:
          err instanceof Error
            ? err.message
            : 'Network error while generating the video.',
        code: 'NETWORK_ERROR',
      });
    } finally {
      setIsGenerating(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    setIsGenerating(false);
  };

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 flex flex-col">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-zinc-800/80 bg-[#050505]/95 backdrop-blur-sm sticky top-0 z-30">
        <div className="max-w-[1360px] mx-auto px-6 py-4 flex items-center justify-between gap-8">
          <a
            href="#director-studio"
            className="text-lg font-bold tracking-tight font-display text-white whitespace-nowrap shrink-0"
          >
            KinoReel
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-400">
            <a
              href="#director-studio"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Director Studio
            </a>
            <a
              href="#scene-presets"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Scene Presets
            </a>
            <a
              href="#screening-room"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Screening Room
            </a>
            <a
              href="#session-reels"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Session Reels
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={resetStudio}
              className="px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-medium text-zinc-100 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reset Studio
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-6 py-8 lg:py-10 space-y-12">
        {/* Hero & Studio Split */}
        <section
          id="director-studio"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch"
        >
          {/* Left Column: Director Composer */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400">
                <span>Short-Form Comedy & Photo Animation</span>
                <span aria-hidden="true">·</span>
                <span>9:16 Vertical & 16:9 Cinema</span>
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold font-display tracking-tight text-white [text-wrap:balance]">
                Direct cinematic reels from scripts or uploaded photos.
              </h1>
              <p className="text-sm sm:text-base text-zinc-400 leading-relaxed max-w-xl">
                Render expressive animal comedy, lip-synced Amharic dialogue, or bring any uploaded photograph to life in vertical or widescreen format.
              </p>
            </div>

            {/* Quick Scene Switcher */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#111113] border border-zinc-800 rounded-xl">
              {SCENE_PRESETS.map((preset) => {
                const active = selectedPresetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => void applyPreset(preset)}
                    className={`flex-1 min-w-[140px] px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap truncate cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-[#F2B705] text-[#050505] font-semibold'
                        : 'text-zinc-400 hover:text-zinc-100'
                    }`}
                  >
                    {preset.title}
                  </button>
                );
              })}
            </div>

            {/* Photo Upload Panel */}
            <PhotoUploadPanel
              uploadedImage={uploadedImage}
              onImageChange={(img) => {
                setUploadedImage(img);
                setErrorState(null);
              }}
              onUploadError={(msg) =>
                setErrorState({ message: msg, code: 'IMAGE_UPLOAD_ERROR' })
              }
              disabled={isGenerating}
            />

            {/* Scene & Dialogue Script */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-4">
                <label
                  htmlFor="scene-prompt"
                  className="text-sm font-semibold text-zinc-100"
                >
                  Scene Direction & Spoken Dialogue
                </label>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={insertAmharicLine}
                  className="text-xs font-medium text-[#F2B705] hover:text-[#ffd24c] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
                >
                  Insert Amharic Punchline
                </button>
              </div>

              <textarea
                id="scene-prompt"
                ref={promptInputRef}
                rows={5}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                disabled={isGenerating}
                placeholder="Describe camera movement, facial expressions, accent, spoken dialogue, and lighting..."
                className="w-full rounded-xl bg-[#111113] border border-zinc-800 p-4 text-sm text-zinc-100 placeholder:text-zinc-500 leading-relaxed focus:outline-none focus:border-[#F2B705] transition-colors resize-y"
              />

              {/* Highlighted Amharic Line Preview */}
              <div className="rounded-xl bg-[#111113] border border-zinc-800/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs text-zinc-400 shrink-0">
                  Featured Amharic Script
                </span>
                <p className="text-sm font-serif text-zinc-100 sm:text-right">
                  “{HYENA_AMHARIC_LINE}”
                </p>
              </div>
            </div>

            {/* Format Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 pt-1">
              {/* Aspect Ratio (9:16 vs 16:9) */}
              <div className="sm:col-span-6 space-y-2">
                <span className="block text-xs font-medium text-zinc-400">
                  Aspect Ratio
                </span>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#111113] border border-zinc-800">
                  {ASPECT_OPTIONS.map((opt) => {
                    const active = aspectRatio === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        disabled={isGenerating}
                        onClick={() => setAspectRatio(opt.value)}
                        className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
                          active
                            ? 'bg-zinc-100 text-[#050505] font-semibold'
                            : 'text-zinc-400 hover:text-zinc-100'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Duration */}
              <div className="sm:col-span-3 space-y-2">
                <label
                  htmlFor="video-duration"
                  className="block text-xs font-medium text-zinc-400"
                >
                  Duration
                </label>
                <select
                  id="video-duration"
                  value={duration}
                  disabled={isGenerating}
                  onChange={(e) => setDuration(e.target.value as VideoDuration)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#111113] border border-zinc-800 text-xs font-mono tabular-nums text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                >
                  {DURATION_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              {/* Resolution */}
              <div className="sm:col-span-3 space-y-2">
                <label
                  htmlFor="video-resolution"
                  className="block text-xs font-medium text-zinc-400"
                >
                  Resolution
                </label>
                <select
                  id="video-resolution"
                  value={resolution}
                  disabled={isGenerating}
                  onChange={(e) => setResolution(e.target.value as VideoResolution)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#111113] border border-zinc-800 text-xs font-mono tabular-nums text-zinc-100 focus:outline-none focus:border-[#F2B705]"
                >
                  {RESOLUTION_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Primary Generate CTA */}
            <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <button
                type="button"
                disabled={isGenerating || !prompt.trim()}
                onClick={() => void runGeneration()}
                className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-[#F2B705] text-[#050505] text-sm font-semibold hover:bg-[#ffd24c] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Clapperboard className="w-4 h-4" aria-hidden="true" />
                <span>
                  {isGenerating
                    ? 'Rendering Video...'
                    : uploadedImage
                      ? 'Animate Photo to Video'
                      : 'Generate Video'}
                </span>
              </button>

              <div className="text-xs text-zinc-400 font-mono tabular-nums">
                {uploadedImage ? 'Image-to-Video' : 'Text-to-Video'} · {aspectRatio} · {duration} · {resolution}
              </div>
            </div>
          </div>

          {/* Right Column: Screening Room */}
          <div className="lg:col-span-6">
            <ScreeningStage
              activeReel={activeReel}
              aspectRatio={aspectRatio}
              uploadedImage={uploadedImage}
              isGenerating={isGenerating}
              elapsedSeconds={elapsedSeconds}
              errorState={errorState}
              onCancel={handleCancel}
              onFollowUpSubmit={(instruction) => {
                if (!activeReel) return;
                void runGeneration({
                  overridePrompt: instruction,
                  previousInteractionId: activeReel.interactionId,
                });
              }}
            />
          </div>
        </section>

        {/* Scene Presets Strip */}
        <section id="scene-presets" className="pt-8 border-t border-zinc-800/80 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold font-display tracking-tight text-white">
                Curated Scene Templates
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Load a complete comedy prompt or test image animation with your attached reference photo.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {SCENE_PRESETS.map((preset) => {
              const isSelected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={isGenerating}
                  onClick={() => void applyPreset(preset)}
                  className={`text-left rounded-2xl p-5 border transition-colors flex flex-col justify-between gap-4 cursor-pointer disabled:opacity-50 ${
                    isSelected
                      ? 'bg-[#18181b] border-[#F2B705]/70'
                      : 'bg-[#111113] border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-base font-semibold text-white font-display">
                        {preset.title}
                      </h3>
                      <Sparkles
                        className={`w-4 h-4 shrink-0 ${
                          isSelected ? 'text-[#F2B705]' : 'text-zinc-500'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs text-zinc-400 font-mono">
                      {preset.subtitle}
                    </p>
                    <p className="text-xs text-zinc-300 leading-relaxed line-clamp-3">
                      {preset.prompt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400 font-mono tabular-nums">
                    <span>
                      {preset.aspectRatio} · {preset.duration} · {preset.resolution}
                    </span>
                    <span className="text-[#F2B705] font-sans font-medium">
                      Load Scene
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Session Reels Gallery */}
        <section id="session-reels" className="pt-8 border-t border-zinc-800/80 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold font-display tracking-tight text-white">
                Session Reels
              </h2>
              <p className="text-sm text-zinc-400 mt-1">
                Generated clips from this session appear here for instant replay or download.
              </p>
            </div>
            <span className="text-xs text-zinc-400 font-mono tabular-nums">
              {reels.length} {reels.length === 1 ? 'clip' : 'clips'}
            </span>
          </div>

          {reels.length === 0 ? (
            <div className="rounded-2xl bg-[#111113] border border-zinc-800 p-8 text-center space-y-2">
              <p className="text-sm font-medium text-zinc-200">
                No videos generated in this session yet
              </p>
              <p className="text-xs text-zinc-400 max-w-md mx-auto">
                Click Generate Video in the Director Studio above to render your 9:16 spotted hyena comedy reel or animate an uploaded photo.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {reels.map((reel) => {
                const isActive = activeReel?.id === reel.id;
                return (
                  <div
                    key={reel.id}
                    className={`rounded-2xl bg-[#111113] border overflow-hidden flex flex-col justify-between transition-colors ${
                      isActive ? 'border-[#F2B705]' : 'border-zinc-800'
                    }`}
                  >
                    <div className="aspect-video bg-black relative overflow-hidden">
                      <video
                        src={reel.videoUrl}
                        muted
                        playsInline
                        preload="metadata"
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <div className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-zinc-400 font-mono tabular-nums">
                        <span>
                          {reel.aspectRatio} · {reel.duration} · {reel.resolution}
                        </span>
                        <span>{reel.createdAt}</span>
                      </div>
                      <p className="text-xs text-zinc-200 line-clamp-2 leading-relaxed">
                        {reel.prompt}
                      </p>
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveReel(reel);
                            document
                              .getElementById('screening-room')
                              ?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F2B705] hover:text-[#ffd24c] transition-colors cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Screen Clip</span>
                        </button>
                        <a
                          href={`${reel.videoUrl}?download=1`}
                          download={`kinoreel-${reel.id.slice(0, 8)}.mp4`}
                          className="text-xs font-medium text-zinc-300 hover:text-white transition-colors font-mono tabular-nums"
                        >
                          Download ({formatBytes(reel.byteSize)})
                        </a>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="border-t border-zinc-800/80 py-6 mt-8">
        <div className="max-w-[1360px] mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-500">
          <span>KinoReel Video Studio</span>
          <span>9:16 Portrait & 16:9 Landscape Production</span>
        </div>
      </footer>
    </div>
  );
}
