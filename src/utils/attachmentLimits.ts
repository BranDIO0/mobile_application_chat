/**
 * Upload size limit for chat attachments (#93, #110).
 *
 * The chat server does not document a maximum upload size. Measured on the
 * HSE-Live server (18.12.2026, iPhone/Expo Go, test PDFs):
 * 1.5 MB (1,535,862 bytes) accepted, 1.6 MB (1,638,262 bytes) and 2.0 MB failed
 * with "The network connection was lost".
 * Files are sent as Base64 inside a JSON body (about one third larger), which fits
 * a server limit of 2 MiB per request: 1.5 MB -> ~2.05 MB body, 1.6 MB -> ~2.18 MB body.
 *
 * The limit below is the largest file whose Base64 still fits into 2 MiB,
 * minus 8 KiB for the JSON fields (token, chat id, attachment header) -> about 1.5 MB.
 * Photos are resized to max. 1280 px PNG (#80) and stay far below this limit,
 * so in practice it applies to PDFs and other documents.
 */
const SERVER_REQUEST_LIMIT_BYTES = 2 * 1024 * 1024;
const REQUEST_OVERHEAD_BYTES = 8 * 1024;
export const MAX_ATTACHMENT_BYTES = Math.floor((SERVER_REQUEST_LIMIT_BYTES - REQUEST_OVERHEAD_BYTES) / 4) * 3;

/** Like formatFileSize in roomParser ("8.4 MB"), but "5 MB" instead of "5.0 MB". Kept local so this file has no app imports. */
function formatMegabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
}

/**
 * Returns a user-facing error text if the attachment is too large, otherwise null.
 * Unknown sizes (null/undefined/NaN) are allowed – they are checked again after reading the file.
 */
export function getAttachmentSizeError(
  sizeBytes: number | null | undefined,
  maxBytes: number = MAX_ATTACHMENT_BYTES,
): string | null {
  if (sizeBytes == null || !Number.isFinite(sizeBytes) || sizeBytes <= maxBytes) return null;
  return `Datei ist zu groß (${formatMegabytes(sizeBytes)}, max. ${formatMegabytes(maxBytes)})`;
}

/**
 * Images are converted to a small PNG before sending, so their *original* size
 * must not be rejected up front. Only non-image files are checked before reading.
 */
export function shouldPrecheckSize(mimeType: string | null | undefined, fileName: string): boolean {
  const mime = (mimeType ?? '').toLowerCase();
  if (mime.startsWith('image/')) return false;
  if ((!mime || mime === 'application/octet-stream') && /\.(jpe?g|png|heic|heif|webp|gif|bmp|tiff?)$/i.test(fileName)) {
    return false;
  }
  return true;
}

/**
 * The HSE server drops the connection when a request body is too large; iOS then reports
 * "The network connection was lost". Returns a user-facing text for that case, otherwise null.
 */
export function getUploadErrorMessage(err: unknown): string | null {
  const msg = err instanceof Error ? err.message : typeof err === 'string' ? err : '';
  if (/connection was lost|network request failed while uploading|fetch failed/i.test(msg)) {
    return `Upload abgebrochen. Die Datei ist evtl. zu groß für den Server (max. ${formatMegabytes(MAX_ATTACHMENT_BYTES)}) oder die Verbindung war kurz weg. Tippe auf „Erneut“, um es nochmal zu versuchen.`;
  }
  return null;
}
