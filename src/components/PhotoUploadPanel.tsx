import { useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { UploadedImage } from '../types/studio';
import { ATTACHED_SAMPLE_IMAGE_URL } from '../data/presets';
import { formatBytes, loadImageFromFile, loadImageFromUrl } from '../utils/imageLoader';

interface PhotoUploadPanelProps {
  uploadedImage: UploadedImage | null;
  onImageChange: (image: UploadedImage | null) => void;
  onUploadError: (message: string) => void;
  disabled?: boolean;
}

export function PhotoUploadPanel({
  uploadedImage,
  onImageChange,
  onUploadError,
  disabled = false,
}: PhotoUploadPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [loadingSample, setLoadingSample] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    try {
      const loaded = await loadImageFromFile(files[0]);
      onImageChange(loaded);
    } catch (err) {
      onUploadError(err instanceof Error ? err.message : 'Unable to read photo.');
    }
  };

  const handleLoadAttached = async () => {
    setLoadingSample(true);
    try {
      const loaded = await loadImageFromUrl(
        ATTACHED_SAMPLE_IMAGE_URL,
        'attached-comedy-reference.png'
      );
      onImageChange(loaded);
    } catch (err) {
      onUploadError(err instanceof Error ? err.message : 'Unable to load sample photo.');
    } finally {
      setLoadingSample(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            Reference Photo
          </h2>
          <p className="text-xs text-zinc-400">
            Optional starting frame to animate into video, or leave empty for pure text-to-video.
          </p>
        </div>

        {!uploadedImage && (
          <button
            type="button"
            disabled={disabled || loadingSample}
            onClick={handleLoadAttached}
            className="text-xs font-medium text-[#F2B705] hover:text-[#ffd24c] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            {loadingSample ? 'Loading photo...' : 'Use Attached Photo'}
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        disabled={disabled}
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {uploadedImage ? (
        <div className="flex items-center gap-4 p-3 rounded-xl bg-[#111113] border border-zinc-800">
          <div className="w-20 h-20 rounded-lg overflow-hidden bg-zinc-900 shrink-0 border border-zinc-800">
            <img
              src={uploadedImage.previewUrl}
              alt={uploadedImage.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-medium text-zinc-100 truncate">
              {uploadedImage.name}
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 font-mono tabular-nums">
              {uploadedImage.width > 0 && (
                <>
                  <span>
                    {uploadedImage.width}×{uploadedImage.height}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span>{formatBytes(uploadedImage.byteSize)}</span>
              <span aria-hidden="true">·</span>
              <span>Image-to-Video</span>
            </div>
            <div className="flex items-center gap-4 pt-1">
              <button
                type="button"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-medium text-zinc-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                Replace Photo
              </button>
              <button
                type="button"
                disabled={disabled}
                onClick={() => onImageChange(null)}
                className="inline-flex items-center gap-1 text-xs font-medium text-rose-400 hover:text-rose-300 transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (!disabled) {
              void handleFiles(e.dataTransfer.files);
            }
          }}
          className={`flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-xl border border-dashed transition-colors ${
            isDragging
              ? 'border-[#F2B705] bg-[#F2B705]/5'
              : 'border-zinc-800 bg-[#111113] hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shrink-0 text-zinc-400">
              <ImagePlus className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-medium text-zinc-200">
                Drop a photo here to animate it
              </p>
              <p className="text-xs text-zinc-500">
                PNG, JPG, or WebP · Optional for text-only scenes
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-xs font-medium text-zinc-100 hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Upload Photo</span>
          </button>
        </div>
      )}
    </div>
  );
}
