/**
 * Central security validation for chat attachments and user-typed message text.
 *
 * Every upload path (InputBar web picker, InputBar native DocumentPicker, CameraModal)
 * ends in `attachFile()`, which calls `validateAttachment()` as the single choke point.
 * The module has no React Native imports so it can be unit-tested with plain Node.
 */

/** Maximum decoded attachment size sent to the HSE chat server. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * Maximum size of the source file before it is read into memory.
 * Larger than MAX_UPLOAD_BYTES because large web images are compressed after reading.
 */
export const MAX_SOURCE_BYTES = 15 * 1024 * 1024;

const MAX_NAME_LENGTH = 80;

export type AllowedMime = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp' | 'application/pdf';

export const ALLOWED_TYPES_LABEL = 'JPG, PNG, GIF, WebP oder PDF';

interface FileSignature {
  mime: AllowedMime;
  ext: string;
  matches: (b: Uint8Array) => boolean;
}

function ascii(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.slice(start, end));
}

/** Lab 2, F1: allowlist - only these real file formats (checked by magic bytes) may be uploaded. */
const SIGNATURES: readonly FileSignature[] = [
  { mime: 'image/jpeg', ext: '.jpg', matches: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: 'image/png',
    ext: '.png',
    matches: (b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v),
  },
  { mime: 'image/gif', ext: '.gif', matches: (b) => /^GIF8[79]a$/.test(ascii(b, 0, 6)) },
  { mime: 'image/webp', ext: '.webp', matches: (b) => ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 12) === 'WEBP' },
  { mime: 'application/pdf', ext: '.pdf', matches: (b) => ascii(b, 0, 5) === '%PDF-' },
];

export interface AttachmentInput {
  name: string;
  mimeType: string;
  sizeBytes: number;
  base64DataUrl: string;
}

export type AttachmentValidation =
  | { ok: true; attachment: AttachmentInput & { mimeType: AllowedMime } }
  | { ok: false; reason: string };

function decodeHead(base64: string, byteCount: number): Uint8Array {
  const chars = Math.ceil(byteCount / 3) * 4;
  const binary = globalThis.atob(base64.slice(0, chars));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** Exact number of bytes a base64 payload decodes to. */
export function decodedByteLength(base64: string): number {
  const len = base64.length;
  if (len === 0) return 0;
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.floor((len * 3) / 4) - padding;
}

/** Detects the real file type from its first bytes; returns null for anything not on the allowlist. */
export function detectAllowedType(base64: string): FileSignature | null {
  let head: Uint8Array;
  try {
    head = decodeHead(base64, 12);
  } catch {
    return null;
  }
  return SIGNATURES.find((sig) => sig.matches(head)) ?? null;
}

/**
 * Lab 2, F3: makes a user-supplied file name safe for the `[ATTACHMENT::name::size::kind]` header
 * and for display: removes paths, protocol delimiters (`:`, `[`, `]`), control and bidi
 * characters, double extensions, and forces the extension that matches the real content.
 */
export function sanitizeAttachmentName(rawName: string, ext: string): string {
  const baseName = rawName.split(/[\\/]/).pop() ?? '';
  const withoutExt = baseName.replace(/\.[^.]*$/, '');
  let cleaned = withoutExt
    .normalize('NFC')
    .replace(/[^\p{L}\p{N} _()-]/gu, '_')
    .replace(/_+/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[\s_-]+|[\s_-]+$/g, '');
  const maxBase = MAX_NAME_LENGTH - ext.length;
  if (cleaned.length > maxBase) cleaned = cleaned.slice(0, maxBase).trimEnd();
  return `${cleaned || 'Datei'}${ext}`;
}

/**
 * Lab 2, F2: early size check before a file is read into memory.
 * Returns a user-facing error message, or null if the size is acceptable or unknown.
 */
export function precheckSourceSize(sizeBytes: number | undefined, willCompress: boolean): string | null {
  if (sizeBytes === undefined || !Number.isFinite(sizeBytes)) return null;
  const limit = willCompress ? MAX_SOURCE_BYTES : MAX_UPLOAD_BYTES;
  if (sizeBytes > limit) {
    return `Datei ist zu groß (max. ${Math.round(limit / (1024 * 1024))} MB)`;
  }
  return null;
}

/**
 * Lab 2, F1/F2/F5: validates an attachment against the allowlist (secure default: reject).
 * The client-declared MIME type and data-URL prefix are ignored; the returned
 * attachment uses the type detected from the content and a sanitized name.
 */
export function validateAttachment(input: AttachmentInput): AttachmentValidation {
  const match = /^data:[^;,]*;base64,([\s\S]*)$/i.exec(input.base64DataUrl.trim());
  if (!match) {
    return { ok: false, reason: 'Datei konnte nicht gelesen werden' };
  }
  const payload = (match[1] ?? '').replace(/\s+/g, '');
  const bytes = decodedByteLength(payload);
  if (bytes === 0) {
    return { ok: false, reason: 'Die Datei ist leer' };
  }
  if (bytes > MAX_UPLOAD_BYTES) {
    return { ok: false, reason: `Datei ist zu groß (max. ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB)` };
  }
  const type = detectAllowedType(payload);
  if (!type) {
    return { ok: false, reason: `Dateityp nicht erlaubt. Erlaubt sind ${ALLOWED_TYPES_LABEL}.` };
  }
  return {
    ok: true,
    attachment: {
      name: sanitizeAttachmentName(input.name, type.ext),
      mimeType: type.mime,
      sizeBytes: bytes,
      base64DataUrl: `data:${type.mime};base64,${payload}`,
    },
  };
}

/** In-band tags the app adds itself; users must not be able to type them. */
const RESERVED_PREFIX_REGEX =
  /^(\s*)\[(?=(?:dozent\]|fwd\]|attachment::|reply::|react::|msg_delete::|pin_toggle::))/i;

/**
 * Lab 2, F4: neutralizes reserved protocol tags at the start of user-typed text by replacing the
 * opening `[` with a full-width `［` (U+FF3B). The text still reads the same, but the
 * parser no longer treats it as a lecturer tag, attachment header or command.
 */
export function neutralizeReservedPrefixes(text: string): string {
  return text.replace(RESERVED_PREFIX_REGEX, '$1［');
}
