export interface CompressedImageResult {
  base64: string;
  mimeType: string;
  blob: Blob;
  previewDataUrl: string;
  width: number;
  height: number;
}

/**
 * 將圖片以 Canvas 壓縮至長邊 <= 1024px，優先使用 WebP（不支援時自動退回 JPEG）
 */
export async function compressMealImage(
  file: File | Blob,
  maxDimension = 1024,
  quality = 0.82
): Promise<CompressedImageResult> {
  const dataUrl = await blobToDataUrl(file);
  const img = await loadImage(dataUrl);

  let targetW = img.naturalWidth || img.width;
  let targetH = img.naturalHeight || img.height;

  if (targetW > maxDimension || targetH > maxDimension) {
    if (targetW >= targetH) {
      targetH = Math.round((targetH * maxDimension) / targetW);
      targetW = maxDimension;
    } else {
      targetW = Math.round((targetW * maxDimension) / targetH);
      targetH = maxDimension;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, targetW);
  canvas.height = Math.max(1, targetH);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('無法初始化 Canvas 2D 環境');
  }
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Try WebP first, fall back to JPEG
  let mimeType = 'image/webp';
  let blob = await canvasToBlob(canvas, mimeType, quality);
  if (!blob || blob.type !== 'image/webp') {
    mimeType = 'image/jpeg';
    blob = await canvasToBlob(canvas, mimeType, quality);
  }
  if (!blob) {
    throw new Error('圖片壓縮失敗');
  }

  const previewDataUrl = await blobToDataUrl(blob);
  const base64 = previewDataUrl.split(',')[1] ?? '';

  return {
    base64,
    mimeType,
    blob,
    previewDataUrl,
    width: canvas.width,
    height: canvas.height,
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('讀取圖片失敗'));
    reader.readAsDataURL(blob);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('載入圖片失敗'));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}
