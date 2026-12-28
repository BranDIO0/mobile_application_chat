import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FileText, FolderOpen, HardDrive, Image as ImageIcon, Trash2 } from 'lucide-react-native';
import { SubHeader } from '../../components/Layout';
import type { FileAtt } from '../../data/catalog';
import { useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { getMediaCacheKey } from '../../utils/chatStorage';
import { formatFileSize } from '../../utils/roomParser';

interface RoomAttachmentItem {
  msgId: string;
  file: FileAtt;
  senderLabel: string;
  timeLabel: string;
  caption?: string;
}

export function RoomMedia() {
  const { openFile } = useUI();
  const {
    activeChannel: ch,
    moduleOf,
    isMediaCachedLocally,
    loadMediaFromCache,
    mediaCacheStats,
    clearOldMediaCache,
  } = useServerState();
  const { colors, fs, radii } = useTheme();
  const mod = moduleOf(ch);
  const [activeTab, setActiveTab] = useState<'photos' | 'docs'>('photos');
  const [thumbMap, setThumbMap] = useState<Record<string, string>>({});
  const loadedKeysRef = useRef<Set<string>>(new Set());

  const allAttachments: RoomAttachmentItem[] = ch.messages
    .filter((m): m is typeof m & { file: FileAtt } => Boolean(m.file))
    .map((m) => ({
      msgId: m.id,
      file: m.file,
      senderLabel: m.from === 'self' ? 'Du' : m.from,
      timeLabel: m.file.timestamp || m.time,
      caption: m.text,
    }))
    .reverse();

  const photos = allAttachments.filter((a) => a.file.kind === 'img');
  const docs = allAttachments.filter((a) => a.file.kind === 'pdf');
  const displayed = activeTab === 'photos' ? photos : docs;

  useEffect(() => {
    let cancelled = false;
    const loadCachedThumbs = async () => {
      const updates: Record<string, string> = {};
      for (const m of ch.messages) {
        const f = m.file;
        if (!f || f.kind !== 'img' || f.url?.startsWith('data:')) continue;
        const key = getMediaCacheKey(f, ch.id);
        if (loadedKeysRef.current.has(key)) continue;
        if (!isMediaCachedLocally(f, ch.id)) continue;
        loadedKeysRef.current.add(key);
        const cachedData = await loadMediaFromCache(f, ch.id);
        if (cachedData && cachedData.startsWith('data:image/')) {
          updates[key] = cachedData;
        }
      }
      if (!cancelled && Object.keys(updates).length > 0) {
        setThumbMap((prev) => ({ ...prev, ...updates }));
      }
    };
    void loadCachedThumbs();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ch.id, ch.messages.length]);

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader
        tone="chat"
        title="Dateien & Medien"
        sub={`${ch.name}${mod ? ` · ${mod.short}` : ''} · ${photos.length + docs.length} Einträge`}
      />

      <View
        style={[
          styles.mediaTabBar,
          { backgroundColor: colors.surface, borderBottomColor: colors.line },
        ]}
      >
        <Pressable
          onPress={() => setActiveTab('photos')}
          style={[
            styles.mediaTabBtn,
            activeTab === 'photos' && { borderBottomWidth: 3, borderBottomColor: colors.red },
          ]}
        >
          <ImageIcon size={16} color={activeTab === 'photos' ? colors.navy : colors.g500} />
          <Text
            style={{
              fontSize: fs(13),
              fontWeight: '700',
              color: activeTab === 'photos' ? colors.navy : colors.g500,
            }}
          >
            Fotos ({photos.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setActiveTab('docs')}
          style={[
            styles.mediaTabBtn,
            activeTab === 'docs' && { borderBottomWidth: 3, borderBottomColor: colors.red },
          ]}
        >
          <FileText size={16} color={activeTab === 'docs' ? colors.navy : colors.g500} />
          <Text
            style={{
              fontSize: fs(13),
              fontWeight: '700',
              color: activeTab === 'docs' ? colors.navy : colors.g500,
            }}
          >
            Dokumente ({docs.length})
          </Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 14, gap: 14 }}>
        {displayed.length === 0 ? (
          <View
            style={[
              styles.mediaEmptyBox,
              { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <FolderOpen size={34} color={colors.g400} strokeWidth={1.6} />
            <Text style={{ fontSize: fs(14.5), fontWeight: '700', color: colors.g900 }}>
              {activeTab === 'photos'
                ? 'Noch keine Fotos in diesem Raum'
                : 'Noch keine Dokumente in diesem Raum'}
            </Text>
            <Text style={{ fontSize: fs(12.5), color: colors.g500, textAlign: 'center' }}>
              {activeTab === 'photos'
                ? 'Aufgenommene Kamera-Fotos und geteilte Bilder erscheinen automatisch hier.'
                : 'Geteilte PDFs, Übungsblätter und Vorlesungsunterlagen erscheinen hier.'}
            </Text>
          </View>
        ) : activeTab === 'photos' ? (
          <View style={styles.photoGrid}>
            {photos.map((item) => {
              const cached = isMediaCachedLocally(item.file, ch.id);
              const cacheKey = getMediaCacheKey(item.file, ch.id);
              const thumbUri = item.file.url?.startsWith('data:')
                ? item.file.url
                : thumbMap[cacheKey] ?? null;
              return (
                <Pressable
                  key={`${item.msgId}-${item.file.name}`}
                  onPress={() =>
                    openFile(
                      item.file,
                      item.senderLabel === 'Du' ? 'dir' : item.senderLabel,
                      ch.id,
                    )
                  }
                  style={[
                    styles.photoCard,
                    { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.md },
                  ]}
                >
                  <View style={[styles.photoThumb, { backgroundColor: colors.chatBg }]}>
                    {thumbUri ? (
                      <Image
                        source={{ uri: thumbUri }}
                        style={{ width: '100%', height: '100%' }}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={{ alignItems: 'center', gap: 4 }}>
                        <ImageIcon size={26} color={colors.navy} />
                        <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.navy }}>
                          On-Demand
                        </Text>
                      </View>
                    )}
                    <View
                      style={[
                        styles.photoCachePill,
                        { backgroundColor: cached ? colors.success : colors.navy },
                      ]}
                    >
                      <Text style={{ color: '#ffffff', fontSize: 9.5, fontWeight: '700' }}>
                        {cached ? 'Lokal' : 'Server'}
                      </Text>
                    </View>
                  </View>
                  <View style={{ padding: 8 }}>
                    <Text numberOfLines={1} style={{ fontSize: fs(12), fontWeight: '700', color: colors.g900 }}>
                      {item.file.name}
                    </Text>
                    <Text numberOfLines={1} style={{ fontSize: fs(10.5), color: colors.g500 }}>
                      {item.senderLabel} · {item.file.size}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={[styles.cardList, { backgroundColor: colors.surface, borderColor: colors.line }]}>
            {docs.map((item) => {
              const cached = isMediaCachedLocally(item.file, ch.id);
              return (
                <Pressable
                  key={`${item.msgId}-${item.file.name}`}
                  onPress={() =>
                    openFile(
                      item.file,
                      item.senderLabel === 'Du' ? 'dir' : item.senderLabel,
                      ch.id,
                    )
                  }
                  style={[styles.listRow, { borderBottomColor: colors.line }]}
                >
                  <View style={[styles.roomIconBox, { backgroundColor: colors.red10 }]}>
                    <FileText size={20} color={colors.red} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontSize: fs(13.5), fontWeight: '600', color: colors.g900 }}>
                      {item.file.name}
                    </Text>
                    <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
                      Von {item.senderLabel} · {item.timeLabel} · {item.file.size}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.docBadge,
                      { backgroundColor: cached ? colors.successBg : colors.chatBg },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color: cached ? colors.success : colors.navy,
                      }}
                    >
                      {cached ? 'Lokal' : 'Laden'}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}

        <View
          style={[
            styles.panel,
            { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <HardDrive size={18} color={colors.navy} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: fs(13), fontWeight: '700', color: colors.g900 }}>
                Lokaler Medien-Speicher (Auto-Bereinigung)
              </Text>
              <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
                {mediaCacheStats.count} von max. {mediaCacheStats.maxItems} Dateien gespeichert (
                {formatFileSize(mediaCacheStats.totalBytes)} / 15 MB · nach 14 Tagen ohne Nutzung gelöscht)
              </Text>
            </View>
          </View>
          <Text style={{ fontSize: fs(11.5), color: colors.g600 }}>
            Ältere Bilder werden automatisch aus dem Gerätespeicher entfernt und erst bei Bedarf
            erneut vom Server geladen.
          </Text>
          {mediaCacheStats.count > 0 && (
            <Pressable
              onPress={() => void clearOldMediaCache(0)}
              style={[styles.btnSecondary, { backgroundColor: colors.input, borderRadius: radii.md, height: 38 }]}
            >
              <Trash2 size={14} color={colors.navy} />
              <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.navy }}>
                Lokalen Medien-Cache freigeben ({mediaCacheStats.count})
              </Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  mediaTabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  mediaTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
  },
  mediaEmptyBox: {
    padding: 28,
    borderWidth: 1,
    alignItems: 'center',
    gap: 8,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  photoCard: {
    width: '48%',
    borderWidth: 1,
    overflow: 'hidden',
  },
  photoThumb: {
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  photoCachePill: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  cardList: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  roomIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  docBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9999,
  },
  panel: {
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  btnSecondary: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
