import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Archive as ArchiveIcon, ChevronDown, ChevronRight, Plus } from 'lucide-react-native';
import { MainHeader, TabBar } from '../../components/Layout';
import { GlobalChatSearch } from '../../components/chat/GlobalChatSearch';
import type { Channel } from '../../data/catalog';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { groupArchivedChannelsBySemester } from '../../utils/archiveGrouping';
import { ChatActionConfirm } from './ChatActionConfirm';
import { SubroomActionSheet } from './SubroomActionSheet';
import { TreeGroup } from './TreeGroup';

export function Chats() {
  const {
    stuckTracker,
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
    setPendingChatJump,
    toast,
  } = useUI();
  const { mockMode, userRole } = useAuthContext();
  const {
    modules,
    channels,
    moduleOf,
    activeChannel,
    openChannel,
    deleteChannel,
    canCreateModule,
    canDeleteChannel,
    activeSemesterLabel,
    loadRoomHistories,
    loadingRoomHistories,
  } = useServerState();
  const { colors, fs, radii } = useTheme();
  const [searchQuery, setSearchQuery] = useState('');
  const [longPressedSubroom, setLongPressedSubroom] = useState<Channel | null>(null);
  const [confirmDeleteSubroom, setConfirmDeleteSubroom] = useState<Channel | null>(null);
  const isGlobalSearching = searchQuery.trim().length > 0;
  const [collapsedSemesters, setCollapsedSemesters] = useState<string[]>([]);

  // #84: Messages are only loaded per room, so load every room's history (incl. archive) while
  // searching. Re-runs only when the set of rooms changes, not on every new message.
  const roomIdsKey = channels.map((c) => c.chatid).join(',');
  useEffect(() => {
    if (!isGlobalSearching || !roomIdsKey) return;
    void loadRoomHistories(roomIdsKey.split(',').map(Number));
  }, [isGlobalSearching, roomIdsKey, loadRoomHistories]);

  /** Count repeated taps on the selected category separately from actual navigation. */
  const selectCategory = (next: typeof tab) => {
    if (next === tab) stuckTracker.repeatToggle(`chat-tab:${next}`);
    else setTab(next);
  };

  const joined = modules.filter((m) => m.joined);
  const custom = channels.filter((c) => !c.moduleId && !c.archived);
  const archived = channels.filter((c) => c.archived);
  const archivedSemesterSections = groupArchivedChannelsBySemester(archived);

  const ws26Count = joined.length;
  const customCount = custom.length;
  const archiveCount = archived.length;
  const allJoinedCollapsed = joined.length > 0 && joined.every((m) => collapsed.includes(m.id));

  return (
    <View style={[styles.flex1, { backgroundColor: colors.navy }]}>
      <MainHeader title="Chats" />

      <GlobalChatSearch
        query={searchQuery}
        onChangeQuery={setSearchQuery}
        channels={channels}
        moduleOf={moduleOf}
        isLoadingHistories={loadingRoomHistories}
        onSelectChannel={(chId) => {
          setSearchQuery('');
          openChannel(chId);
        }}
        onSelectMessageHit={(hit, activeQ) => {
          setPendingChatJump({
            channelId: hit.channel.id,
            msgId: hit.msg.id,
            query: activeQ,
          });
          setSearchQuery('');
          openChannel(hit.channel.id);
        }}
      />

      {!isGlobalSearching && (
        <>
          <View style={[styles.chatFilterBar, { backgroundColor: colors.navy }]}>
        <View style={styles.segmentedControl}>
          <Pressable
            onPress={() => selectCategory('ws26')}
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
            onPress={() => selectCategory('custom')}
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
              onPress={() => selectCategory('archive')}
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
                  <Pressable
                    onPress={() => {
                      stuckTracker.repeatToggle(`semester:${sec.semCode}`);
                      setCollapsedSemesters((prev) =>
                        prev.includes(sec.semCode)
                          ? prev.filter((code) => code !== sec.semCode)
                          : [...prev, sec.semCode],
                      );
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={sec.heading}
                    accessibilityState={{ expanded: !collapsedSemesters.includes(sec.semCode) }}
                    style={[
                      styles.archiveSemHeading,
                      { borderTopColor: colors.navyLine, borderBottomColor: colors.navyLine },
                    ]}
                  >
                    {collapsedSemesters.includes(sec.semCode) ? (
                      <ChevronRight size={18} color="#cbd5e1" />
                    ) : (
                      <ChevronDown size={18} color="#cbd5e1" />
                    )}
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
                  </Pressable>
                  {!collapsedSemesters.includes(sec.semCode) &&
                    sec.groups.map((grp) => (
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
        </>
      )}

      <TabBar active="chats" />

      <SubroomActionSheet
        channel={longPressedSubroom}
        muted={longPressedSubroom ? isChannelMuted(longPressedSubroom.id) : false}
        canDelete={longPressedSubroom ? canDeleteChannel(longPressedSubroom) : false}
        onToggleMute={(target) => {
          const wasMuted = isChannelMuted(target.id);
          toggleMuteChannel(target.id);
          setLongPressedSubroom(null);
          toast(
            wasMuted
              ? `Stummschaltung für „${target.name}“ aufgehoben`
              : `Unterraum „${target.name}“ stummgeschaltet`,
          );
        }}
        onOpen={(target) => {
          setLongPressedSubroom(null);
          openChannel(target.id);
        }}
        onRequestDelete={(target) => {
          setLongPressedSubroom(null);
          setConfirmDeleteSubroom(target);
        }}
        onClose={() => setLongPressedSubroom(null)}
      />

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
    minHeight: 44,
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
});
