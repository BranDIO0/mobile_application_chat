import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, MessageCircle, X } from 'lucide-react-native';
import { MainHeader, TabBar } from '../../components/Layout';
import { OfflineNotice } from '../../components/common/OfflineNotice';
import { useServerState } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

export function Invitations() {
  const { invitations, respondInvitation, joinRoomById, openChannel, isOffline } =
    useServerState();
  const { colors, fs, radii } = useTheme();
  const [joinId, setJoinId] = useState('');
  const [joining, setJoining] = useState(false);

  const open = invitations.filter((i) => i.status === 'open');
  const archived = invitations.filter((i) => i.status !== 'open');

  const handleJoinById = async () => {
    const num = Number(joinId.trim());
    if (!joinId.trim() || Number.isNaN(num) || joining) return;
    setJoining(true);
    const ok = await joinRoomById(num);
    setJoining(false);
    if (ok) {
      setJoinId('');
      openChannel(String(num));
    }
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <MainHeader title="Einladungen" />
      <ScrollView style={styles.flex1} contentContainerStyle={{ paddingBottom: 20 }}>
        {isOffline && (
          <View style={{ paddingHorizontal: 18, paddingTop: 10 }}>
            <OfflineNotice message="Offline – neue Einladungen laden und beitreten erfordert eine Serververbindung." />
          </View>
        )}
        <View style={{ paddingHorizontal: 18, paddingTop: 6, paddingBottom: 10 }}>
          <View
            style={[
              styles.panel,
              { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <Text style={{ fontSize: fs(13), fontWeight: '700', color: colors.g900 }}>
              Direkt per Raum-ID beitreten
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TextInput
                value={joinId}
                onChangeText={setJoinId}
                keyboardType="numeric"
                placeholder="Raum-ID (z. B. 0 oder 12)"
                placeholderTextColor={colors.g500}
                onSubmitEditing={() => void handleJoinById()}
                style={[
                  styles.input,
                  {
                    flex: 1,
                    backgroundColor: colors.input,
                    borderColor: colors.inputBorder,
                    color: colors.g900,
                    borderRadius: 10,
                    fontSize: fs(14),
                  },
                ]}
              />
              <Pressable
                disabled={!joinId.trim() || joining || isOffline}
                onPress={() => void handleJoinById()}
                style={[
                  styles.joinBtn,
                  {
                    backgroundColor: !joinId.trim() || joining || isOffline ? colors.g300 : colors.navy,
                    borderRadius: 10,
                  },
                ]}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(13) }}>
                  {joining ? '…' : 'Beitreten'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        <Text style={[styles.catHeading, { color: colors.g500, fontSize: fs(12) }]}>
          OFFEN ({open.length})
        </Text>
        {open.length === 0 && (
          <View style={{ padding: 20, alignItems: 'center' }}>
            <Text style={{ color: colors.g500, fontSize: fs(13.5) }}>
              Keine offenen Einladungen.
            </Text>
          </View>
        )}
        {open.map((i) => (
          <View
            key={i.id}
            style={[
              styles.inviteCard,
              { backgroundColor: colors.surface, borderColor: colors.line, borderRadius: radii.lg },
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={[styles.roomIconBox, { backgroundColor: colors.chatBg }]}>
                <MessageCircle size={20} color={colors.navy} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: fs(14.5), fontWeight: '700', color: colors.g900 }}>
                  {i.room}
                </Text>
                <Text style={{ fontSize: fs(12), color: colors.g500 }}>
                  Von {i.from} · {i.when}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
              <Pressable
                disabled={isOffline}
                onPress={() => void respondInvitation(i.id, true)}
                style={[
                  styles.invActionBtn,
                  {
                    backgroundColor: isOffline ? colors.g300 : colors.navy,
                    borderRadius: radii.md,
                  },
                ]}
              >
                <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(13) }}>
                  Annehmen
                </Text>
              </Pressable>
              <Pressable
                disabled={isOffline}
                onPress={() => void respondInvitation(i.id, false)}
                style={[
                  styles.invActionBtn,
                  {
                    backgroundColor: colors.input,
                    borderRadius: radii.md,
                    opacity: isOffline ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={{ color: colors.g700, fontWeight: '600', fontSize: fs(13) }}>
                  Ablehnen
                </Text>
              </Pressable>
            </View>
          </View>
        ))}

        {archived.length > 0 && (
          <>
            <Text style={[styles.catHeading, { color: colors.g500, fontSize: fs(12) }]}>
              ARCHIVIERT
            </Text>
            {archived.map((i) => (
              <View
                key={i.id}
                style={[
                  styles.listRow,
                  {
                    backgroundColor: colors.surface,
                    borderBottomColor: colors.line,
                    paddingHorizontal: 18,
                  },
                ]}
              >
                <View
                  style={[
                    styles.smAv,
                    { backgroundColor: i.status === 'accepted' ? colors.success : colors.g400 },
                  ]}
                >
                  {i.status === 'accepted' ? (
                    <Check size={15} color="#ffffff" strokeWidth={3} />
                  ) : (
                    <X size={15} color="#ffffff" strokeWidth={3} />
                  )}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: fs(14), fontWeight: '600', color: colors.g900 }}>
                    {i.room}
                  </Text>
                  <Text style={{ fontSize: fs(12), color: colors.g500 }}>
                    {i.status === 'accepted' ? 'Angenommen' : 'Abgelehnt'} · {i.when}
                  </Text>
                </View>
              </View>
            ))}
          </>
        )}
      </ScrollView>
      <TabBar active="invitations" />
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  panel: {
    padding: 14,
    borderWidth: 1,
    gap: 10,
  },
  input: {
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  joinBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catHeading: {
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 6,
  },
  inviteCard: {
    marginHorizontal: 18,
    marginBottom: 10,
    padding: 14,
    borderWidth: 1,
  },
  roomIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  invActionBtn: {
    flex: 1,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  smAv: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
