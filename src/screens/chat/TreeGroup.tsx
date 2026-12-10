import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronDown, ChevronRight, Clock, PenLine, Plus, VolumeX } from 'lucide-react-native';
import type { Channel } from '../../data/catalog';
import { useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { formatUnreadCount } from '../../utils/unreadCounts';
import {
  ChannelTypeIcon,
  isSubroomChannel,
  sortChannelsByType,
  triggerHaptic,
} from './channelHelpers';

interface TreeGroupProps {
  id: string;
  title: string;
  items: Channel[];
  addLabel?: string;
  onAdd?: () => void;
  muted?: boolean;
  onLongPressSubroom?: (c: Channel) => void;
}

export function TreeGroup({
  id,
  title,
  items,
  addLabel,
  onAdd,
  muted,
  onLongPressSubroom,
}: TreeGroupProps) {
  const { collapsed, toggleCollapsed, isChannelMuted } = useUI();
  const { activeChannelId, openChannel, drafts, outboxQueue, unreadCounts } = useServerState();
  const { colors, fs, highContrast } = useTheme();
  const closed = collapsed.includes(id);

  const isMutedRoom = (c: Channel) => !c.archived && isSubroomChannel(c) && isChannelMuted(c.id);

  /** Roter Zähler neuer Nachrichten wie bei WhatsApp (Issue #65); stummgeschaltet = grau. */
  const renderUnreadPill = (count: number, muted: boolean) => (
    <View
      style={[styles.unreadPill, { backgroundColor: muted ? 'rgba(255,255,255,0.22)' : colors.red }]}
      accessibilityLabel={`${count} ${count === 1 ? 'neue Nachricht' : 'neue Nachrichten'}`}
    >
      <Text style={[styles.unreadPillText, { fontSize: fs(11) }]}>{formatUnreadCount(count)}</Text>
    </View>
  );

  const renderChannelBadges = (c: Channel) => {
    const draftText = drafts[c.id]?.trim();
    const queuedCount = outboxQueue.filter((q) => q.channelId === c.id).length;
    const mutedRoom = isMutedRoom(c);
    const unread = c.archived ? 0 : (unreadCounts[c.id] ?? 0);
    if (c.archived || (!draftText && queuedCount === 0 && !mutedRoom && unread === 0)) return null;

    return (
      <View style={styles.treeBadgesWrap}>
        {mutedRoom && (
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
        {unread > 0 && renderUnreadPill(unread, mutedRoom)}
      </View>
    );
  };

  // Eingeklappt: Summe der neuen Nachrichten aller Räume statt Anzahl der Räume (Issue #65).
  // Stummgeschaltete Räume zählen nur, wenn sonst nichts Neues da ist (dann grau).
  let unreadLoud = 0;
  let unreadMuted = 0;
  for (const c of items) {
    const n = c.archived ? 0 : (unreadCounts[c.id] ?? 0);
    if (isMutedRoom(c)) unreadMuted += n;
    else unreadLoud += n;
  }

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
          {closed && unreadLoud > 0 && renderUnreadPill(unreadLoud, false)}
          {closed && unreadLoud === 0 && unreadMuted > 0 && renderUnreadPill(unreadMuted, true)}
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

const styles = StyleSheet.create({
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
  unreadPill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadPillText: {
    color: '#ffffff',
    fontWeight: '800',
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
});
