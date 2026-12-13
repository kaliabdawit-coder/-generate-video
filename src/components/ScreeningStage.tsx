import { useState } from 'react';
import {
  AlertTriangle,
  Download,
  Film,
  Loader2,
  RotateCcw,
  Send,
  Smartphone,
  Monitor,
} from 'lucide-react';
import { AspectRatio, GeneratedReel, UploadedImage } from '../types/studio';
import { formatBytes } from '../utils/imageLoader';

interface ScreeningStageProps {
  activeReel: GeneratedReel | null;
  aspectRatio: AspectRatio;
  uploadedImage: UploadedImage | null;
  isGenerating: boolean;
  elapsedSeconds: number;
  errorState: {
    message: string;
    code?: string;
    requiresPaidKey?: boolean;
  } | null;
  onCancel: () => void;
  onFollowUpSubmit: (instruction: string) => void;
}

export function ScreeningStage({
  activeReel,
  aspectRatio,
  uploadedImage,
  isGenerating,
  elapsedSeconds,
  errorState,
  onCancel,
  onFollowUpSubmit,
}: ScreeningStageProps) {
  const [followUpText, setFollowUpText] = useState('');

  const displayAspect = activeReel ? activeReel.aspectRatio : aspectRatio;
  const isPortrait = displayAspect === '9:16';

  const handleFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!followUpText.trim() || isGenerating) return;
    onFollowUpSubmit(followUpText.trim());
    setFollowUpText('');
  };

  return (
    <section
      id="screening-room"
      className="flex flex-col justify-between rounded-2xl bg-[#111113] border border-zinc-800 p-5 lg:p-6 h-full"
    >
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-zinc-800/80">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 font-display tracking-tight">
            Screening Room
          </h2>
          <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5 font-mono tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              {isPortrait ? (
                <Smartphone className="w-3.5 h-3.5 text-[#F2B705]" aria-hidden="true" />
              ) : (
                <Monitor className="w-3.5 h-3.5 text-[#F2B705]" aria-hidden="true" />
              )}
              <span>{displayAspect}</span>
            </span>
            {activeReel ? (
              <>
                <span aria-hidden="true">·</span>
                <span>{activeReel.duration}</span>
                <span aria-hidden="true">·</span>
                <span>{activeReel.resolution}</span>
                <span aria-hidden="true">·</span>
                <span>{formatBytes(activeReel.byteSize)}</span>
              </>
            ) : (
              <>
                <span aria-hidden="true">·</span>
                <span>{isPortrait ? 'Shorts, Reels & TikTok' : 'Widescreen Cinema'}</span>
              </>
            )}
          </div>
        </div>

        {activeReel && !isGenerating && (
          <a
            href={`${activeReel.videoUrl}?download=1`}
            download={`kinoreel-${activeReel.id.slice(0, 8)}.mp4`}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#F2B705] text-[#050505] text-xs font-semibold hover:bg-[#ffd24c] transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download MP4</span>
          </a>
        )}
      </div>

      {/* Stage Viewport */}
      <div className="flex-1 flex items-center justify-center py-6">
        <div
          className={`relative overflow-hidden rounded-xl bg-[#050505] border border-zinc-800 flex items-center justify-center transition-all ${
            isPortrait
              ? 'w-full max-w-[330px] aspect-[9/16]'
              : 'w-full aspect-[16/9]'
          }`}
        >
          {isGenerating ? (
            <div className="flex flex-col items-center justify-center text-center p-6 space-y-4">
              <Loader2
                className="w-8 h-8 text-[#F2B705] animate-spin"
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="text-sm font-medium text-zinc-100">
                  Rendering video frames & audio
                </p>
                <p className="text-xs text-zinc-400 font-mono tabular-nums">
                  Elapsed: {elapsedSeconds}s · {displayAspect}
                </p>
              </div>
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-medium text-zinc-300 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Cancel Render</span>
              </button>
            </div>
          ) : activeReel ? (
            <video
              key={activeReel.id}
              src={activeReel.videoUrl}
              controls
              autoPlay
              loop
              playsInline
              className="w-full h-full object-contain bg-black"
            />
          ) : uploadedImage ? (
            <div className="relative w-full h-full">
              <img
                src={uploadedImage.previewUrl}
                alt={uploadedImage.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover opacity-85"
              />
              <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                <p className="text-xs font-medium text-zinc-100">
                  Starting Frame Ready
                </p>
                <p className="text-xs text-zinc-300 mt-0.5 truncate">
                  {uploadedImage.name}
                </p>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center text-center p-6 space-y-3 max-w-xs">
              <div className="w-12 h-12 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400">
                <Film className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-zinc-200">
                  Ready to Screen
                </p>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Direct a prompt on the left or upload a photo, then press Generate Video to render in {displayAspect}.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Error Message */}
      {errorState && !isGenerating && (
        <div
          role="alert"
          className="mb-4 p-4 rounded-xl bg-rose-950/40 border border-rose-900/70 text-rose-200 space-y-1.5"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-rose-300">
            <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Generation Failed{errorState.code ? ` · ${errorState.code}` : ''}
            </span>
          </div>
          <p className="text-xs text-rose-200/90 leading-relaxed">
            {errorState.message}
          </p>
          {errorState.requiresPaidKey && (
            <p className="text-xs text-zinc-300 leading-relaxed pt-1">
              Video generation requires a billing-enabled Gemini API key. Open Settings &gt; Secrets in AI Studio to configure a paid key, then try again.
            </p>
          )}
        </div>
      )}

      {/* Multi-turn Video Editing / Extension */}
      <div className="pt-4 border-t border-zinc-800/80">
        {activeReel ? (
          <form onSubmit={handleFollowUp} className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="follow-up-edit"
                className="text-xs font-medium text-zinc-300"
              >
                Edit or Extend Current Clip
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={() =>
                    onFollowUpSubmit(
                      'Extend this video seamlessly by continuing the comedian hyena laughing and reacting to the camera.'
                    )
                  }
                  className="text-xs font-medium text-[#F2B705] hover:text-[#ffd24c] transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  Quick Extend Scene
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="follow-up-edit"
                type="text"
                value={followUpText}
                onChange={(e) => setFollowUpText(e.target.value)}
                disabled={isGenerating}
                placeholder="e.g., Extend the scene as the camera pulls back, or change lighting to neon club..."
                className="flex-1 min-w-0 px-3.5 py-2.5 rounded-lg bg-[#050505] border border-zinc-800 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-[#F2B705] transition-colors"
              />
              <button
                type="submit"
                disabled={isGenerating || !followUpText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-zinc-100 text-[#050505] text-xs font-semibold hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Apply Edit</span>
              </button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
            <span>Output format: MP4 video with synchronized audio</span>
            <span className="font-mono tabular-nums">9:16 · 16:9</span>
          </div>
        )}
      </div>
    </section>
  );
}
