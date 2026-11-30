import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MainHeader, TabBar } from '../../components/Layout';
import { useServerState } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

export function Notifications() {
  const { notifs, markAllRead, openNotif } = useServerState();
  const { colors, fs } = useTheme();
  const fresh = notifs.filter((n) => n.unread);
  const old = notifs.filter((n) => !n.unread);

  const renderItem = (n: (typeof notifs)[number]) => (
    <Pressable
      key={n.id}
      onPress={() => openNotif(n)}
      style={({ pressed }) => [
        styles.notifItem,
        {
          backgroundColor: pressed ? colors.bg : colors.surface,
          borderBottomColor: colors.line,
        },
      ]}
    >
      <View
        style={[
          styles.notifDot,
          { backgroundColor: n.unread ? colors.red : colors.g300 },
        ]}
      />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: fs(13.5), color: colors.g900, lineHeight: fs(19) }}>
          {n.html}
        </Text>
        <Text style={{ fontSize: fs(11.5), color: colors.g500, marginTop: 2 }}>{n.time}</Text>
      </View>
    </Pressable>
  );

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <MainHeader title="Benachrichtigungen" />
      <ScrollView style={styles.flex1}>
        <View style={[styles.rowBetween, { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 4 }]}>
          <Text style={{ fontSize: fs(12), fontWeight: '700', color: colors.g500 }}>
            NEU ({fresh.length})
          </Text>
          <Pressable disabled={!fresh.length} onPress={markAllRead}>
            <Text
              style={{
                fontSize: fs(13),
                fontWeight: '600',
                color: fresh.length ? colors.navy : colors.g400,
              }}
            >
              Alle lesen
            </Text>
          </Pressable>
        </View>
        {fresh.map(renderItem)}
        {!fresh.length && (
          <View style={{ padding: 24, alignItems: 'center' }}>
            <Text style={{ color: colors.g500, fontSize: fs(13.5) }}>Alles gelesen.</Text>
          </View>
        )}
        {old.length > 0 && (
          <>
            <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
              FRÜHER
            </Text>
            {old.map(renderItem)}
          </>
        )}
      </ScrollView>
      <TabBar active="notifications" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  secHeading: {
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 6,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  notifItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  notifDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    marginTop: 6,
  },
});
