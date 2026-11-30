import { useCallback, useEffect, useState } from 'react';
import type { FileAtt } from '../../data/catalog';
import {
  getCachedMediaBlob,
  getMediaCacheKey,
  getMediaCacheStats,
  listCachedMediaKeys,
  pruneOldMediaCache,
  putCachedMediaBlob,
  type MediaCacheStats,
} from '../../utils/mediaCache';

/**
 * Manages on-demand local media caching with automatic 14-day TTL & 25-item / 15-MB LRU pruning.
 */
export function useMediaCache(toast: (text: string) => void) {
  const [mediaCacheStats, setMediaCacheStats] = useState<MediaCacheStats>({
    count: 0,
    totalBytes: 0,
    maxItems: 25,
    maxBytes: 15 * 1024 * 1024,
  });
  const [cachedMediaKeys, setCachedMediaKeys] = useState<Set<string>>(() => new Set());

  const refreshMediaCacheInfo = useCallback(async () => {
    const [stats, keys] = await Promise.all([getMediaCacheStats(), listCachedMediaKeys()]);
    setMediaCacheStats(stats);
    setCachedMediaKeys(keys);
  }, []);

  useEffect(() => {
    void pruneOldMediaCache().then(() => refreshMediaCacheInfo());
  }, [refreshMediaCacheInfo]);

  const cacheMediaOnDemand = useCallback(
    async (file: FileAtt, channelId: string, dataUrl: string) => {
      const key = getMediaCacheKey(file, channelId);
      await putCachedMediaBlob(key, file.name, file.kind, dataUrl);
      await refreshMediaCacheInfo();
    },
    [refreshMediaCacheInfo],
  );

  const loadMediaFromCache = useCallback(
    async (file: FileAtt, channelId: string): Promise<string | null> => {
      const key = getMediaCacheKey(file, channelId);
      const entry = await getCachedMediaBlob(key);
      if (entry) {
        await refreshMediaCacheInfo();
        return entry.dataUrl;
      }
      return null;
    },
    [refreshMediaCacheInfo],
  );

  const isMediaCachedLocally = useCallback(
    (file: FileAtt, channelId: string): boolean => {
      const key = getMediaCacheKey(file, channelId);
      return cachedMediaKeys.has(key);
    },
    [cachedMediaKeys],
  );

  const clearOldMediaCache = useCallback(
    async (keepMaxItems = 0) => {
      const evicted = await pruneOldMediaCache(keepMaxItems);
      await refreshMediaCacheInfo();
      toast(
        evicted > 0
          ? `${evicted} ältere Mediendatei(en) aus lokalem Speicher entfernt`
          : 'Lokaler Medien-Speicher ist bereits aufgeräumt',
      );
      return evicted;
    },
    [refreshMediaCacheInfo, toast],
  );

  return {
    mediaCacheStats,
    cachedMediaKeys,
    cacheMediaOnDemand,
    loadMediaFromCache,
    isMediaCachedLocally,
    clearOldMediaCache,
    refreshMediaCacheInfo,
  };
}
