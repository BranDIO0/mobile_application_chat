import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

// Conservative upload budget, not a documented HSE server limit.
// Base64 expands this to about 934 KiB before the JSON envelope.
const MAX_CAMERA_PNG_BYTES = 700 * 1024;

/**
 * Prepares the camera's local image for the PNG-only server photo endpoint.
 * Generate Base64 after resizing, so the preview and upload use the same bytes.
 */
export async function prepareCameraPhoto(uri: string, width: number, height: number, preserveTransparency = false) {
  if (width <= 0 || height <= 0 || !Number.isFinite(width) || !Number.isFinite(height)) {
    throw new Error('Foto hat keine gültigen Abmessungen');
  }
  const context = ImageManipulator.manipulate(uri);
  try {
    if (Math.max(width, height) > 1280) {
      context.resize(width >= height ? { width: 1280 } : { height: 1280 });
    }
    const image = await context.renderAsync();
    try {
      // iOS may render camera captures as 16-bit RGBA PNGs even after resizing.
      // A local JPEG round-trip normalizes color depth; only the final PNG is uploaded.
      // Existing PNGs keep alpha instead of passing through JPEG.
      const normalized = await image.saveAsync({ format: preserveTransparency ? SaveFormat.PNG : SaveFormat.JPEG, compress: 0.95 });
      let longestSide = Math.min(1280, Math.max(width, height));
      for (let attempt = 0; attempt < 5; attempt += 1) {
        // Restart from the normalized image to avoid accumulating resize artifacts.
        const pngContext = ImageManipulator.manipulate(normalized.uri);
        let png;
        try {
          if (attempt > 0) {
            pngContext.resize(width >= height ? { width: longestSide } : { height: longestSide });
          }
          const normalizedImage = await pngContext.renderAsync();
          try {
            png = await normalizedImage.saveAsync({ format: SaveFormat.PNG, base64: true });
          } finally {
            normalizedImage.release();
          }
        } finally {
          pngContext.release();
        }
        if (!png.base64) throw new Error('Foto konnte nicht als PNG gespeichert werden');
        const sizeBytes = (png.base64.length * 3) / 4 - (png.base64.endsWith('==') ? 2 : png.base64.endsWith('=') ? 1 : 0);
        if (sizeBytes <= MAX_CAMERA_PNG_BYTES) {
          return {
            uri: png.uri,
            base64DataUrl: `data:image/png;base64,${png.base64}`,
            sizeBytes,
          };
        }
        const factor = Math.min(0.8, Math.sqrt(MAX_CAMERA_PNG_BYTES / sizeBytes) * 0.9);
        longestSide = Math.max(1, Math.floor(longestSide * factor));
      }
      throw new Error('Foto konnte nicht ausreichend verkleinert werden');
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
}
