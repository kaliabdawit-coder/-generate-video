import { UploadedImage } from '../types/studio';

function measureImageDimensions(
  src: string
): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
    };
    img.onerror = () => {
      resolve({ width: 0, height: 0 });
    };
    img.src = src;
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Unable to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(blob);
  });
}

export async function loadImageFromFile(file: File): Promise<UploadedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a PNG, JPEG, or WebP image file.');
  }
  const dataUrl = await blobToDataUrl(file);
  const { width, height } = await measureImageDimensions(dataUrl);
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;

  return {
    name: file.name,
    mimeType: file.type || 'image/png',
    base64,
    previewUrl: dataUrl,
    width,
    height,
    byteSize: file.size,
  };
}

export async function loadImageFromUrl(
  url: string,
  displayName: string
): Promise<UploadedImage> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error('Could not load the sample reference photo.');
  }
  const blob = await response.blob();
  const dataUrl = await blobToDataUrl(blob);
  const { width, height } = await measureImageDimensions(dataUrl);
  const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;

  return {
    name: displayName,
    mimeType: blob.type || 'image/png',
    base64,
    previewUrl: dataUrl,
    width,
    height,
    byteSize: blob.size,
  };
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
