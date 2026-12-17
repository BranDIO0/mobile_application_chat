export function formatAudioDuration(seconds?: number): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds < 0) {
    return '0:00';
  }
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function audioExtensionForMime(mimeType: string): string {
  const clean = mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
  if (clean === 'audio/mp4' || clean === 'audio/x-m4a') return '.m4a';
  if (clean === 'audio/webm') return '.webm';
  if (clean === 'audio/ogg' || clean === 'audio/opus') return '.ogg';
  if (clean === 'audio/mpeg') return '.mp3';
  if (clean === 'audio/wav') return '.wav';
  if (clean === 'audio/aac') return '.aac';
  return '.m4a';
}

export function buildVoiceFileName(mimeType: string, timestamp = Date.now()): string {
  return `Sprachnachricht_${timestamp}${audioExtensionForMime(mimeType)}`;
}

export function estimateBase64DataUrlBytes(dataUrl: string): number {
  const b64 = (dataUrl.split(',')[1] ?? '').replace(/\s+/g, '');
  if (!b64) return 0;
  const padding = b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((b64.length * 3) / 4) - padding);
}

export const WAVEFORM_BAR_COUNT = 30;

/** Maps expo-audio metering dBFS (-55..0) into a 0..9 speech level. */
export function normalizeMeteringDb(db?: number): number {
  if (db == null || !Number.isFinite(db)) return 1;
  const clamped = Math.max(-55, Math.min(-4, db));
  const linear = (clamped - -55) / (-4 - -55);
  const curved = Math.pow(linear, 0.85);
  return Math.max(0, Math.min(9, Math.round(curved * 9)));
}

/** Resamples recorded amplitude samples into a fixed-length 0..9 waveform bar array. */
export function resampleWaveform(samples: number[], targetCount = WAVEFORM_BAR_COUNT): number[] {
  if (samples.length === 0 || targetCount <= 0) return [];
  if (samples.length === 1) {
    const v = Math.max(0, Math.min(9, Math.round(samples[0]!)));
    return Array.from({ length: targetCount }, () => v);
  }
  const out: number[] = [];
  if (samples.length >= targetCount) {
    for (let i = 0; i < targetCount; i++) {
      const start = Math.floor((i * samples.length) / targetCount);
      const end = Math.max(start + 1, Math.floor(((i + 1) * samples.length) / targetCount));
      let peak = 0;
      let sum = 0;
      for (let j = start; j < end; j++) {
        const val = Math.max(0, Math.min(9, samples[j] ?? 0));
        if (val > peak) peak = val;
        sum += val;
      }
      const avg = sum / (end - start);
      out.push(Math.max(0, Math.min(9, Math.round(peak * 0.65 + avg * 0.35))));
    }
    return out;
  }
  for (let i = 0; i < targetCount; i++) {
    const pos = (i * (samples.length - 1)) / Math.max(1, targetCount - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(samples.length - 1, Math.ceil(pos));
    const frac = pos - lo;
    const val = (samples[lo] ?? 0) * (1 - frac) + (samples[hi] ?? 0) * frac;
    out.push(Math.max(0, Math.min(9, Math.round(val))));
  }
  return out;
}

export function encodeWaveform(levels: number[]): string {
  return levels
    .map((n) => String(Math.max(0, Math.min(9, Math.round(Number.isFinite(n) ? n : 0)))))
    .join('');
}

export function decodeWaveform(raw?: string): number[] | undefined {
  if (!raw || !/^[0-9]{8,48}$/.test(raw)) return undefined;
  return Array.from(raw, (ch) => Number(ch));
}

export function buildFallbackWaveform(seed: string, targetCount = WAVEFORM_BAR_COUNT): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < targetCount; i++) {
    hash ^= (i + 1) * 374761393;
    hash = Math.imul(hash, 668265263);
    const norm = ((hash >>> 0) % 100) / 100;
    const envelope = Math.sin((i / Math.max(1, targetCount - 1)) * Math.PI);
    const level = Math.round(1 + norm * (4 + envelope * 4));
    bars.push(Math.max(1, Math.min(9, level)));
  }
  return bars;
}

