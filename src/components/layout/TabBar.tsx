import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bell, LibraryBig, Mail, MessageCircle } from 'lucide-react-native';
import type { ScreenId } from '../../data/catalog';
import { useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

const TABS = [
  { id: 'chats', Icon: MessageCircle, label: 'Chats', shortLabel: 'Chats' },
  { id: 'catalog', Icon: LibraryBig, label: 'Modulkatalog', shortLabel: 'Katalog' },
  { id: 'invitations', Icon: Mail, label: 'Einladungen', shortLabel: 'Einladungen' },
  { id: 'notifications', Icon: Bell, label: 'Benachrichtigungen', shortLabel: 'Infos' },
] as const;

export function TabBar({ active }: { active: ScreenId }) {
  const { tab, settings, stuckTracker } = useUI();
  const { invitations, notifs } = useServerState();
  const { colors, fs } = useTheme();
  const insets = useSafeAreaInsets();

  const open = invitations.filter((i) => i.status === 'open').length;
  const unread = notifs.some((n) => n.unread);
  const showLabels = settings.showTabLabels;

  return (
    <View
      style={[
        styles.tabBar,
        {
          backgroundColor: colors.bg,
          borderTopColor: colors.line,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      {TABS.map(({ id, Icon, label, shortLabel }) => {
        const on = id === active;
        return (
          <Pressable
            key={id}
            onPress={() => {
              // Repeated taps on the selected tab do not change screens, but may signal confusion.
              if (on) stuckTracker.repeatToggle(`navigation-tab:${id}`);
              else tab(id);
            }}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            style={styles.tabBtn}
          >
            <View
              style={[
                styles.tabTopIndicator,
                { backgroundColor: on ? colors.red : 'transparent' },
              ]}
            />
            <View style={styles.iconWrap}>
              <Icon
                size={showLabels ? 22 : 26}
                strokeWidth={on ? 2.4 : 1.8}
                color={on ? colors.g900 : colors.g600}
              />
              {id === 'invitations' && open > 0 && (
                <View style={[styles.tabBadge, { backgroundColor: colors.red, borderColor: colors.bg }]}>
                  <Text style={styles.tabBadgeText}>{open}</Text>
                </View>
              )}
              {id === 'notifications' && unread && (
                <View style={[styles.tabDot, { backgroundColor: colors.red, borderColor: colors.bg }]} />
              )}
            </View>
            {showLabels && (
              <Text
                numberOfLines={1}
                style={{
                  fontSize: fs(10.5),
                  fontWeight: on ? '700' : '600',
                  color: on ? colors.g900 : colors.g600,
                  marginTop: 2,
                }}
              >
                {shortLabel}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
  },
  tabBtn: {
    flex: 1,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabTopIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3.5,
  },
  iconWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadge: {
    position: 'absolute',
    top: -6,
    right: -12,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBadgeText: {
    color: '#ffffff',
    fontSize: 9.5,
    fontWeight: '700',
  },
  tabDot: {
    position: 'absolute',
    top: -3,
    right: -5,
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: 2,
  },
});
