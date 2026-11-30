import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import {
  Check,
  CloudDownload,
  Download,
  FileText,
  Image as ImageIcon,
  Share2,
} from 'lucide-react-native';
import { chatApi } from '../../api/chatApi';
import { getAccessToken } from '../../api/client';
import { SubHeader } from '../../components/Layout';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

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
  const [loadingOnDemand, setLoadingOnDemand] = useState<boolean>(false);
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
      if (file.url && file.url.startsWith('data:')) {
        setResolvedUrl(file.url);
        setFromLocalCache(true);
        await cacheMediaOnDemand(file, channelId, file.url);
        return;
      }

      const cachedDataUrl = await loadMediaFromCache(file, channelId);
      if (cancelled) return;
      if (cachedDataUrl) {
        setResolvedUrl(cachedDataUrl);
        setFromLocalCache(true);
        return;
      }

      if (!serverMediaUrl || isOffline) {
        setResolvedUrl(null);
        setFromLocalCache(false);
        return;
      }

      setLoadingOnDemand(true);
      try {
        if (Platform.OS === 'web') {
          const headers: Record<string, string> = {};
          if (serverMode === 'live') {
            const accessTok = getAccessToken();
            if (accessTok) headers['X-Access-Token'] = accessTok;
          }
          const res = await fetch(serverMediaUrl, { headers });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const blob = await res.blob();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          });
          if (cancelled) return;
          setResolvedUrl(dataUrl);
          setFromLocalCache(true);
          await cacheMediaOnDemand(file, channelId, dataUrl);
        } else {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
          const dest = `${FileSystem.cacheDirectory}dl_${Date.now()}_${safeName}`;
          const headers: Record<string, string> = {};
          if (serverMode === 'live') {
            const accessTok = getAccessToken();
            if (accessTok) headers['X-Access-Token'] = accessTok;
          }
          const dl = await FileSystem.downloadAsync(serverMediaUrl, dest, { headers });
          if (cancelled) return;
          const b64 = await FileSystem.readAsStringAsync(dl.uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          const mime = isImg ? 'image/jpeg' : 'application/pdf';
          const dataUrl = `data:${mime};base64,${b64}`;
          setResolvedUrl(dataUrl);
          setFromLocalCache(true);
          await cacheMediaOnDemand(file, channelId, dataUrl);
        }
      } catch {
        if (!cancelled) {
          setResolvedUrl(serverMediaUrl);
          setFromLocalCache(false);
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

  const handleDownloadOrShare = async () => {
    const targetUrl = resolvedUrl ?? serverMediaUrl;
    if (!targetUrl || targetUrl === '#') {
      toast(isOffline ? 'Offline: Datei nicht im lokalen Cache' : `${file.name} bereit`);
      return;
    }

    if (Platform.OS === 'web') {
      void Linking.openURL(targetUrl).catch(() => {});
      toast(`${file.name} geöffnet (${isImg ? 'getphoto' : 'getfile'})`);
      return;
    }

    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
      const targetPath = `${FileSystem.cacheDirectory}${safeName}`;
      if (targetUrl.startsWith('data:')) {
        const b64 = targetUrl.split(',')[1] ?? '';
        await FileSystem.writeAsStringAsync(targetPath, b64, {
          encoding: FileSystem.EncodingType.Base64,
        });
      } else {
        await FileSystem.downloadAsync(targetUrl, targetPath);
      }
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(targetPath);
      } else {
        await Share.share({ message: file.name, url: targetPath });
      }
    } catch {
      toast(`${file.name} konnte nicht geteilt werden`);
    }
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader title={file.name}>
        <Pressable
          disabled={loadingOnDemand}
          onPress={() => void handleDownloadOrShare()}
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
        ) : isImg && resolvedUrl && resolvedUrl !== '#' ? (
          <Image
            source={{ uri: resolvedUrl }}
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
            disabled={loadingOnDemand}
            onPress={() => void handleDownloadOrShare()}
            style={[styles.btnPrimary, { backgroundColor: colors.red, borderRadius: radii.md }]}
          >
            <Download size={18} color="#ffffff" />
            <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
              Herunterladen / Öffnen
            </Text>
          </Pressable>
          <Pressable
            onPress={() => void handleDownloadOrShare()}
            style={[styles.btnSecondary, { backgroundColor: colors.input, borderRadius: radii.md }]}
          >
            <Share2 size={18} color={colors.g900} />
            <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>Teilen</Text>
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
