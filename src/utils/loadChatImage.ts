import type { FileAtt } from '../data/catalog';
import { chatApi } from '../api/chatApi';
import { getCachedMediaBlob, getMediaCacheKey, putCachedMediaBlob } from './mediaCache';
import { fetchMediaOnDemand } from './mediaDownload';

/** Resolve inline media or cached bytes before downloading with the current session token. */
export async function loadChatImage(file: FileAtt, channelId: string, token: string | null, serverMode: string, offline: boolean, retry = false): Promise<string> {
  if (file.url?.startsWith('data:')) return file.url;
  const key = getMediaCacheKey(file, channelId);
  if (!retry || offline) {
    const cached = await getCachedMediaBlob(key);
    if (cached) return cached.dataUrl;
  }
  if (offline) throw new Error('Bild ist offline nicht verfügbar.');
  const url = file.photoid && token ? chatApi.photoUrl(file.photoid, token)
    : file.fileid && token ? chatApi.fileUrl(file.fileid, token) : file.url;
  if (!url || url === '#') throw new Error('Bild ist nicht verfügbar.');
  const result = await fetchMediaOnDemand({ serverMediaUrl: url, fileName: file.name, isImg: true, serverMode });
  await putCachedMediaBlob(key, file.name, 'img', result.dataUrl);
  return result.dataUrl;
}
