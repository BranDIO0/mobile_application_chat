import * as FileSystem from 'expo-file-system/legacy';
import { AudioQuality, IOSOutputFormat, type RecordingOptions } from 'expo-audio';
import { Platform } from 'react-native';
import { chatApi } from '../api/chatApi';
import type { FileAtt } from '../data/catalog';
import {
  inspectDownloadedBase64,
  normalizeBase64DataUrl,
  resolveMimeType,
  type SelectedAttachment,
} from './fileToBase64';
import { getCachedMediaBlob, getMediaCacheKey, putCachedMediaBlob } from './mediaCache';
import { fetchMediaOnDemand } from './mediaDownload';
import {
  audioExtensionForMime,
  buildVoiceFileName,
  estimateBase64DataUrlBytes,
  resampleWaveform,
  WAVEFORM_BAR_COUNT,
} from './voiceFormatting';

const activeStoppers = new Set<() => void>();

/** Registers an active audio player/recorder pause callback so only one plays at once. */
export function registerAudioStopper(stopper: () => void): () => void {
  activeStoppers.add(stopper);
  return () => {
    activeStoppers.delete(stopper);
  };
}

/** Pauses every registered audio player except the optionally excluded callback. */
export function pauseOtherAudioPlayers(except?: () => void): void {
  for (const stopper of activeStoppers) {
    if (stopper !== except) {
      try {
        stopper();
      } catch {
        // ignore stale player errors
      }
    }
  }
}

export function getVoiceRecordingOptions(): RecordingOptions {
  const webMime =
    typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
      ? MediaRecorder.isTypeSupported('audio/mp4')
        ? 'audio/mp4'
        : 'audio/webm'
      : 'audio/webm';

  return {
    extension: '.m4a',
    sampleRate: 44100,
    numberOfChannels: 1,
    bitRate: 64000,
    isMeteringEnabled: true,
    android: {
      outputFormat: 'mpeg4',
      audioEncoder: 'aac',
    },
    ios: {
      outputFormat: IOSOutputFormat.MPEG4AAC,
      audioQuality: AudioQuality.HIGH,
      linearPCMBitDepth: 16,
      linearPCMIsBigEndian: false,
      linearPCMIsFloat: false,
    },
    web: {
      mimeType: webMime,
      bitsPerSecond: 64000,
    },
  };
}

async function extractWebAudioWaveform(blob: Blob): Promise<number[] | undefined> {
  const AudioCtx =
    typeof globalThis !== 'undefined'
      ? (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext ??
        (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined;
  if (!AudioCtx) return undefined;

  let ctx: AudioContext | null = null;
  try {
    ctx = new AudioCtx();
    const arrayBuffer = await blob.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer);
    const channelData = audioBuffer.getChannelData(0);
    if (!channelData || channelData.length === 0) return undefined;

    const bucketCount = WAVEFORM_BAR_COUNT;
    const blockSize = Math.max(1, Math.floor(channelData.length / bucketCount));
    const rawPeaks: number[] = [];
    let maxPeak = 0;
    for (let i = 0; i < bucketCount; i++) {
      const start = i * blockSize;
      const end = Math.min(channelData.length, start + blockSize);
      const step = Math.max(1, Math.floor((end - start) / 64));
      let sumSq = 0;
      let count = 0;
      for (let j = start; j < end; j += step) {
        const s = channelData[j] ?? 0;
        sumSq += s * s;
        count++;
      }
      const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
      if (rms > maxPeak) maxPeak = rms;
      rawPeaks.push(rms);
    }
    if (maxPeak <= 0.002) {
      return rawPeaks.map(() => 0);
    }
    const normMax = Math.max(maxPeak, 0.08);
    return rawPeaks.map((rms) => {
      const ratio = Math.min(1, rms / normMax);
      return Math.max(0, Math.min(9, Math.round(Math.pow(ratio, 0.65) * 9)));
    });
  } catch {
    return undefined;
  } finally {
    await ctx?.close().catch(() => {});
  }
}

/** Converts a finished recording URI (Web blob or Native file) into an uploadable SelectedAttachment. */
export async function prepareRecordedVoiceAttachment(
  uri: string,
  durationMillis: number,
  recordedSamples?: number[],
): Promise<SelectedAttachment> {
  let mimeType = Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4';
  let base64DataUrl: string;
  let waveform =
    recordedSamples && recordedSamples.length >= 2
      ? resampleWaveform(recordedSamples, WAVEFORM_BAR_COUNT)
      : undefined;

  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    const blob = await res.blob();
    const [rawDataUrl, webWaveform] = await Promise.all([
      new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error ?? new Error('Audio konnte nicht gelesen werden'));
        reader.readAsDataURL(blob);
      }),
      waveform ? Promise.resolve(waveform) : extractWebAudioWaveform(blob),
    ]);
    if (webWaveform) waveform = webWaveform;
    const cleanMime = (blob.type || mimeType).split(';')[0]?.trim().toLowerCase();
    if (cleanMime && cleanMime.startsWith('audio/')) {
      mimeType = cleanMime;
    }
    base64DataUrl = normalizeBase64DataUrl(rawDataUrl, mimeType);
  } else {
    const lowerUri = uri.toLowerCase();
    if (lowerUri.endsWith('.webm')) mimeType = 'audio/webm';
    else if (lowerUri.endsWith('.ogg')) mimeType = 'audio/ogg';
    else if (lowerUri.endsWith('.wav')) mimeType = 'audio/wav';
    else mimeType = 'audio/mp4';

    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    base64DataUrl = normalizeBase64DataUrl(base64, mimeType);
  }

  const sizeBytes = estimateBase64DataUrlBytes(base64DataUrl);
  if (sizeBytes <= 0) {
    throw new Error('Aufnahme ist leer');
  }

  return {
    name: buildVoiceFileName(mimeType),
    mimeType,
    sizeBytes,
    base64DataUrl,
    durationSec: Math.max(1, Math.round(durationMillis / 1000)),
    ...(waveform ? { waveform } : {}),
  };
}

async function ensureNativePlayableUri(
  dataUrl: string,
  file: FileAtt,
  channelId: string,
): Promise<string> {
  if (Platform.OS === 'web') return dataUrl;
  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!baseDir) return dataUrl;

  const mime = resolveMimeType(dataUrl, file.name, false);
  const ext = audioExtensionForMime(mime);
  const safeKey = getMediaCacheKey(file, channelId).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const targetUri = `${baseDir}hey_voice_${safeKey}${ext}`;
  const info = await FileSystem.getInfoAsync(targetUri);
  if (info.exists) return targetUri;

  const b64Part = (dataUrl.split(',')[1] ?? '').replace(/\s+/g, '');
  const inspected = inspectDownloadedBase64(b64Part, mime);
  if (!inspected.ok) throw new Error(inspected.reason);

  await FileSystem.writeAsStringAsync(targetUri, inspected.pureBase64, {
    encoding: FileSystem.EncodingType.Base64,
  });
  return targetUri;
}

/** Resolves inline, cached, or server-stored audio into a cross-platform playable URI. */
export async function loadChatAudio(
  file: FileAtt,
  channelId: string,
  token: string | null,
  serverMode: string,
  offline: boolean,
  retry = false,
): Promise<string> {
  if (file.url?.startsWith('data:')) {
    return ensureNativePlayableUri(file.url, file, channelId);
  }

  const key = getMediaCacheKey(file, channelId);
  if (!retry || offline) {
    const cached = await getCachedMediaBlob(key);
    if (cached) {
      return ensureNativePlayableUri(cached.dataUrl, file, channelId);
    }
  }

  if (offline) {
    throw new Error('Sprachnachricht ist offline nicht verfügbar.');
  }

  const url = file.fileid && token ? chatApi.fileUrl(file.fileid, token) : file.url;
  if (!url || url === '#') {
    throw new Error('Sprachnachricht ist nicht verfügbar.');
  }

  const result = await fetchMediaOnDemand({
    serverMediaUrl: url,
    fileName: file.name,
    isImg: false,
    serverMode,
  });
  await putCachedMediaBlob(key, file.name, 'audio', result.dataUrl);
  return ensureNativePlayableUri(result.dataUrl, file, channelId);
}
