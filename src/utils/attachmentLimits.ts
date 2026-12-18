/**
 * Upload size limit for chat attachments (#93).
 *
 * The chat server does not document a maximum upload size, so the app enforces
 * its own limit and tells the user *before* sending instead of failing silently.
 * Photos are resized to max. 1280 px PNG (#80) and stay far below this limit,
 * so in practice it applies to PDFs and other documents.
 */
export const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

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
