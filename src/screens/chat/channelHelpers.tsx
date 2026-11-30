import { Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Archive as ArchiveIcon, FileText, FolderKanban, Hash, Users } from 'lucide-react-native';
import type { Channel } from '../../data/catalog';

export function triggerHaptic() {
  if (Platform.OS !== 'web') {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  }
}

export function isSubroomChannel(c: Channel): boolean {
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

export function sortChannelsByType(channels: Channel[]): Channel[] {
  return [...channels].sort((a, b) => {
    const prioA = SUBTYPE_PRIORITY[a.subtype ?? 'study'] ?? 99;
    const prioB = SUBTYPE_PRIORITY[b.subtype ?? 'study'] ?? 99;
    if (prioA !== prioB) return prioA - prioB;
    return a.name.localeCompare(b.name, 'de', { numeric: true });
  });
}

export function ChannelTypeIcon({ c, highContrast }: { c: Channel; highContrast: boolean }) {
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

const styles = StyleSheet.create({
  channelIconWrap: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
