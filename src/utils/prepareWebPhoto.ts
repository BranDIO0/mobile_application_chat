const MAX_PHOTO_DIMENSION = 1280;
const REAL_PNG_DATA_URL_RE = /^data:image\/png;base64,iVBORw0KGgo/i;

/**
 * Re-encodes photos as real PNG bytes for postmessage.photo, preserving transparency.
 * Small images keep their dimensions; already-valid PNGs within the size limit pass
 * through unchanged so exact pixels/transparency stay intact (and browser canvas
 * anti-fingerprinting cannot alter them). Decode/export failures must stop the upload
 * rather than silently sending an incompatible original image.
 */
export function prepareWebPhotoDataUrl(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const trimmed = dataUrl.trim();
    const image = new window.Image();
    image.onload = () => {
      try {
        const { naturalWidth: width, naturalHeight: height } = image;
        if (!width || !height) throw new Error('Bild hat keine gültigen Abmessungen');
        const scale = Math.min(1, MAX_PHOTO_DIMENSION / Math.max(width, height));
        // Echte PNGs im Größenlimit direkt behalten, damit Transparenz und Pixel nicht über Canvas verändert werden.
        if (scale === 1 && REAL_PNG_DATA_URL_RE.test(trimmed)) {
          resolve(trimmed);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Bild konnte nicht verarbeitet werden');
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const png = canvas.toDataURL('image/png');
        if (!png.startsWith('data:image/png;base64,') || png.endsWith(',')) {
          throw new Error('Bild konnte nicht als PNG gespeichert werden');
        }
        resolve(png);
      } catch (error) {
        reject(error);
      }
    };
    image.onerror = () => reject(new Error('Bild konnte nicht geöffnet werden'));
    image.src = dataUrl;
  });
}
