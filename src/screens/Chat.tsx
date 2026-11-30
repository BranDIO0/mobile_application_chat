import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  Archive as ArchiveIcon,
  ChevronDown,
  ChevronRight,
  Clock,
  EllipsisVertical,
  FileText,
  FolderKanban,
  FolderOpen,
  Hash,
  LogOut,
  PenLine,
  Plus,
  Trash2,
  UserPlus,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react-native';
import {
  ChatArea,
  InputBar,
  MainHeader,
  PinnedMessagesBar,
  SubHeader,
  TabBar,
} from '../components/Layout';
import { SelectField } from '../components/SelectField';
import type { Channel } from '../data/catalog';
import { CATEGORIES, slugifyName } from '../data/catalog';
import { useAuthContext, useServerState, useUI } from '../context/AppContext';
import { useTheme } from '../theme/theme';
import { buildModuleMainRoomName, buildSubgroupRoomName } from '../utils/roomParser';
import {
  formatSemesterHeading,
  formatSemesterLabel,
  getSemesterSortKey,
} from '../utils/semesterConfig';

function triggerHaptic() {
  if (Platform.OS !== 'web') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }
}

function isSubroomChannel(c: Channel): boolean {
  if (c.archived || c.chatid === 0) return false;
  const isMain =
    c.subtype === 'main' ||
    c.name.toLowerCase() === 'hauptkanal' ||
    /[:_]MAIN$/i.test(c.rawName);
  return !isMain;
}

const SUBTYPE_PRIORITY: Record<string, number> = {
  study: 1,
  exercise: 2,
  project: 3,
  custom: 4,
};

function sortChannelsByType(channels: Channel[]): Channel[] {
  return [...channels].sort((a, b) => {
    const prioA = SUBTYPE_PRIORITY[a.subtype ?? 'study'] ?? 99;
    const prioB = SUBTYPE_PRIORITY[b.subtype ?? 'study'] ?? 99;
    if (prioA !== prioB) return prioA - prioB;
    return a.name.localeCompare(b.name, 'de', { numeric: true });
  });
}

function ChannelTypeIcon({ c, highContrast }: { c: Channel; highContrast: boolean }) {
  if (c.archived) {
    return (
      <View
        style={[
          styles.channelIconWrap,
          { backgroundColor: highContrast ? '#475569' : 'rgba(255,255,255,0.08)' },
        ]}
      >
        <ArchiveIcon size={14} color={highContrast ? '#f8fafc' : '#99a1af'} strokeWidth={2} />
      </View>
    );
  }

  const subtype =
    c.subtype ??
    (c.name.toLowerCase() === 'hauptkanal' || /[:_]MAIN$/i.test(c.rawName)
      ? 'main'
      : 'study');

  switch (subtype) {
    case 'main':
      return (
        <View
          style={[
            styles.channelIconWrap,
            { backgroundColor: highContrast ? '#ffffff' : 'rgba(255,255,255,0.14)' },
          ]}
        >
          <Hash size={15} color={highContrast ? '#001220' : '#ffffff'} strokeWidth={2.7} />
        </View>
      );
    case 'study':
      return (
        <View
          style={[
            styles.channelIconWrap,
            { backgroundColor: highContrast ? '#059669' : 'rgba(16,185,129,0.18)' },
          ]}
        >
          <Users size={15} color={highContrast ? '#ffffff' : '#34d399'} strokeWidth={2.2} />
        </View>
      );
    case 'exercise':
      return (
        <View
          style={[
            styles.channelIconWrap,
            { backgroundColor: highContrast ? '#0284c7' : 'rgba(56,189,248,0.18)' },
          ]}
        >
          <FileText size={15} color={highContrast ? '#ffffff' : '#38bdf8'} strokeWidth={2.2} />
        </View>
      );
    case 'project':
      return (
        <View
          style={[
            styles.channelIconWrap,
            { backgroundColor: highContrast ? '#7c3aed' : 'rgba(168,85,247,0.18)' },
          ]}
        >
          <FolderKanban size={15} color={highContrast ? '#ffffff' : '#c084fc'} strokeWidth={2.2} />
        </View>
      );
    case 'custom':
    default:
      return (
        <View
          style={[
            styles.channelIconWrap,
            { backgroundColor: highContrast ? '#4f46e5' : 'rgba(129,140,248,0.18)' },
          ]}
        >
          <Users size={15} color={highContrast ? '#ffffff' : '#a5b4fc'} strokeWidth={2.2} />
        </View>
      );
  }
}

function TreeGroup({
  id,
  title,
  items,
  addLabel,
  onAdd,
  muted,
  onLongPressSubroom,
}: {
  id: string;
  title: string;
  items: Channel[];
  addLabel?: string;
  onAdd?: () => void;
  muted?: boolean;
  onLongPressSubroom?: (c: Channel) => void;
}) {
  const { collapsed, toggleCollapsed, isChannelMuted } = useUI();
  const { activeChannelId, openChannel, drafts, outboxQueue } = useServerState();
  const { colors, fs, highContrast } = useTheme();
  const closed = collapsed.includes(id);

  const renderChannelBadges = (c: Channel) => {
    const draftText = drafts[c.id]?.trim();
    const queuedCount = outboxQueue.filter((q) => q.channelId === c.id).length;
    const isMutedRoom = !c.archived && isSubroomChannel(c) && isChannelMuted(c.id);
    if (c.archived || (!draftText && queuedCount === 0 && !isMutedRoom)) return null;

    return (
      <View style={styles.treeBadgesWrap}>
        {isMutedRoom && (
          <View style={styles.treeMutedIcon} accessibilityLabel="Unterraum stummgeschaltet">
            <VolumeX size={15} color="#cbd5e1" strokeWidth={2.3} />
          </View>
        )}
        {queuedCount > 0 && (
          <View style={styles.treeQueuePill}>
            <Clock size={10} color="#fde68a" strokeWidth={2.5} />
            <Text style={{ color: '#fde68a', fontSize: 10, fontWeight: '700' }}>{queuedCount}</Text>
          </View>
        )}
        {draftText && (
          <View style={styles.treeDraftPill}>
            <PenLine size={10} color="#fda4af" strokeWidth={2.5} />
            <Text style={{ color: '#fda4af', fontSize: 10, fontWeight: '700' }}>Entwurf</Text>
          </View>
        )}
      </View>
    );
  };

  const mainChannel = items.find(
    (c) =>
      c.subtype === 'main' ||
      c.name.toLowerCase() === 'hauptkanal' ||
      /[:_]MAIN$/i.test(c.rawName),
  );
  const subChannels = mainChannel
    ? sortChannelsByType(items.filter((c) => c.id !== mainChannel.id))
    : sortChannelsByType(items);

  const renderItemRow = (c: Channel, isSub: boolean) => {
    const isActive = c.id === activeChannelId && !c.archived;
    const canLp = Boolean(onLongPressSubroom && isSubroomChannel(c));

    return (
      <Pressable
        key={c.id}
        delayLongPress={400}
        onPress={() => openChannel(c.id)}
        onLongPress={
          canLp
            ? () => {
                triggerHaptic();
                onLongPressSubroom!(c);
              }
            : undefined
        }
        style={({ pressed }) => [
          styles.treeItem,
          isSub && styles.treeItemSub,
          {
            backgroundColor: isActive
              ? colors.navyRow
              : pressed
                ? 'rgba(255,255,255,0.08)'
                : 'transparent',
          },
        ]}
      >
        <ChannelTypeIcon c={c} highContrast={highContrast} />
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            fontSize: fs(isSub ? 14.5 : 15),
            fontWeight: isActive || !isSub ? '600' : '500',
            color: muted ? '#94a3b8' : isActive ? '#ffffff' : colors.g300,
          }}
        >
          {c.name}
        </Text>
        {renderChannelBadges(c)}
      </Pressable>
    );
  };

  return (
    <View style={[styles.treeGroup, { borderBottomColor: colors.navyLine }]}>
      <View style={styles.treeHeadRow}>
        <Pressable
          onPress={() => toggleCollapsed(id)}
          accessibilityRole="button"
          accessibilityState={{ expanded: !closed }}
          style={styles.treeHeadToggle}
        >
          {closed ? (
            <ChevronRight size={20} color="#ffffff" strokeWidth={2.4} />
          ) : (
            <ChevronDown size={20} color="#ffffff" strokeWidth={2.4} />
          )}
          <Text numberOfLines={1} style={[styles.treeTitle, { fontSize: fs(17.5) }]}>
            {title}
          </Text>
          {closed && items.length > 0 && (
            <View style={styles.treeCountPill}>
              <Text style={{ color: '#cbd5e1', fontSize: 11, fontWeight: '700' }}>
                {items.length}
              </Text>
            </View>
          )}
        </Pressable>
        {onAdd && (
          <Pressable
            onPress={onAdd}
            accessibilityLabel={`${addLabel ?? 'Untergruppe'} in ${title} hinzufügen`}
            style={({ pressed }) => [
              styles.treeHeadAction,
              {
                borderColor: highContrast ? '#ffffff' : 'rgba(255,255,255,0.22)',
                backgroundColor: pressed ? colors.red : 'rgba(255,255,255,0.1)',
              },
            ]}
          >
            <Plus size={16} color="#ffffff" strokeWidth={2.4} />
          </Pressable>
        )}
      </View>

      {!closed && (
        <View style={{ paddingBottom: 6 }}>
          {mainChannel ? (
            <>
              {renderItemRow(mainChannel, false)}
              {subChannels.length > 0 && (
                <View
                  style={[
                    styles.treeSubList,
                    { borderLeftColor: highContrast ? '#cbd5e1' : 'rgba(255,255,255,0.22)' },
                  ]}
                >
                  {subChannels.map((c) => renderItemRow(c, true))}
                </View>
              )}
            </>
          ) : (
            subChannels.map((c) => renderItemRow(c, false))
          )}
          {!items.length && (
            <Text style={{ paddingHorizontal: 24, paddingVertical: 8, color: '#94a3b8', fontSize: fs(13) }}>
              Keine Kanäle
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

export function Chats() {
  const {
    collapseAll,
    expandAll,
    collapsed,
    activeChatTab: tab,
    setActiveChatTab: setTab,
    setModuleModalOpen,
    setSubgroupModal,
    navigate,
    isChannelMuted,
    toggleMuteChannel,
    toast,
  } = useUI();
  const { mockMode, userRole } = useAuthContext();
  const {
    modules,
    channels,
    activeChannel,
    openChannel,
    deleteChannel,
    canCreateModule,
    canDeleteChannel,
    activeSemesterLabel,
  } = useServerState();
  const { colors, fs, radii } = useTheme();
  const [longPressedSubroom, setLongPressedSubroom] = useState<Channel | null>(null);
  const [confirmDeleteSubroom, setConfirmDeleteSubroom] = useState<Channel | null>(null);

  const joined = modules.filter((m) => m.joined);
  const custom = channels.filter((c) => !c.moduleId && !c.archived);
  const archived = channels.filter((c) => c.archived);

  // Bundle archived channels under semester/year section headings
  const semesterBucketsMap = new Map<
    string,
    {
      semCode: string;
      heading: string;
      sortKey: number;
      totalRooms: number;
      modulesMap: Map<string, { id: string; title: string; items: Channel[] }>;
    }
  >();

  for (const ch of archived) {
    const semCode = (ch.semesterCode ?? 'SS25').toUpperCase();
    let bucket = semesterBucketsMap.get(semCode);
    if (!bucket) {
      bucket = {
        semCode,
        heading: formatSemesterHeading(semCode),
        sortKey: getSemesterSortKey(semCode),
        totalRooms: 0,
        modulesMap: new Map(),
      };
      semesterBucketsMap.set(semCode, bucket);
    }
    bucket.totalRooms += 1;

    const grpId = ch.archivedModuleId ?? `arch_${semCode}_${ch.id}`;
    const rawModTitle = (ch.archivedModuleTitle ?? ch.name).replace(/\s*\((?:WS|SS)[^)]+\)\s*$/i, '');
    const existingMod = bucket.modulesMap.get(grpId);
    if (existingMod) {
      existingMod.items.push(ch);
    } else {
      bucket.modulesMap.set(grpId, { id: grpId, title: rawModTitle, items: [ch] });
    }
  }

  const archivedSemesterSections = Array.from(semesterBucketsMap.values())
    .sort((a, b) => b.sortKey - a.sortKey)
    .map((b) => ({
      semCode: b.semCode,
      heading: b.heading,
      totalRooms: b.totalRooms,
      groups: Array.from(b.modulesMap.values()),
    }));

  const ws26Count = joined.length;
  const customCount = custom.length;
  const archiveCount = archived.length;
  const allJoinedCollapsed = joined.length > 0 && joined.every((m) => collapsed.includes(m.id));

  return (
    <View style={[styles.flex1, { backgroundColor: colors.navy }]}>
      <MainHeader title="Chats" />

      <View style={[styles.chatFilterBar, { backgroundColor: colors.navy }]}>
        <View style={styles.segmentedControl}>
          <Pressable
            onPress={() => setTab('ws26')}
            style={[styles.segBtn, tab === 'ws26' && { backgroundColor: colors.red }]}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: fs(11.5),
                fontWeight: '700',
                color: tab === 'ws26' ? '#ffffff' : '#94a3b8',
              }}
            >
              {activeSemesterLabel}
            </Text>
            <View style={styles.segBadge}>
              <Text style={styles.segBadgeText}>{ws26Count}</Text>
            </View>
          </Pressable>

          <Pressable
            onPress={() => setTab('custom')}
            style={[styles.segBtn, tab === 'custom' && { backgroundColor: colors.red }]}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: fs(11.5),
                fontWeight: '700',
                color: tab === 'custom' ? '#ffffff' : '#94a3b8',
              }}
            >
              Gruppen
            </Text>
            {customCount > 0 && (
              <View style={styles.segBadge}>
                <Text style={styles.segBadgeText}>{customCount}</Text>
              </View>
            )}
          </Pressable>

          {(mockMode || archiveCount > 0) && (
            <Pressable
              onPress={() => setTab('archive')}
              style={[styles.segBtn, tab === 'archive' && { backgroundColor: colors.red }]}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontSize: fs(11.5),
                  fontWeight: '700',
                  color: tab === 'archive' ? '#ffffff' : '#94a3b8',
                }}
              >
                Archiv
              </Text>
              {archiveCount > 0 && (
                <View style={styles.segBadge}>
                  <Text style={styles.segBadgeText}>{archiveCount}</Text>
                </View>
              )}
            </Pressable>
          )}
        </View>
      </View>

      <View
        style={[
          styles.chatSubToolbar,
          { backgroundColor: colors.navy, borderBottomColor: colors.navyLine },
        ]}
      >
        {tab === 'ws26' && (
          <>
            <Pressable
              onPress={() => (allJoinedCollapsed ? expandAll() : collapseAll())}
              style={styles.toolbarTextBtn}
            >
              {allJoinedCollapsed ? (
                <ChevronDown size={15} color="#cbd5e1" />
              ) : (
                <ChevronRight size={15} color="#cbd5e1" />
              )}
              <Text style={{ color: '#cbd5e1', fontSize: fs(12), fontWeight: '600' }}>
                {allJoinedCollapsed ? 'Alle aufklappen' : 'Alle einklappen'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                if (joined.length === 0) {
                  if (canCreateModule) setModuleModalOpen(true);
                  else navigate('catalog');
                  return;
                }
                const targetModId = activeChannel?.moduleId ?? joined[0]?.id ?? '';
                setSubgroupModal(targetModId);
              }}
              style={styles.toolbarActionBtn}
            >
              <Plus size={15} color="#ffffff" strokeWidth={2.4} />
              <Text style={{ color: '#ffffff', fontSize: fs(12), fontWeight: '700' }}>
                {joined.length === 0
                  ? canCreateModule
                    ? 'Modul anlegen'
                    : `Kurs beitreten${userRole === 'student' ? ' (Stud.)' : ''}`
                  : 'Gruppe / Untergruppe'}
              </Text>
            </Pressable>
          </>
        )}

        {tab === 'custom' && (
          <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end' }}>
            <Pressable onPress={() => navigate('freegroup')} style={styles.toolbarActionBtn}>
              <Plus size={15} color="#ffffff" strokeWidth={2.4} />
              <Text style={{ color: '#ffffff', fontSize: fs(12), fontWeight: '700' }}>
                Freie Gruppe
              </Text>
            </Pressable>
          </View>
        )}

        {tab === 'archive' && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 }}>
            <ArchiveIcon size={14} color="#94a3b8" />
            <Text style={{ color: '#94a3b8', fontSize: fs(12), fontWeight: '500' }}>
              Archivierte Semester · Nur-Lese-Modus
            </Text>
          </View>
        )}
      </View>

      <ScrollView style={[styles.flex1, { backgroundColor: colors.navy }]}>
        {tab === 'ws26' && (
          <>
            {joined.map((m) => (
              <TreeGroup
                key={m.id}
                id={m.id}
                title={m.short}
                items={channels.filter((c) => !c.archived && c.moduleId === m.id)}
                addLabel="Untergruppe"
                onAdd={() => setSubgroupModal(m.id)}
                onLongPressSubroom={(c) => setLongPressedSubroom(c)}
              />
            ))}
            {joined.length === 0 && (
              <View style={styles.treeEmptyState}>
                <Text style={{ color: '#cbd5e1', fontSize: fs(14), textAlign: 'center' }}>
                  Du bist noch keinem Kurs im {activeSemesterLabel} beigetreten.
                </Text>
                <Pressable
                  onPress={() => navigate('catalog')}
                  style={[styles.emptyCtaBtn, { backgroundColor: colors.red, borderRadius: radii.md }]}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(13.5) }}>
                    Zum Modulkatalog
                  </Text>
                </Pressable>
              </View>
            )}
          </>
        )}

        {tab === 'custom' && (
          <>
            {custom.length > 0 ? (
              <TreeGroup
                id="custom"
                title="Eigene Gruppen & Projekte"
                items={custom}
                addLabel="Neue Gruppe"
                onAdd={() => navigate('freegroup')}
                onLongPressSubroom={(c) => setLongPressedSubroom(c)}
              />
            ) : (
              <View style={styles.treeEmptyState}>
                <Text style={{ color: '#cbd5e1', fontSize: fs(14), textAlign: 'center' }}>
                  Noch keine eigenen Gruppen vorhanden.
                </Text>
                <Pressable
                  onPress={() => navigate('freegroup')}
                  style={[styles.emptyCtaBtn, { backgroundColor: colors.red, borderRadius: radii.md }]}
                >
                  <Plus size={16} color="#ffffff" />
                  <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(13.5) }}>
                    Gruppe erstellen
                  </Text>
                </Pressable>
              </View>
            )}
          </>
        )}

        {tab === 'archive' && (
          <>
            {archivedSemesterSections.length > 0 ? (
              archivedSemesterSections.map((sec) => (
                <View key={sec.semCode} style={{ marginBottom: 6 }}>
                  <View
                    style={[
                      styles.archiveSemHeading,
                      { borderTopColor: colors.navyLine, borderBottomColor: colors.navyLine },
                    ]}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        flex: 1,
                        color: '#cbd5e1',
                        fontSize: fs(11.5),
                        fontWeight: '700',
                        textTransform: 'uppercase',
                      }}
                    >
                      {sec.heading}
                    </Text>
                    <View style={styles.archiveSemBadge}>
                      <Text style={{ color: '#e2e8f0', fontSize: 10.5, fontWeight: '600' }}>
                        {sec.groups.length} {sec.groups.length === 1 ? 'Modul' : 'Module'} ·{' '}
                        {sec.totalRooms} {sec.totalRooms === 1 ? 'Chat' : 'Chats'}
                      </Text>
                    </View>
                  </View>
                  {sec.groups.map((grp) => (
                    <TreeGroup key={grp.id} id={grp.id} title={grp.title} items={grp.items} muted />
                  ))}
                </View>
              ))
            ) : (
              <View style={styles.treeEmptyState}>
                <Text style={{ color: '#cbd5e1', fontSize: fs(14) }}>
                  Keine archivierten Kurse vorhanden.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      <TabBar active="chats" />

      {/* Subroom Long-Press Action Sheet (Mute / Unmute / Open / Delete) */}
      <Modal
        visible={Boolean(longPressedSubroom)}
        transparent
        animationType="fade"
        onRequestClose={() => setLongPressedSubroom(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setLongPressedSubroom(null)}>
          {longPressedSubroom && (
            <Pressable
              style={[styles.sheetBox, { backgroundColor: colors.surface }]}
              onPress={(e) => e.stopPropagation()}
            >
              <View style={[styles.sheetHandle, { backgroundColor: colors.g300 }]} />
              <Text style={{ fontSize: fs(18), fontWeight: '700', color: colors.g900 }}>
                {longPressedSubroom.name}
              </Text>
              <Text style={{ fontSize: fs(12.5), color: colors.g500, marginBottom: 14 }}>
                Unterraum #{longPressedSubroom.chatid} · {longPressedSubroom.members} Teiln.
              </Text>

              <View style={{ gap: 8 }}>
                <Pressable
                  onPress={() => {
                    const target = longPressedSubroom;
                    const wasMuted = isChannelMuted(target.id);
                    toggleMuteChannel(target.id);
                    setLongPressedSubroom(null);
                    toast(
                      wasMuted
                        ? `Stummschaltung für „${target.name}“ aufgehoben`
                        : `Unterraum „${target.name}“ stummgeschaltet`,
                    );
                  }}
                  style={[styles.sheetPrimaryBtn, { backgroundColor: colors.navy, borderRadius: radii.md }]}
                >
                  {isChannelMuted(longPressedSubroom.id) ? (
                    <>
                      <Volume2 size={18} color="#ffffff" />
                      <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                        Stummschaltung aufheben (Entstummen)
                      </Text>
                    </>
                  ) : (
                    <>
                      <VolumeX size={18} color="#ffffff" />
                      <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                        Unterraum stummschalten
                      </Text>
                    </>
                  )}
                </Pressable>

                <Pressable
                  onPress={() => {
                    const targetId = longPressedSubroom.id;
                    setLongPressedSubroom(null);
                    openChannel(targetId);
                  }}
                  style={[styles.sheetSecondaryBtn, { backgroundColor: colors.input, borderRadius: radii.md }]}
                >
                  <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>
                    Unterraum öffnen
                  </Text>
                </Pressable>

                {canDeleteChannel(longPressedSubroom) ? (
                  <Pressable
                    onPress={() => {
                      const target = longPressedSubroom;
                      setLongPressedSubroom(null);
                      setConfirmDeleteSubroom(target);
                    }}
                    style={[
                      styles.sheetDangerBtn,
                      { backgroundColor: colors.red10, borderRadius: radii.md },
                    ]}
                  >
                    <Trash2 size={17} color={colors.red} />
                    <Text style={{ color: colors.red, fontWeight: '700', fontSize: fs(14) }}>
                      Unterraum löschen
                    </Text>
                  </Pressable>
                ) : (
                  <View
                    style={{
                      padding: 10,
                      backgroundColor: colors.input,
                      borderRadius: radii.md,
                    }}
                  >
                    <Text style={{ fontSize: fs(12), color: colors.g500, textAlign: 'center' }}>
                      Nur eigene Unterräume (oder als Admin) können gelöscht werden.
                    </Text>
                  </View>
                )}

                <Pressable
                  onPress={() => setLongPressedSubroom(null)}
                  style={[styles.sheetSecondaryBtn, { backgroundColor: colors.input, borderRadius: radii.md }]}
                >
                  <Text style={{ color: colors.g600, fontWeight: '600', fontSize: fs(14) }}>
                    Abbrechen
                  </Text>
                </Pressable>
              </View>
            </Pressable>
          )}
        </Pressable>
      </Modal>

      {confirmDeleteSubroom && (
        <ChatActionConfirm
          visible
          action="delete"
          channelName={confirmDeleteSubroom.name}
          isModuleMain={false}
          onConfirm={() => deleteChannel(confirmDeleteSubroom.id, false)}
          onClose={() => setConfirmDeleteSubroom(null)}
        />
      )}
    </View>
  );
}

function ChatActionConfirm({
  visible,
  action,
  channelName,
  isModuleMain,
  subrooms,
  onConfirm,
  onClose,
}: {
  visible: boolean;
  action: 'leave' | 'delete';
  channelName: string;
  isModuleMain?: boolean;
  subrooms?: Array<{ id: string; chatid: number; name: string }>;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const { colors, fs, radii } = useTheme();
  const [busy, setBusy] = useState(false);
  const subCount = subrooms?.length ?? 0;
  const label =
    action === 'leave'
      ? 'Gruppe verlassen'
      : isModuleMain
        ? subCount > 0
          ? `Modul + ${subCount} Unterräume löschen`
          : 'Modul löschen'
        : 'Raum löschen';

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => !busy && onClose()}>
      <Pressable style={styles.dialogBackdrop} onPress={() => !busy && onClose()}>
        <Pressable
          style={[styles.dialogCard, { backgroundColor: colors.surface }]}
          onPress={(e) => e.stopPropagation()}
        >
          {action === 'leave' ? (
            <LogOut size={30} color={colors.red} />
          ) : (
            <Trash2 size={30} color={colors.red} />
          )}
          <Text style={{ fontSize: fs(17), fontWeight: '700', color: colors.g900, textAlign: 'center' }}>
            {label}?
          </Text>
          <Text style={{ fontSize: fs(13.5), color: colors.g600, textAlign: 'center' }}>
            {action === 'leave'
              ? `Möchtest du die Gruppe „${channelName}“ wirklich verlassen?`
              : isModuleMain
                ? `Möchtest du das Modul „${channelName}“ wirklich vollständig löschen?`
                : `Möchtest du den Raum „${channelName}“ wirklich löschen?`}
          </Text>

          {action === 'delete' && isModuleMain && subCount > 0 && (
            <View
              style={[
                styles.cascadeBox,
                { backgroundColor: colors.warnBg, borderColor: 'rgba(180, 83, 9, 0.35)' },
              ]}
            >
              <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.warn }}>
                Schutz vor toten Daten ({subCount} Unterräume):
              </Text>
              <Text style={{ fontSize: fs(11.5), color: colors.g700, marginTop: 2 }}>
                Das Modul kann nur zusammen mit allen zugehörigen Unterräumen gelöscht werden.
                Folgende Unterräume werden zuerst entfernt:
              </Text>
              {subrooms!.map((sr) => (
                <Text key={sr.id} style={{ fontSize: fs(11.5), color: colors.g900, fontWeight: '600' }}>
                  • {sr.name} (#{sr.chatid})
                </Text>
              ))}
            </View>
          )}

          <View style={{ width: '100%', gap: 8, marginTop: 8 }}>
            <Pressable
              disabled={busy}
              onPress={async () => {
                if (busy) return;
                setBusy(true);
                try {
                  await onConfirm();
                } finally {
                  setBusy(false);
                  onClose();
                }
              }}
              style={[styles.dialogBtn, { backgroundColor: colors.red, borderRadius: radii.md }]}
            >
              <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                {busy ? 'Lösche…' : label}
              </Text>
            </Pressable>
            <Pressable
              disabled={busy}
              onPress={onClose}
              style={[styles.dialogBtn, { backgroundColor: colors.input, borderRadius: radii.md }]}
            >
              <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>
                Abbrechen
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

export function ChatView() {
  const { navigate, setSubgroupModal, toast, isChannelMuted, toggleMuteChannel } = useUI();
  const { userRole } = useAuthContext();
  const {
    activeChannel: ch,
    moduleOf,
    leaveChannel,
    deleteChannel,
    canDeleteChannel,
    isChannelOwnedByUser,
    getModuleSubchannels,
    pollingMode,
    nextRetryDelayMs,
    activeSemesterCode,
  } = useServerState();
  const { colors, fs } = useTheme();
  const mod = moduleOf(ch);
  const [menu, setMenu] = useState(false);
  const [jumpState, setJumpState] = useState<{ msgId: string | null; nonce: number }>({
    msgId: null,
    nonce: 0,
  });
  const [confirmation, setConfirmation] = useState<{
    action: 'leave' | 'delete';
    id: string;
    name: string;
    isModuleMain?: boolean;
    subrooms?: Array<{ id: string; chatid: number; name: string }>;
  } | null>(null);

  const isMainModuleRoom =
    Boolean(ch.moduleId) &&
    (ch.subtype === 'main' ||
      ch.name.toLowerCase() === 'hauptkanal' ||
      /[:_]MAIN$/i.test(ch.rawName));
  const allowedToDelete = canDeleteChannel(ch);
  const isOwnRoom = isChannelOwnedByUser(ch);
  const moduleSubrooms = isMainModuleRoom ? getModuleSubchannels(ch.moduleId) : [];
  const deleteMenuLabel = isMainModuleRoom
    ? moduleSubrooms.length > 0
      ? `Modul + ${moduleSubrooms.length} Unterräume löschen`
      : 'Gesamtes Modul löschen'
    : !isOwnRoom && userRole === 'admin'
      ? 'Raum löschen (Admin)'
      : 'Raum löschen';

  const showOutagePill = pollingMode === 'offline' || pollingMode === 'backoff';

  const menuItem = (icon: ReactNode, label: string, fn: () => void, danger = false) => (
    <Pressable
      onPress={() => {
        setMenu(false);
        fn();
      }}
      style={({ pressed }) => [
        styles.menuRow,
        pressed && { backgroundColor: colors.bg },
      ]}
    >
      {icon}
      <Text
        style={{
          fontSize: fs(14),
          fontWeight: '600',
          color: danger ? colors.red : colors.g900,
        }}
      >
        {label}
      </Text>
    </Pressable>
  );

  return (
    <View style={[styles.flex1, { backgroundColor: colors.chatBg }]}>
      <SubHeader
        tone="chat"
        title={ch.name}
        sub={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text numberOfLines={1} style={{ fontSize: fs(12), color: '#c8d9e7', flexShrink: 1 }}>
              {`${mod ? `${mod.short} · ${ch.semesterCode ?? activeSemesterCode}` : 'Eigene Gruppe'} · #${ch.chatid} · ${ch.members} Teiln.`}
            </Text>
            {showOutagePill && (
              <View style={styles.outagePill}>
                <WifiOff size={11} color="#fde68a" strokeWidth={2.5} />
                <Text style={{ color: '#fde68a', fontSize: 10, fontWeight: '700' }}>
                  {pollingMode === 'offline'
                    ? 'Offline'
                    : `Verbinde (${Math.round(nextRetryDelayMs / 1000)}s)`}
                </Text>
              </View>
            )}
          </View>
        }
      >
        <Pressable
          onPress={() => navigate('media')}
          accessibilityLabel="Dateien & Medien im Raum"
          style={styles.headerIconBtn}
        >
          <FolderOpen size={20} color="#ffffff" />
        </Pressable>
        <Pressable
          onPress={() => navigate('invite')}
          accessibilityLabel="Mitglieder"
          style={styles.headerIconBtn}
        >
          <UserPlus size={20} color="#ffffff" />
        </Pressable>
        <Pressable
          onPress={() => setMenu(true)}
          accessibilityLabel="Mehr"
          style={styles.headerIconBtn}
        >
          <EllipsisVertical size={20} color="#ffffff" />
        </Pressable>
      </SubHeader>

      <PinnedMessagesBar
        channel={ch}
        onJumpToMessage={(msgId) => {
          setJumpState((prev) => ({ msgId, nonce: prev.nonce + 1 }));
          setTimeout(() => {
            setJumpState((prev) => (prev.msgId === msgId ? { ...prev, msgId: null } : prev));
          }, 1600);
        }}
      />
      <ChatArea
        channel={ch}
        highlightedMsgId={jumpState.msgId}
        jumpNonce={jumpState.nonce}
      />
      <InputBar channel={ch} />

      <Modal visible={menu} transparent animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable style={styles.menuBackdrop} onPress={() => setMenu(false)}>
          <Pressable
            style={[styles.menuCard, { backgroundColor: colors.surface, borderColor: colors.line }]}
            onPress={(e) => e.stopPropagation()}
          >
            {menuItem(<FolderOpen size={18} color={colors.g700} />, 'Dateien & Medien im Raum', () =>
              navigate('media'),
            )}
            {menuItem(<UserPlus size={18} color={colors.g700} />, 'Mitglieder einladen', () =>
              navigate('invite'),
            )}
            {mod &&
              menuItem(<Plus size={18} color={colors.g700} />, 'Untergruppe erstellen', () =>
                setSubgroupModal(mod.id),
              )}
            {isSubroomChannel(ch) &&
              menuItem(
                isChannelMuted(ch.id) ? (
                  <Volume2 size={18} color={colors.g700} />
                ) : (
                  <VolumeX size={18} color={colors.g700} />
                ),
                isChannelMuted(ch.id) ? 'Stummschaltung aufheben' : 'Unterraum stummschalten',
                () => {
                  const wasMuted = isChannelMuted(ch.id);
                  toggleMuteChannel(ch.id);
                  toast(
                    wasMuted
                      ? `Stummschaltung für „${ch.name}“ aufgehoben`
                      : `Unterraum „${ch.name}“ stummgeschaltet`,
                  );
                },
              )}
            {ch.chatid !== 0 && (
              <View style={{ height: 1, backgroundColor: colors.line, marginVertical: 4 }} />
            )}
            {ch.chatid !== 0 &&
              menuItem(
                <LogOut size={18} color={colors.red} />,
                'Gruppe verlassen',
                () =>
                  setConfirmation({
                    action: 'leave',
                    id: ch.id,
                    name: isMainModuleRoom && mod ? mod.short : ch.name,
                  }),
                true,
              )}
            {ch.chatid !== 0 &&
              allowedToDelete &&
              menuItem(
                <Trash2 size={18} color={colors.red} />,
                deleteMenuLabel,
                () =>
                  setConfirmation({
                    action: 'delete',
                    id: ch.id,
                    name: isMainModuleRoom && mod ? mod.short : ch.name,
                    isModuleMain: isMainModuleRoom,
                    subrooms: moduleSubrooms,
                  }),
                true,
              )}
          </Pressable>
        </Pressable>
      </Modal>

      {confirmation && (
        <ChatActionConfirm
          visible
          action={confirmation.action}
          channelName={confirmation.name}
          isModuleMain={confirmation.isModuleMain}
          subrooms={confirmation.subrooms}
          onConfirm={() =>
            confirmation.action === 'leave'
              ? leaveChannel(confirmation.id)
              : deleteChannel(confirmation.id)
          }
          onClose={() => setConfirmation(null)}
        />
      )}
    </View>
  );
}

export function Archive() {
  const { navigate } = useUI();
  const { activeChannel, channels } = useServerState();
  const { colors, fs } = useTheme();
  const [jumpState, setJumpState] = useState<{ msgId: string | null; nonce: number }>({
    msgId: null,
    nonce: 0,
  });

  const ch = activeChannel.archived
    ? activeChannel
    : (channels.find((c) => c.archived) ?? activeChannel);
  const semCode = ch.semesterCode ?? 'SS25';
  const semLabel = formatSemesterLabel(semCode);
  const headerTitle = ch.archivedModuleTitle ? `${ch.name} (${ch.archivedModuleTitle})` : ch.name;

  return (
    <View style={[styles.flex1, { backgroundColor: '#f9fafb' }]}>
      <SubHeader tone="chat" title={headerTitle} sub={`${semCode} · Archiviert`}>
        <Pressable
          onPress={() => navigate('media')}
          accessibilityLabel="Dateien & Medien im Raum"
          style={styles.headerIconBtn}
        >
          <FolderOpen size={20} color="#ffffff" />
        </Pressable>
      </SubHeader>
      <View
        style={[
          styles.archiveBanner,
          { backgroundColor: colors.warnBg, borderBottomColor: 'rgba(180, 83, 9, 0.25)' },
        ]}
      >
        <ArchiveIcon size={18} color={colors.warn} />
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: fs(12.5), fontWeight: '700', color: colors.warn }}>
            Archivierter Kurs — {semLabel}
          </Text>
          <Text style={{ fontSize: fs(11.5), color: colors.g700 }}>
            Nur-Lese-Modus. Nachrichten und Dateien sind weiterhin abrufbar.
          </Text>
        </View>
      </View>
      <PinnedMessagesBar
        channel={ch}
        onJumpToMessage={(msgId) => {
          setJumpState((prev) => ({ msgId, nonce: prev.nonce + 1 }));
        }}
      />
      <ChatArea
        channel={ch}
        dateLabel={`Archiv (${semLabel})`}
        highlightedMsgId={jumpState.msgId}
        jumpNonce={jumpState.nonce}
      />
      <InputBar channel={ch} />
    </View>
  );
}

const SUBGROUP_TYPE_OPTIONS = [
  { value: 'Lerngruppe', label: 'Lerngruppe' },
  { value: 'Übungsblatt', label: 'Übungsblatt' },
  { value: 'Projekt', label: 'Projekt' },
];

export function SubgroupModal() {
  const { subgroupModal, setSubgroupModal, navigate } = useUI();
  const { modules, activeChannel, createSubgroup, activeSemesterCode } = useServerState();
  const { colors, fs, radii } = useTheme();
  const joinedMods = modules.filter((m) => m.joined);
  const initialModId =
    joinedMods.find((m) => m.id === subgroupModal)?.id ??
    joinedMods.find((m) => m.id === activeChannel?.moduleId)?.id ??
    joinedMods[0]?.id ??
    '';

  const [selectedModId, setSelectedModId] = useState<string>(initialModId);
  const [name, setName] = useState('');
  const [type, setType] = useState('Lerngruppe');
  const [busy, setBusy] = useState(false);

  if (!subgroupModal) return null;
  const close = () => setSubgroupModal(null);
  const currentMod = modules.find((m) => m.id === selectedModId) ?? joinedMods[0];
  if (!currentMod) return null;

  const previewName = buildSubgroupRoomName(
    currentMod,
    name.trim() || 'Name',
    type,
    activeSemesterCode,
  );
  const modOptions = joinedMods.map((m) => ({ value: m.id, label: `${m.short} — ${m.full}` }));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.sheetBackdrop} onPress={close}>
          <Pressable
            style={[styles.sheetBox, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.g300 }]} />
            <Text style={{ fontSize: fs(18), fontWeight: '700', color: colors.g900 }}>
              Untergruppe erstellen
            </Text>
            <Text style={{ fontSize: fs(12.5), color: colors.g500, marginBottom: 14 }}>
              in {currentMod.short} · {activeSemesterCode}
            </Text>

            <View style={{ gap: 12 }}>
              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                  Zugehöriges Modul (Kurs) *
                </Text>
                <SelectField
                  label="Modul auswählen"
                  value={selectedModId}
                  options={modOptions}
                  onChange={setSelectedModId}
                  disabled={busy}
                />
              </View>

              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                  Name der Untergruppe *
                </Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="z. B. Lerngruppe B"
                  placeholderTextColor={colors.g500}
                  autoFocus
                  editable={!busy}
                  style={[
                    styles.modalInput,
                    {
                      backgroundColor: colors.input,
                      borderColor: colors.inputBorder,
                      color: colors.g900,
                      borderRadius: radii.md,
                      fontSize: fs(14),
                    },
                  ]}
                />
                <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
                  Gespeichert als {previewName} ({previewName.length}/30 Zeichen)
                </Text>
              </View>

              <View style={{ gap: 4 }}>
                <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>Typ</Text>
                <SelectField
                  label="Untergruppen-Typ"
                  value={type}
                  options={SUBGROUP_TYPE_OPTIONS}
                  onChange={setType}
                  disabled={busy}
                />
              </View>

              <Pressable
                disabled={!name.trim() || busy}
                onPress={async () => {
                  if (!name.trim() || busy) return;
                  setBusy(true);
                  await createSubgroup(currentMod.id, name.trim(), type);
                  setBusy(false);
                }}
                style={[
                  styles.sheetPrimaryBtn,
                  {
                    backgroundColor: !name.trim() || busy ? colors.g300 : colors.red,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                  {busy ? 'Erstelle…' : 'Untergruppe erstellen'}
                </Text>
              </Pressable>

              <Pressable
                disabled={busy}
                onPress={close}
                style={[styles.sheetSecondaryBtn, { backgroundColor: colors.input, borderRadius: radii.md }]}
              >
                <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>
                  Abbrechen
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  close();
                  navigate('freegroup');
                }}
                style={{ alignItems: 'center', paddingVertical: 6 }}
              >
                <Text
                  style={{
                    color: colors.navy80,
                    fontSize: fs(13),
                    fontWeight: '600',
                    textDecorationLine: 'underline',
                  }}
                >
                  Lieber eine freie Gruppe anlegen? Hier klicken
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c, label: c }));

export function ModuleModal() {
  const { moduleModalOpen, setModuleModalOpen } = useUI();
  const { createModule, activeSemesterCode } = useServerState();
  const { colors, fs, radii } = useTheme();
  const [shortName, setShortName] = useState('');
  const [fullName, setFullName] = useState('');
  const [code, setCode] = useState('');
  const [prof, setProf] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0] ?? 'Pflicht — 1. Semester');
  const [busy, setBusy] = useState(false);

  if (!moduleModalOpen) return null;
  const close = () => setModuleModalOpen(false);

  const previewMod = {
    id: 'preview',
    slug: slugifyName(shortName.trim() || 'Modul'),
    abbr: 'M',
    short: shortName.trim() || 'Modul',
    full: fullName.trim() || 'Modul',
    code: code || 'INFB',
    prof: prof || 'Prof.',
    participants: 1,
    category,
    joined: true,
  };
  const previewServerName = buildModuleMainRoomName(previewMod, activeSemesterCode);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <Pressable style={styles.sheetBackdrop} onPress={close}>
          <Pressable
            style={[styles.sheetBox, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.sheetHandle, { backgroundColor: colors.g300 }]} />
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={{ fontSize: fs(18), fontWeight: '700', color: colors.g900 }}>
                Neues Modul (Kurs) anlegen
              </Text>
              <Text style={{ fontSize: fs(12.5), color: colors.g500, marginBottom: 14 }}>
                Erstellt das Modul + öffentlichen Hauptkanal auf dem Server
              </Text>

              <View style={{ gap: 11 }}>
                <View style={{ gap: 4 }}>
                  <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                    Kurzname (max. 14 Zeichen) *
                  </Text>
                  <TextInput
                    value={shortName}
                    onChangeText={setShortName}
                    maxLength={14}
                    placeholder="z. B. Mobile UI"
                    placeholderTextColor={colors.g500}
                    autoFocus
                    editable={!busy}
                    style={[
                      styles.modalInput,
                      {
                        backgroundColor: colors.input,
                        borderColor: colors.inputBorder,
                        color: colors.g900,
                        borderRadius: radii.md,
                        fontSize: fs(14),
                      },
                    ]}
                  />
                  <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
                    Server-Raumname: {previewServerName} ({previewServerName.length}/30 Zeichen)
                  </Text>
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                    Vollständiger Modulname
                  </Text>
                  <TextInput
                    value={fullName}
                    onChangeText={setFullName}
                    placeholder="z. B. Mobile User Interfaces"
                    placeholderTextColor={colors.g500}
                    editable={!busy}
                    style={[
                      styles.modalInput,
                      {
                        backgroundColor: colors.input,
                        borderColor: colors.inputBorder,
                        color: colors.g900,
                        borderRadius: radii.md,
                        fontSize: fs(14),
                      },
                    ]}
                  />
                </View>

                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                      Modul-Code
                    </Text>
                    <TextInput
                      value={code}
                      onChangeText={setCode}
                      placeholder="z. B. INFB501"
                      placeholderTextColor={colors.g500}
                      editable={!busy}
                      style={[
                        styles.modalInput,
                        {
                          backgroundColor: colors.input,
                          borderColor: colors.inputBorder,
                          color: colors.g900,
                          borderRadius: radii.md,
                          fontSize: fs(14),
                        },
                      ]}
                    />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                      Dozent/in
                    </Text>
                    <TextInput
                      value={prof}
                      onChangeText={setProf}
                      placeholder="z. B. Prof. Kohl"
                      placeholderTextColor={colors.g500}
                      editable={!busy}
                      style={[
                        styles.modalInput,
                        {
                          backgroundColor: colors.input,
                          borderColor: colors.inputBorder,
                          color: colors.g900,
                          borderRadius: radii.md,
                          fontSize: fs(14),
                        },
                      ]}
                    />
                  </View>
                </View>

                <View style={{ gap: 4 }}>
                  <Text style={{ fontSize: fs(12.5), fontWeight: '600', color: colors.g700 }}>
                    Kategorie
                  </Text>
                  <SelectField
                    label="Kategorie wählen"
                    value={category}
                    options={CATEGORY_OPTIONS}
                    onChange={setCategory}
                    disabled={busy}
                  />
                </View>

                <Pressable
                  disabled={!shortName.trim() || busy}
                  onPress={async () => {
                    if (!shortName.trim() || busy) return;
                    setBusy(true);
                    await createModule(
                      shortName.trim(),
                      fullName.trim() || shortName.trim(),
                      code.trim(),
                      prof.trim(),
                      category,
                    );
                    setBusy(false);
                  }}
                  style={[
                    styles.sheetPrimaryBtn,
                    {
                      backgroundColor: !shortName.trim() || busy ? colors.g300 : colors.red,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(14) }}>
                    {busy ? 'Erstelle Modul…' : 'Modul & Hauptkanal erstellen'}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={busy}
                  onPress={close}
                  style={[styles.sheetSecondaryBtn, { backgroundColor: colors.input, borderRadius: radii.md }]}
                >
                  <Text style={{ color: colors.g900, fontWeight: '600', fontSize: fs(14) }}>
                    Abbrechen
                  </Text>
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  chatFilterBar: {
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 6,
  },
  segmentedControl: {
    flexDirection: 'row',
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    borderRadius: 9999,
    padding: 3,
    gap: 3,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 9999,
  },
  segBadge: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 9999,
  },
  segBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  chatSubToolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: 1,
    gap: 8,
  },
  toolbarTextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 5,
  },
  toolbarActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 9999,
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1.2,
    borderColor: 'rgba(255,255,255,0.28)',
  },
  treeGroup: {
    borderBottomWidth: 1,
  },
  treeHeadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 14,
    paddingVertical: 6,
  },
  treeHeadToggle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  treeTitle: {
    color: '#ffffff',
    fontWeight: '700',
    flexShrink: 1,
  },
  treeCountPill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
  },
  treeHeadAction: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  treeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 9,
    paddingLeft: 24,
    paddingRight: 16,
  },
  treeItemSub: {
    paddingLeft: 14,
  },
  treeSubList: {
    marginLeft: 34,
    borderLeftWidth: 1.5,
  },
  channelIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  treeBadgesWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  treeMutedIcon: {
    opacity: 0.9,
  },
  treeQueuePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245,158,11,0.26)',
    borderWidth: 1,
    borderColor: 'rgba(251,191,36,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
  },
  treeDraftPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(227,0,57,0.24)',
    borderWidth: 1,
    borderColor: 'rgba(251,113,133,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
  },
  treeEmptyState: {
    padding: 32,
    alignItems: 'center',
    gap: 12,
  },
  emptyCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  archiveSemHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: 'rgba(0,0,0,0.24)',
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  archiveSemBadge: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16,24,40,0.45)',
    justifyContent: 'flex-end',
  },
  sheetBox: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '85%',
  },
  sheetHandle: {
    width: 38,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetPrimaryBtn: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  sheetSecondaryBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetDangerBtn: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(227,0,57,0.3)',
  },
  modalInput: {
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dialogBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16,24,40,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialogCard: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    gap: 8,
  },
  dialogBtn: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cascadeBox: {
    width: '100%',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    gap: 3,
    marginTop: 4,
  },
  outagePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(245,158,11,0.25)',
    borderWidth: 1,
    borderColor: 'rgba(251,191,36,0.45)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(16,24,40,0.3)',
    alignItems: 'flex-end',
    paddingTop: 64,
    paddingRight: 12,
  },
  menuCard: {
    width: 245,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 6,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
    elevation: 8,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  archiveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
});
