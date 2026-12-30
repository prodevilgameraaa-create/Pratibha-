const ACCEPTED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

const ACCEPTED_EXTENSIONS = /\.(png|jpe?g|webp)$/i;
const MAX_INPUT_FILE_BYTES = 12 * 1024 * 1024; // Accept up to 12 MB locally before compressing
const MAX_UPLOAD_BASE64_BYTES = 4.5 * 1024 * 1024;
const TARGET_MAX_DIMENSION = 1280;
const SKIP_COMPRESSION_THRESHOLD_BYTES = 320 * 1024;

export interface OptimizedImageResult {
  dataUrl: string;
  mimeType: string;
  sizeBytes: number;
  optimized: boolean;
}

export function isSupportedSubmissionImageFile(file: Pick<File, 'type' | 'name'>): boolean {
  const normalizedType = (file.type || '').toLowerCase().trim();
  if (ACCEPTED_MIME_TYPES.has(normalizedType)) {
    return true;
  }
  if (!normalizedType && ACCEPTED_EXTENSIONS.test(file.name)) {
    return true;
  }
  return false;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected image.'));
    img.src = src;
  });
}

function normalizeMimePrefix(dataUrl: string): string {
  return dataUrl.replace(/^data:image\/jpg;/i, 'data:image/jpeg;');
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) return dataUrl.length;
  return Math.ceil(((dataUrl.length - commaIdx - 1) * 3) / 4);
}

/**
 * Validates and downscales large poster/screenshot uploads in the browser
 * so AI Proof Checker uploads finish in a fraction of the time without losing readable text.
 */
export async function optimizeSubmissionImage(file: File): Promise<OptimizedImageResult> {
  if (!isSupportedSubmissionImageFile(file)) {
    throw new Error('Please upload a PNG, JPG, or WebP image file.');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('Image is larger than 12 MB. Please export a smaller PNG, JPG, or WebP.');
  }

  const rawDataUrl = normalizeMimePrefix(await readFileAsDataUrl(file));
  const rawMime =
    file.type.toLowerCase() === 'image/jpg' || !file.type
      ? file.name.toLowerCase().endsWith('.png')
        ? 'image/png'
        : file.name.toLowerCase().endsWith('.webp')
          ? 'image/webp'
          : 'image/jpeg'
      : file.type.toLowerCase();

  let img: HTMLImageElement;
  try {
    img = await loadImageElement(rawDataUrl);
  } catch {
    const bytes = estimateDataUrlBytes(rawDataUrl);
    if (bytes > MAX_UPLOAD_BASE64_BYTES) {
      throw new Error('Image exceeds 5 MB and could not be compressed. Please resize it first.');
    }
    return {
      dataUrl: rawDataUrl,
      mimeType: rawMime,
      sizeBytes: bytes,
      optimized: false,
    };
  }

  const maxDim = Math.max(img.naturalWidth || 0, img.naturalHeight || 0);
  const rawBytes = estimateDataUrlBytes(rawDataUrl);
  if (maxDim <= TARGET_MAX_DIMENSION && rawBytes <= SKIP_COMPRESSION_THRESHOLD_BYTES) {
    return {
      dataUrl: rawDataUrl,
      mimeType: rawMime,
      sizeBytes: rawBytes,
      optimized: false,
    };
  }

  const scale = maxDim > TARGET_MAX_DIMENSION ? TARGET_MAX_DIMENSION / maxDim : 1;
  const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
  const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: rawDataUrl,
      mimeType: rawMime,
      sizeBytes: rawBytes,
      optimized: false,
    };
  }

  // Paint white backdrop so transparent PNG posters stay crisp in JPEG/WebP
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const webpCandidate = canvas.toDataURL('image/webp', 0.86);
  const outDataUrl = webpCandidate.startsWith('data:image/webp')
    ? webpCandidate
    : canvas.toDataURL('image/jpeg', 0.86);
  const outMime = outDataUrl.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
  const outBytes = estimateDataUrlBytes(outDataUrl);

  if (outBytes < rawBytes || rawBytes > MAX_UPLOAD_BASE64_BYTES) {
    if (outBytes > MAX_UPLOAD_BASE64_BYTES) {
      throw new Error('Image still exceeds 5 MB after compression. Please upload a smaller image.');
    }
    return {
      dataUrl: outDataUrl,
      mimeType: outMime,
      sizeBytes: outBytes,
      optimized: true,
    };
  }

  return {
    dataUrl: rawDataUrl,
    mimeType: rawMime,
    sizeBytes: rawBytes,
    optimized: false,
  };
}
