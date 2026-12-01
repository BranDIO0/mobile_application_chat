import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  AlertCircle,
  Check,
  CloudDownload,
  Download,
  FileText,
  Image as ImageIcon,
  Share2,
} from 'lucide-react-native';
import { chatApi } from '../../api/chatApi';
import { SubHeader } from '../../components/Layout';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { inspectDownloadedBase64, resolveMimeType } from '../../utils/fileToBase64';
import {
  fetchMediaOnDemand,
  saveMediaToDevice,
  shareMediaFile,
} from '../../utils/mediaDownload';

export function FileView() {
  const { openFileState, toast } = useUI();
  const { token, serverMode } = useAuthContext();
  const {
    channel,
    moduleOf,
    loadMediaFromCache,
    cacheMediaOnDemand,
    isMediaCachedLocally,
    isOffline,
  } = useServerState();
  const { colors, fs, radii } = useTheme();
  const { file, sharedBy, channelId } = openFileState;
  const ch = channel(channelId);
  const mod = moduleOf(ch);
  const isImg = file.kind === 'img';
  const ext = file.name.split('.').pop()?.toUpperCase();
  const cachedLocally = isMediaCachedLocally(file, channelId);

  const [resolvedUrl, setResolvedUrl] = useState<string | null>(() =>
    file.url && file.url.startsWith('data:') ? file.url : null,
  );
  const [localFileUri, setLocalFileUri] = useState<string | null>(null);
  const [loadingOnDemand, setLoadingOnDemand] = useState<boolean>(false);
  const [busyAction, setBusyAction] = useState<'save' | 'share' | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [fromLocalCache, setFromLocalCache] = useState<boolean>(() =>
    Boolean(file.url && file.url.startsWith('data:')),
  );

  const serverMediaUrl =
    file.photoid && token
      ? chatApi.photoUrl(file.photoid, token)
      : file.fileid && token
        ? chatApi.fileUrl(file.fileid, token)
        : file.url && file.url !== '#'
          ? file.url
          : undefined;

  useEffect(() => {
    let cancelled = false;

    const loadOnDemand = async () => {
      setLoadError(null);
      setLocalFileUri(null);

      // 1. Direct inline data URL (optimistic upload or Mockup mode)
      const inlineDataUrl =
        file.url?.startsWith('data:')
          ? file.url
          : serverMediaUrl?.startsWith('data:')
            ? serverMediaUrl
            : null;
      if (inlineDataUrl) {
        setResolvedUrl(inlineDataUrl);
        setFromLocalCache(true);
        await cacheMediaOnDemand(file, channelId, inlineDataUrl);
        return;
      }

      // 2. Local LRU cache (ignore corrupted non-binary entries from earlier bug)
      const cachedDataUrl = await loadMediaFromCache(file, channelId);
      if (cancelled) return;
      if (cachedDataUrl) {
        const b64Part = cachedDataUrl.split(',')[1] ?? '';
        const check = inspectDownloadedBase64(
          b64Part,
          resolveMimeType(cachedDataUrl, file.name, isImg),
        );
        if (check.ok) {
          setResolvedUrl(check.dataUrl);
          setFromLocalCache(true);
          return;
        }
      }

      if (!serverMediaUrl || isOffline) {
        setResolvedUrl(null);
        setFromLocalCache(false);
        return;
      }

      // 3. On-demand download from server (getphoto / getfile)
      setLoadingOnDemand(true);
      try {
        const result = await fetchMediaOnDemand({
          serverMediaUrl,
          fileName: file.name,
          isImg,
          serverMode,
        });
        if (cancelled) return;
        setLocalFileUri(result.localFileUri);
        setResolvedUrl(result.dataUrl);
        setFromLocalCache(true);
        await cacheMediaOnDemand(file, channelId, result.dataUrl);
      } catch (err) {
        console.warn('[HEy! Media] On-Demand-Download fehlgeschlagen:', err);
        if (!cancelled) {
          setResolvedUrl(null);
          setFromLocalCache(false);
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Datei konnte nicht vom Server geladen werden.',
          );
        }
      } finally {
        if (!cancelled) setLoadingOnDemand(false);
      }
    };
    void loadOnDemand();
    return () => {
      cancelled = true;
    };
  }, [file, channelId, isImg, serverMediaUrl, isOffline, serverMode, loadMediaFromCache, cacheMediaOnDemand]);

  const handleSaveToDevice = async () => {
    if (busyAction || loadingOnDemand) return;
    const sourceUrl = resolvedUrl ?? serverMediaUrl;
    if (!sourceUrl || sourceUrl === '#') {
      toast(isOffline ? 'Offline: Datei nicht im lokalen Cache' : `${file.name} nicht verfügbar`);
      return;
    }

    setBusyAction('save');
    try {
      const res = await saveMediaToDevice({
        sourceUrl,
        localFileUri,
        fileName: file.name,
        isImg,
        serverMode,
      });
      if (res.newLocalUri) setLocalFileUri(res.newLocalUri);
      if (res.savedMessage) toast(res.savedMessage);
    } catch (err) {
      console.warn('[HEy! Media] Speichern fehlgeschlagen:', err);
      toast(
        err instanceof Error
          ? err.message
          : `${file.name} konnte nicht gespeichert werden`,
      );
    } finally {
      setBusyAction(null);
    }
  };

  const handleShare = async () => {
    if (busyAction || loadingOnDemand) return;
    const sourceUrl = resolvedUrl ?? serverMediaUrl;
    if (!sourceUrl || sourceUrl === '#') {
      toast(isOffline ? 'Offline: Datei nicht im lokalen Cache' : `${file.name} nicht verfügbar`);
      return;
    }
    if (Platform.OS === 'web') {
      await handleSaveToDevice();
      return;
    }

    setBusyAction('share');
    try {
      const uri = await shareMediaFile({
        sourceUrl,
        localFileUri,
        fileName: file.name,
        isImg,
        serverMode,
      });
      if (uri) setLocalFileUri(uri);
    } catch (err) {
      console.warn('[HEy! Media] Teilen fehlgeschlagen:', err);
      toast(`${file.name} konnte nicht geteilt werden`);
    } finally {
      setBusyAction(null);
    }
  };

  const previewImageUri = Platform.OS !== 'web' && localFileUri ? localFileUri : resolvedUrl;

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader title={file.name}>
        <Pressable
          disabled={loadingOnDemand || Boolean(busyAction)}
          onPress={() => void handleSaveToDevice()}
          style={styles.roundIconBtn}
          accessibilityLabel="Herunterladen"
        >
          <Download size={21} color={colors.g900} />
        </Pressable>
      </SubHeader>
      <ScrollView contentContainerStyle={styles.filePreviewBody}>
        {loadingOnDemand ? (
          <View style={styles.fileLoaderBox}>
            <ActivityIndicator size="large" color={colors.navy} />
            <Text style={{ fontSize: fs(14), fontWeight: '700', color: colors.g900 }}>
              Lade {isImg ? 'Foto (getphoto)' : 'Datei (getfile)'} vom Server…
            </Text>
            <Text style={{ fontSize: fs(12), color: colors.g500, textAlign: 'center' }}>
              On-Demand-Abruf · Wird im LRU-Medien-Cache abgelegt
            </Text>
          </View>
        ) : isImg && previewImageUri && previewImageUri !== '#' ? (
          <Image
            source={{ uri: previewImageUri }}
            style={[
              styles.filePreviewImg,
              { borderColor: colors.line, backgroundColor: colors.surface, borderRadius: radii.lg },
            ]}
            resizeMode="contain"
          />
        ) : (
          <View
            style={[
              styles.fileThumbCard,
              { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <View
              style={[
                styles.fileThumbTop,
                { backgroundColor: isImg ? colors.navy : colors.red },
              ]}
            >
              {isImg ? (
                <ImageIcon size={40} color="#ffffff" strokeWidth={1.6} />
              ) : (
                <FileText size={40} color="#ffffff" strokeWidth={1.6} />
              )}
            </View>
            <View style={{ padding: 14, gap: 6 }}>
              <View style={{ height: 7, backgroundColor: colors.input, borderRadius: 4, width: '100%' }} />
              <View style={{ height: 7, backgroundColor: colors.input, borderRadius: 4, width: '75%' }} />
              <View style={{ height: 7, backgroundColor: colors.input, borderRadius: 4, width: '55%' }} />
            </View>
          </View>
        )}

        {loadError ? (
          <View style={[styles.cacheBadge, { backgroundColor: colors.red10 }]}>
            <AlertCircle size={13} color={colors.red} strokeWidth={2.5} />
            <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.red }}>
              {loadError}
            </Text>
          </View>
        ) : null}

        <Text style={{ fontSize: fs(16), fontWeight: '700', color: colors.g900, textAlign: 'center' }}>
          {file.name}
        </Text>
        <Text style={{ fontSize: fs(12.5), color: colors.g500 }}>
          {file.size} · {ext === 'JPG' ? 'JPEG' : ext} · {file.timestamp || '29.10.2026'}
        </Text>

        <View
          style={[
            styles.cacheBadge,
            {
              backgroundColor: cachedLocally || fromLocalCache ? colors.successBg : colors.chatBg,
            },
          ]}
        >
          {cachedLocally || fromLocalCache ? (
            <>
              <Check size={13} color={colors.success} strokeWidth={2.6} />
              <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.success }}>
                Lokal im LRU-Medien-Cache verfügbar
              </Text>
            </>
          ) : (
            <>
              <CloudDownload size={13} color={colors.navy} strokeWidth={2.4} />
              <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}>
                On-Demand via {isImg ? 'getphoto' : 'getfile'}
              </Text>
            </>
          )}
        </View>

        <Text style={{ fontSize: fs(12.5), color: colors.g600, marginTop: 4 }}>
          Geteilt von {sharedBy}
          {ch ? ` · ${ch.name}` : ''}
          {mod ? ` · ${mod.short}` : ''}
        </Text>

        <View style={{ width: '100%', gap: 10, marginTop: 12 }}>
          <Pressable
            disabled={loadingOnDemand || Boolean(busyAction)}
            onPress={() => void handleSaveToDevice()}
            style={[
              styles.btnPrimary,
              {
                backgroundColor: colors.red,
                borderRadius: radii.md,
                opacity: loadingOnDemand || busyAction ? 0.65 : 1,
              },
            ]}
          >
            {busyAction === 'save' ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Download size={18} color="#ffffff" />
            )}
            <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
              {busyAction === 'save'
                ? 'Speichere…'
                : Platform.OS === 'web'
                  ? 'Herunterladen'
                  : isImg
                    ? 'In Galerie speichern'
                    : 'Auf Gerät speichern'}
            </Text>
          </Pressable>
          <Pressable
            disabled={loadingOnDemand || Boolean(busyAction)}
            onPress={() => void handleShare()}
            style={[
              styles.btnSecondary,
              {
                backgroundColor: colors.input,
                borderRadius: radii.md,
                opacity: loadingOnDemand || busyAction ? 0.65 : 1,
              },
            ]}
          >
            {busyAction === 'share' ? (
              <ActivityIndicator size="small" color={colors.g900} />
            ) : (
              <Share2 size={18} color={colors.g900} />
            )}
            <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>
              {busyAction === 'share' ? 'Öffne Teilen…' : 'Teilen'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  roundIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filePreviewBody: {
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  fileLoaderBox: {
    paddingVertical: 40,
    alignItems: 'center',
    gap: 10,
  },
  filePreviewImg: {
    width: '92%',
    height: 240,
    borderWidth: 1.5,
  },
  fileThumbCard: {
    width: 140,
    borderWidth: 1.5,
    overflow: 'hidden',
    marginBottom: 6,
  },
  fileThumbTop: {
    height: 82,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cacheBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  btnPrimary: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnSecondary: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
