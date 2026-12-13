export type AspectRatio = '9:16' | '16:9';
export type VideoResolution = '360p' | '720p' | '1080p';
export type VideoDuration = '5s' | '8s' | '10s' | '12s' | '15s';

export interface UploadedImage {
  name: string;
  mimeType: string;
  base64: string;
  previewUrl: string;
  width: number;
  height: number;
  byteSize: number;
}

export interface GeneratedReel {
  id: string;
  interactionId: string;
  videoUrl: string;
  mimeType: string;
  aspectRatio: AspectRatio;
  duration: VideoDuration;
  resolution: VideoResolution;
  byteSize: number;
  prompt: string;
  sourceImageName?: string;
  createdAt: string;
}

export interface ScenePreset {
  id: string;
  title: string;
  subtitle: string;
  aspectRatio: AspectRatio;
  duration: VideoDuration;
  resolution: VideoResolution;
  dialogueLine?: string;
  prompt: string;
  useAttachedImage?: boolean;
}
