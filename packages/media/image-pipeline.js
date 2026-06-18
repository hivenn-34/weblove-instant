// ============================================
// LoveKu — Image Pipeline (packages/media)
// ============================================
// Processes uploaded images: validate, fix EXIF, resize, convert to WebP.
// All processing happens in-browser using Canvas API.

import { eventBus, Events } from '@core/event-bus.js';

/**
 * Default processing settings. Can be overridden by template manifest.
 */
const DEFAULTS = {
  maxDimension: 1600,
  quality: 0.82,
  outputFormat: 'image/webp',
  maxInputSize: 10 * 1024 * 1024, // 10MB
  allowedTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
};

/**
 * Validate file MIME by reading header bytes (not just extension).
 */
async function validateMime(file) {
  const buffer = await file.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // JPEG: FF D8 FF
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) return 'image/jpeg';
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) return 'image/png';
  // WebP: 52 49 46 46 ... 57 45 42 50
  if (bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) return 'image/webp';
  // GIF: 47 49 46 38
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) return 'image/gif';

  return null;
}

/**
 * Read EXIF orientation from JPEG file.
 * Returns orientation value (1-8) or 1 if not found.
 */
async function readExifOrientation(file) {
  try {
    const buffer = await file.slice(0, 65536).arrayBuffer();
    const view = new DataView(buffer);

    if (view.getUint16(0) !== 0xFFD8) return 1;

    let offset = 2;
    while (offset < view.byteLength - 2) {
      const marker = view.getUint16(offset);
      offset += 2;

      if (marker === 0xFFE1) { // APP1 (EXIF)
        const length = view.getUint16(offset);
        const exifStart = offset + 2;

        // Check "Exif\0\0"
        if (view.getUint32(exifStart) !== 0x45786966) return 1;

        const tiffStart = exifStart + 6;
        const bigEndian = view.getUint16(tiffStart) === 0x4D4D;

        const getUint16 = (o) => bigEndian ? view.getUint16(o) : view.getUint16(o, true);
        const getUint32 = (o) => bigEndian ? view.getUint32(o) : view.getUint32(o, true);

        const ifdOffset = tiffStart + getUint32(tiffStart + 4);
        const entries = getUint16(ifdOffset);

        for (let i = 0; i < entries; i++) {
          const entryOffset = ifdOffset + 2 + i * 12;
          if (getUint16(entryOffset) === 0x0112) { // Orientation tag
            return getUint16(entryOffset + 8);
          }
        }
        return 1;
      }

      if ((marker & 0xFF00) !== 0xFF00) break;
      const segLen = view.getUint16(offset);
      offset += segLen;
    }
  } catch (e) {
    // Silently fail — no orientation fix needed
  }
  return 1;
}

/**
 * Apply EXIF orientation fix to a canvas context.
 */
function applyOrientation(ctx, width, height, orientation) {
  switch (orientation) {
    case 2: ctx.transform(-1, 0, 0, 1, width, 0); break;
    case 3: ctx.transform(-1, 0, 0, -1, width, height); break;
    case 4: ctx.transform(1, 0, 0, -1, 0, height); break;
    case 5: ctx.transform(0, 1, 1, 0, 0, 0); break;
    case 6: ctx.transform(0, 1, -1, 0, height, 0); break;
    case 7: ctx.transform(0, -1, -1, 0, height, width); break;
    case 8: ctx.transform(0, -1, 1, 0, 0, width); break;
  }
}

/**
 * Process a single image file.
 * Returns { blob, width, height, originalSize, processedSize }
 */
export async function processImage(file, options = {}) {
  const opts = { ...DEFAULTS, ...options };

  // 1. Validate MIME
  const mime = await validateMime(file);
  if (!mime || !opts.allowedTypes.includes(mime)) {
    throw new Error(`Format foto tidak didukung. Gunakan JPG, PNG, atau WebP.`);
  }

  // 2. Validate size
  if (file.size > opts.maxInputSize) {
    const maxMB = (opts.maxInputSize / 1024 / 1024).toFixed(0);
    throw new Error(`Ukuran foto terlalu besar. Maksimal ${maxMB} MB.`);
  }

  // 3. Check if already processed WebP under size limit
  if (mime === 'image/webp' && file.size < 500 * 1024 && file._processed) {
    return {
      blob: file,
      originalSize: file.size,
      processedSize: file.size,
      skipped: true,
    };
  }

  const originalSize = file.size;

  eventBus.emit(Events.ASSET_PROCESSING, { fileName: file.name, status: 'processing' });

  // 4. Read EXIF orientation (JPEG only)
  const orientation = mime === 'image/jpeg' ? await readExifOrientation(file) : 1;
  const needsRotation = orientation >= 5; // 5-8 swap width/height

  // 5. Load image
  const img = await loadImage(file);

  // 6. Calculate dimensions
  let { width, height } = img;
  const maxDim = opts.maxDimension;
  let targetW = width;
  let targetH = height;

  if (width > maxDim || height > maxDim) {
    if (width > height) {
      targetW = maxDim;
      targetH = Math.round(height * (maxDim / width));
    } else {
      targetH = maxDim;
      targetW = Math.round(width * (maxDim / height));
    }
  }

  // 7. Canvas: draw with orientation fix, resize
  const canvas = document.createElement('canvas');
  const canvasW = needsRotation ? targetH : targetW;
  const canvasH = needsRotation ? targetW : targetH;
  canvas.width = canvasW;
  canvas.height = canvasH;

  const ctx = canvas.getContext('2d');

  if (orientation > 1) {
    applyOrientation(ctx, canvasW, canvasH, orientation);
  }

  // Draw resized (EXIF metadata is stripped by canvas re-encode)
  ctx.drawImage(img, 0, 0, targetW, targetH);

  // 8. Convert to WebP
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => b ? resolve(b) : reject(new Error('Gagal mengkonversi foto')),
      opts.outputFormat,
      opts.quality
    );
  });

  // Mark as processed to avoid re-processing
  blob._processed = true;

  eventBus.emit(Events.ASSET_PROCESSED, {
    fileName: file.name,
    originalSize,
    processedSize: blob.size,
    width: canvasW,
    height: canvasH,
  });

  return {
    blob,
    width: canvasW,
    height: canvasH,
    originalSize,
    processedSize: blob.size,
  };
}

/**
 * Process image and auto-crop to a target aspect ratio.
 */
export async function processImageWithCrop(file, aspectRatio = 3/4, options = {}) {
  const opts = { ...DEFAULTS, ...options };

  const mime = await validateMime(file);
  if (!mime || !opts.allowedTypes.includes(mime)) {
    throw new Error('Format foto tidak didukung. Gunakan JPG, PNG, atau WebP.');
  }
  if (file.size > opts.maxInputSize) {
    throw new Error(`Ukuran foto terlalu besar. Maksimal ${(opts.maxInputSize / 1024 / 1024).toFixed(0)} MB.`);
  }

  const orientation = mime === 'image/jpeg' ? await readExifOrientation(file) : 1;
  const img = await loadImage(file);

  let { width, height } = img;

  // Apply crop from center
  let cropW, cropH, cropX, cropY;
  if (width / height > aspectRatio) {
    cropH = height;
    cropW = Math.round(height * aspectRatio);
    cropX = Math.round((width - cropW) / 2);
    cropY = 0;
  } else {
    cropW = width;
    cropH = Math.round(width / aspectRatio);
    cropX = 0;
    cropY = Math.round((height - cropH) / 2);
  }

  // Calculate target size
  const maxDim = opts.maxDimension;
  let targetW = cropW;
  let targetH = cropH;
  if (cropW > maxDim || cropH > maxDim) {
    if (cropW > cropH) {
      targetW = maxDim;
      targetH = Math.round(cropH * (maxDim / cropW));
    } else {
      targetH = maxDim;
      targetW = Math.round(cropW * (maxDim / cropH));
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');

  ctx.drawImage(img, cropX, cropY, cropW, cropH, 0, 0, targetW, targetH);

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => b ? resolve(b) : reject(new Error('Gagal mengkonversi foto')),
      opts.outputFormat,
      opts.quality
    );
  });

  return {
    blob,
    width: targetW,
    height: targetH,
    originalSize: file.size,
    processedSize: blob.size,
  };
}

/**
 * Load an image file into an HTMLImageElement.
 */
function loadImage(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal memuat foto. File mungkin rusak.'));
    };
    img.src = url;
  });
}

/**
 * Format bytes to human-readable string.
 */
export function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
