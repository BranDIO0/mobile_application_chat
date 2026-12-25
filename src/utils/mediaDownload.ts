import { Platform, Share } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import { getAccessToken } from '../api/client';
import {
  dataUrlToBlob,
  ensureSafeFileName,
  getHeaderCaseInsensitive,
  inspectDownloadedBase64,
  resolveMimeType,
  triggerWebBlobDownload,
} from './fileToBase64';
import { PermissionBlockedError } from './permissionSettings';

let tempDirCounter = 0;

/** Creates a unique temp subfolder so downloaded/shared files keep their original filename. */
export async function createTempMediaPath(safeName: string): Promise<string> {
  const rawBase = FileSystem.cacheDirectory ?? FileSystem.documentDirectory ?? '';
  const baseDir = rawBase && !rawBase.endsWith('/') ? `${rawBase}/` : rawBase;
  tempDirCounter += 1;
  // Zeitstempel als Unterordner nutzen, damit der Dateiname unverändert bleibt.
  const folder = `${baseDir}media_${Date.now()}_${tempDirCounter}/`;
  await FileSystem.makeDirectoryAsync(folder, { intermediates: true });
  return `${folder}${safeName}`;
}

export function buildMediaAuthHeaders(serverMode: string): Record<string, string> {
  const headers: Record<string, string> = {};
  if (serverMode === 'live') {
    const accessTok = getAccessToken();
    if (accessTok) headers['X-Access-Token'] = accessTok;
  }
  return headers;
}

/**
 * Downloads a photo/file on-demand from `getphoto` / `getfile` (Web or Native)
 * and validates its real binary magic bytes so PHP's default `text/html` header
 * never breaks valid JPEGs/PNGs/PDFs.
 */
export async function fetchMediaOnDemand(params: {
  serverMediaUrl: string;
  fileName: string;
  isImg: boolean;
  serverMode: string;
}): Promise<{ dataUrl: string; localFileUri: string | null }> {
  const { serverMediaUrl, fileName, isImg, serverMode } = params;
  const headers = buildMediaAuthHeaders(serverMode);

  if (Platform.OS === 'web') {
    const res = await fetch(serverMediaUrl, { headers, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    const rawDataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
    const b64Part = rawDataUrl.split(',')[1] ?? '';
    const fallbackMime = resolveMimeType(res.headers.get('content-type'), fileName, isImg);
    const inspected = inspectDownloadedBase64(b64Part, fallbackMime);
    if (!inspected.ok) throw new Error(inspected.reason);
    return { dataUrl: inspected.dataUrl, localFileUri: null };
  }

  const safeName = ensureSafeFileName(fileName, isImg ? 'image/jpeg' : 'application/pdf', isImg);
  const dest = await createTempMediaPath(safeName);
  const dl = await FileSystem.downloadAsync(serverMediaUrl, dest, { headers });
  if (dl.status < 200 || dl.status >= 300) {
    await FileSystem.deleteAsync(dl.uri, { idempotent: true }).catch(() => {});
    throw new Error(`Server antwortete mit HTTP ${dl.status}`);
  }
  const ct = getHeaderCaseInsensitive(dl.headers, 'content-type');
  const fallbackMime = resolveMimeType(ct, fileName, isImg);
  const b64 = await FileSystem.readAsStringAsync(dl.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const inspected = inspectDownloadedBase64(b64, fallbackMime);
  if (!inspected.ok) {
    await FileSystem.deleteAsync(dl.uri, { idempotent: true }).catch(() => {});
    throw new Error(inspected.reason);
  }
  if (inspected.pureBase64 !== b64.replace(/\s+/g, '')) {
    await FileSystem.writeAsStringAsync(dl.uri, inspected.pureBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  }
  return { dataUrl: inspected.dataUrl, localFileUri: dl.uri };
}

/** Ensures a valid binary file exists in native cacheDirectory for saving or sharing. */
export async function ensureNativeBinaryFile(params: {
  localFileUri: string | null;
  sourceUrl: string;
  mime: string;
  safeName: string;
  serverMode: string;
}): Promise<string> {
  const { localFileUri, sourceUrl, mime, safeName, serverMode } = params;
  if (localFileUri) {
    const info = await FileSystem.getInfoAsync(localFileUri);
    if (info.exists) {
      if (localFileUri.endsWith(`/${safeName}`)) return localFileUri;
      const targetPath = await createTempMediaPath(safeName);
      await FileSystem.copyAsync({ from: localFileUri, to: targetPath });
      return targetPath;
    }
  }

  const targetPath = await createTempMediaPath(safeName);

  if (sourceUrl.startsWith('data:')) {
    const b64 = (sourceUrl.split(',')[1] ?? '').replace(/\s+/g, '');
    const inspected = inspectDownloadedBase64(b64, mime);
    if (!inspected.ok) throw new Error(inspected.reason);
    await FileSystem.writeAsStringAsync(targetPath, inspected.pureBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return targetPath;
  }

  const headers = buildMediaAuthHeaders(serverMode);
  const dl = await FileSystem.downloadAsync(sourceUrl, targetPath, { headers });
  if (dl.status < 200 || dl.status >= 300) {
    throw new Error(`Server antwortete mit HTTP ${dl.status}`);
  }
  const b64 = await FileSystem.readAsStringAsync(dl.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const inspected = inspectDownloadedBase64(b64, mime);
  if (!inspected.ok) throw new Error(inspected.reason);
  if (inspected.pureBase64 !== b64.replace(/\s+/g, '')) {
    await FileSystem.writeAsStringAsync(dl.uri, inspected.pureBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });
  }
  return dl.uri;
}

/** Saves an image directly into the phone's Gallery (or downloads on Web / Android SAF for PDFs). */
export async function saveMediaToDevice(params: {
  sourceUrl: string;
  localFileUri: string | null;
  fileName: string;
  isImg: boolean;
  serverMode: string;
}): Promise<{ savedMessage: string; newLocalUri?: string }> {
  const { sourceUrl, localFileUri, fileName, isImg, serverMode } = params;
  const mime = resolveMimeType(sourceUrl, fileName, isImg);
  const safeName = ensureSafeFileName(fileName, mime, isImg);

  if (Platform.OS === 'web') {
    const blob = sourceUrl.startsWith('data:')
      ? dataUrlToBlob(sourceUrl)
      : await fetch(sourceUrl, {
          headers: buildMediaAuthHeaders(serverMode),
          cache: 'no-store',
        }).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.blob();
        });
    triggerWebBlobDownload(blob, safeName);
    return { savedMessage: `${safeName} heruntergeladen` };
  }

  const fileUri = await ensureNativeBinaryFile({
    localFileUri,
    sourceUrl,
    mime,
    safeName,
    serverMode,
  });

  if (isImg) {
    const perm = await MediaLibrary.requestPermissionsAsync(true);
    if (!perm.granted) {
      if (perm.canAskAgain === false) {
        // iOS/Android fragen nicht erneut – nur über die Einstellungen lösbar (#92).
        throw new PermissionBlockedError(
          'photos',
          'Der Zugriff auf deine Fotos wurde abgelehnt. Du kannst ihn in den Einstellungen wieder erlauben.',
        );
      }
      throw new Error('Bitte Zugriff auf Fotos/Galerie erlauben, um das Bild zu speichern');
    }

    // Album-APIs brauchen Lesezugriff; bei „Nur Fotos hinzufügen“ nur saveToLibraryAsync nutzen.
    const fullPerm = await MediaLibrary.getPermissionsAsync(false).catch(() => null);
    const canManageAlbums = Boolean(
      fullPerm?.granted && (Platform.OS !== 'ios' || fullPerm.accessPrivileges === 'all'),
    );

    if (!canManageAlbums) {
      await MediaLibrary.saveToLibraryAsync(fileUri);
      return {
        savedMessage: `${safeName} in der Galerie gespeichert`,
        newLocalUri: fileUri,
      };
    }

    const asset = await MediaLibrary.createAssetAsync(fileUri);
    let savedToAlbum = false;
    try {
      const existingAlbum = await MediaLibrary.getAlbumAsync('HEy! Chat');
      if (existingAlbum) {
        savedToAlbum = await MediaLibrary.addAssetsToAlbumAsync(asset, existingAlbum, false);
      } else {
        const createdAlbum = await MediaLibrary.createAlbumAsync('HEy! Chat', asset, false);
        savedToAlbum = Boolean(createdAlbum);
      }
    } catch {
      savedToAlbum = false;
    }

    return {
      savedMessage: savedToAlbum
        ? `${safeName} im Album „HEy! Chat“ (Galerie) gespeichert`
        : `${safeName} in der Galerie gespeichert`,
      newLocalUri: fileUri,
    };
  }

  if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
    const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!perm.granted) return { savedMessage: '', newLocalUri: fileUri };
    const b64 = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    const destUri = await FileSystem.StorageAccessFramework.createFileAsync(
      perm.directoryUri,
      safeName,
      mime,
    );
    await FileSystem.writeAsStringAsync(destUri, b64, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return { savedMessage: `${safeName} gespeichert`, newLocalUri: fileUri };
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: mime,
      dialogTitle: fileName,
      UTI: 'com.adobe.pdf',
    });
  }
  return { savedMessage: `${safeName} bereit zum Sichern`, newLocalUri: fileUri };
}

/** Opens the native OS Share Sheet for the photo/file. */
export async function shareMediaFile(params: {
  sourceUrl: string;
  localFileUri: string | null;
  fileName: string;
  isImg: boolean;
  serverMode: string;
}): Promise<string | undefined> {
  const { sourceUrl, localFileUri, fileName, isImg, serverMode } = params;
  const mime = resolveMimeType(sourceUrl, fileName, isImg);
  const safeName = ensureSafeFileName(fileName, mime, isImg);

  const fileUri = await ensureNativeBinaryFile({
    localFileUri,
    sourceUrl,
    mime,
    safeName,
    serverMode,
  });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(fileUri, {
      mimeType: mime,
      dialogTitle: fileName,
      UTI: isImg ? 'public.image' : 'com.adobe.pdf',
    });
  } else {
    await Share.share({ message: fileName, url: fileUri });
  }
  return fileUri;
}
