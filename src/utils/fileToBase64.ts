import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

export interface SelectedAttachment {
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64DataUrl: string;
}

const MAX_WEB_IMAGE_DIM = 1440;
const WEB_COMPRESS_THRESHOLD_BYTES = 700 * 1024;

/**
 * Ensures a raw base64 string or existing data URL has exactly one valid
 * `data:<mime>;base64,...` prefix (avoids double-prefixing on Web/Expo).
 */
export function normalizeBase64DataUrl(raw: string, mimeType = 'image/jpeg'): string {
  const trimmed = raw.trim();
  if (/^data:[^;]+;base64,/i.test(trimmed)) {
    return trimmed;
  }
  return `data:${mimeType};base64,${trimmed}`;
}

/**
 * Compresses large images on Web via an offscreen canvas (max 1440px, JPEG 0.78)
 * so PC uploads never exceed the HSE chat server's POST payload limit.
 */
async function compressWebImageDataUrl(dataUrl: string, mimeType: string): Promise<string> {
  if (Platform.OS !== 'web' || typeof document === 'undefined' || !mimeType.startsWith('image/')) {
    return dataUrl;
  }
  const approxBytes = Math.round((dataUrl.length * 3) / 4);
  if (approxBytes <= WEB_COMPRESS_THRESHOLD_BYTES) {
    return dataUrl;
  }

  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      try {
        let { naturalWidth: w, naturalHeight: h } = img;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }
        if (w > MAX_WEB_IMAGE_DIM || h > MAX_WEB_IMAGE_DIM) {
          const ratio = Math.min(MAX_WEB_IMAGE_DIM / w, MAX_WEB_IMAGE_DIM / h);
          w = Math.max(1, Math.round(w * ratio));
          h = Math.max(1, Math.round(h * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL('image/jpeg', 0.78);
        resolve(compressed.length < dataUrl.length ? compressed : dataUrl);
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

/** Reads a browser DOM File into a (compressed if large image) data URL. */
export async function webFileToAttachment(file: File): Promise<SelectedAttachment> {
  // Lab 2, F5: an unknown type is NOT assumed to be an image (secure default). The real type is
  // determined later from the file content by validateAttachment().
  const mime = file.type || 'application/octet-stream';
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Datei konnte nicht gelesen werden'));
    reader.readAsDataURL(file);
  });
  const finalDataUrl = await compressWebImageDataUrl(rawDataUrl, mime);
  const finalMime = finalDataUrl.match(/^data:([^;]+);base64,/i)?.[1] ?? mime;
  const sizeBytes = Math.round(((finalDataUrl.split(',')[1]?.length ?? 0) * 3) / 4) || file.size;
  return {
    name: file.name,
    mimeType: finalMime,
    sizeBytes,
    base64DataUrl: finalDataUrl,
  };
}

/** Opens a native browser file chooser on Web (reliable across Chrome, Edge, Firefox, Safari). */
export function pickWebFile(accept = 'image/*,application/pdf,.pdf'): Promise<File | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.style.display = 'none';
    let settled = false;
    const finish = (file: File | null) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(file);
    };
    input.onchange = () => finish(input.files?.[0] ?? null);
    input.oncancel = () => finish(null);
    document.body.appendChild(input);
    input.click();
  });
}

/**
 * Converts a native file URI (from expo-camera, expo-image-picker, or expo-document-picker)
 * or a Web data URL / blob URI into a base64 data URL (`data:<mime>;base64,...`) expected by `postmessage`.
 */
export async function uriToBase64DataUrl(uri: string, mimeType = 'image/jpeg'): Promise<string> {
  if (uri.startsWith('data:')) {
    return compressWebImageDataUrl(uri, mimeType);
  }

  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    const blob = await res.blob();
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    return compressWebImageDataUrl(rawDataUrl, blob.type || mimeType);
  }

  const base64 = await FileSystem.readAsStringAsync(uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return normalizeBase64DataUrl(base64, mimeType);
}

export function getHeaderCaseInsensitive(
  headers: Record<string, string> | undefined,
  name: string,
): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() === target) return String(v);
  }
  return '';
}

export function resolveMimeType(
  dataUrlOrMime: string | null | undefined,
  fileName: string,
  isImg: boolean,
): string {
  if (dataUrlOrMime) {
    const dataMatch = dataUrlOrMime.match(/^data:([^;]+);base64,/i);
    if (dataMatch?.[1]) return dataMatch[1].toLowerCase();
    const cleaned = dataUrlOrMime.split(';')[0]?.trim().toLowerCase();
    if (
      cleaned &&
      cleaned.includes('/') &&
      !cleaned.includes('text/html') &&
      !cleaned.includes('json')
    ) {
      return cleaned;
    }
  }
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.gif')) return 'image/gif';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return isImg ? 'image/jpeg' : 'application/pdf';
}

export function ensureSafeFileName(fileName: string, mime: string, isImg: boolean): string {
  const cleaned = fileName.replace(/[^a-zA-Z0-9._-]/g, '_') || (isImg ? 'foto.jpg' : 'datei.pdf');
  if (/\.[a-z0-9]{2,5}$/i.test(cleaned)) return cleaned;
  const ext =
    mime === 'image/png'
      ? '.png'
      : mime === 'image/webp'
        ? '.webp'
        : mime === 'application/pdf'
          ? '.pdf'
          : isImg
            ? '.jpg'
            : '.pdf';
  return `${cleaned}${ext}`;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, b64 = ''] = dataUrl.split(',');
  const mime = header?.match(/^data:([^;]+);base64$/i)?.[1] ?? 'application/octet-stream';
  const binary = atob(b64.replace(/\s+/g, ''));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export function triggerWebBlobDownload(blob: Blob, fileName: string): void {
  const blobUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = blobUrl;
  a.download = fileName;
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(blobUrl), 4000);
}

/**
 * Inspects base64 magic bytes to identify the real MIME type even when PHP
 * serves binary images with a default `text/html` Content-Type header.
 * Also detects HTML/JSON error payloads and base64-wrapped data URLs.
 */
export function inspectDownloadedBase64(
  rawBase64: string,
  fallbackMime: string,
): { ok: true; dataUrl: string; mime: string; pureBase64: string } | { ok: false; reason: string } {
  const clean = rawBase64.replace(/\s+/g, '');
  if (!clean) {
    return { ok: false, reason: 'Leere Server-Antwort' };
  }

  // Known binary magic byte signatures in Base64
  if (clean.startsWith('/9j/')) {
    return { ok: true, mime: 'image/jpeg', pureBase64: clean, dataUrl: `data:image/jpeg;base64,${clean}` };
  }
  if (clean.startsWith('iVBORw0KGgo')) {
    return { ok: true, mime: 'image/png', pureBase64: clean, dataUrl: `data:image/png;base64,${clean}` };
  }
  if (clean.startsWith('R0lGOD')) {
    return { ok: true, mime: 'image/gif', pureBase64: clean, dataUrl: `data:image/gif;base64,${clean}` };
  }
  if (clean.startsWith('UklGR')) {
    return { ok: true, mime: 'image/webp', pureBase64: clean, dataUrl: `data:image/webp;base64,${clean}` };
  }
  if (clean.startsWith('JVBERi0')) {
    return { ok: true, mime: 'application/pdf', pureBase64: clean, dataUrl: `data:application/pdf;base64,${clean}` };
  }

  // Decode the first ~120 chars to check for plain-text data URL or HTML/JSON error
  try {
    const sampleLen = Math.min(clean.length, 160);
    const sample = atob(clean.slice(0, sampleLen - (sampleLen % 4)));
    const trimmed = sample.trim();
    if (/^data:([^;]+);base64,/i.test(trimmed)) {
      const fullText = atob(clean).trim();
      const m = fullText.match(/^data:([^;]+);base64,([\s\S]+)$/i);
      if (m?.[1] && m[2]) {
        const innerB64 = m[2].replace(/\s+/g, '');
        return { ok: true, mime: m[1].toLowerCase(), pureBase64: innerB64, dataUrl: `data:${m[1].toLowerCase()};base64,${innerB64}` };
      }
    }
    if (/^<!doctype|^<html/i.test(trimmed)) {
      return { ok: false, reason: 'Server lieferte eine HTML-Fehlerseite statt der Datei' };
    }
    if (trimmed.startsWith('{') && trimmed.includes('"status"') && trimmed.includes('error')) {
      return { ok: false, reason: 'Datei auf dem Server nicht gefunden' };
    }
  } catch {
    // Binary payload not decodable as ASCII text — treat as valid binary with fallbackMime
  }

  return {
    ok: true,
    mime: fallbackMime,
    pureBase64: clean,
    dataUrl: `data:${fallbackMime};base64,${clean}`,
  };
}
