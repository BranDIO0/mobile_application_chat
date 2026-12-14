import type { FileAtt, Msg } from '../data/catalog';
import { chatApi } from '../api/chatApi';
import { getServerMode } from '../api/mockServer';
import { getCachedMediaBlob, getMediaCacheKey } from './mediaCache';
import { fetchMediaOnDemand } from './mediaDownload';
import { inspectDownloadedBase64, resolveMimeType } from './fileToBase64';
import { formatFileSize } from './roomParser';

/** Loads actual attachment bytes before forwarding; never substitutes a file name for missing media. */
export async function prepareForwardMessage(src: Msg, channelId: string, token: string, offline: boolean) {
  const caption = src.text?.trim() || undefined;
  if (!src.file) return { text: caption ?? '', caption, file: undefined as FileAtt | undefined, photo: undefined as string | undefined, document: undefined as string | undefined };

  const file = src.file;
  let dataUrl = src.rawPayload?.photo ?? src.rawPayload?.file;
  if (!dataUrl && file.url?.startsWith('data:')) dataUrl = file.url;
  if (!dataUrl) dataUrl = (await getCachedMediaBlob(getMediaCacheKey(file, channelId)))?.dataUrl;
  if (!dataUrl) {
    if (offline) throw new Error('Datei ist offline nicht verfügbar. Bitte zuerst herunterladen.');
    // Rebuild authenticated URLs with the current session token.
    const url = file.photoid ? chatApi.photoUrl(file.photoid, token)
      : file.fileid ? chatApi.fileUrl(file.fileid, token) : file.url;
    if (!url) throw new Error('Datei ist nicht verfügbar.');
    dataUrl = (await fetchMediaOnDemand({
      serverMediaUrl: url, fileName: file.name, isImg: file.kind === 'img', serverMode: getServerMode(),
    })).dataUrl;
  }
  const check = inspectDownloadedBase64(dataUrl.split(',')[1] ?? '', resolveMimeType(dataUrl, file.name, file.kind === 'img'));
  if (!check.ok) throw new Error(check.reason);
  // The photo endpoint accepts PNG only. Preserve other image formats via the file endpoint.
  const isPhoto = file.kind === 'img' && check.mime === 'image/png';
  const b64 = check.pureBase64;
  const bytes = b64.length * 3 / 4 - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0);
  const durationSec = file.kind === 'audio' ? file.durationSec : undefined;
  const waveform = file.kind === 'audio' && file.waveform && file.waveform.length >= 8 ? file.waveform : undefined;
  const waveformTag = waveform
    ? waveform.map((n) => String(Math.max(0, Math.min(9, Math.round(n))))).join('')
    : undefined;
  const forwardedFile: FileAtt = {
    name: file.name,
    kind: file.kind,
    size: formatFileSize(bytes),
    ...(durationSec != null ? { durationSec } : {}),
    ...(waveform ? { waveform } : {}),
    url: check.dataUrl,
  };
  const header =
    forwardedFile.kind === 'audio' && durationSec != null
      ? waveformTag
        ? `[ATTACHMENT::${forwardedFile.name}::${forwardedFile.size}::audio::${durationSec}::${waveformTag}]`
        : `[ATTACHMENT::${forwardedFile.name}::${forwardedFile.size}::audio::${durationSec}]`
      : `[ATTACHMENT::${forwardedFile.name}::${forwardedFile.size}::${forwardedFile.kind}]`;
  return {
    text: caption ? `${header} ${caption}` : header,
    caption,
    file: forwardedFile,
    photo: isPhoto ? check.dataUrl : undefined,
    document: isPhoto ? undefined : check.dataUrl,
  };
}
