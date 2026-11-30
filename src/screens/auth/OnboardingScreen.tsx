import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Check, ChevronRight } from 'lucide-react-native';
import { StatusBar } from '../../components/Layout';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';

const STEPS = [
  {
    n: 1,
    title: 'Kursen beitreten / Modul anlegen',
    desc: 'Wähle oder erstelle deine Fächer im Modulkatalog',
  },
  {
    n: 2,
    title: 'Lerngruppe erstellen',
    desc: 'Erstelle Unterräume für Projekte & Übungen',
  },
  {
    n: 3,
    title: 'Kommilitonen einladen',
    desc: 'Per Hochschulkürzel einladen',
  },
];

export function Onboarding() {
  const { userId } = useAuthContext();
  const { obDone, navigate, tab, setSubgroupModal } = useUI();
  const { setActiveChannelId, channels, modules } = useServerState();
  const { colors, fs, radii } = useTheme();
  const next = STEPS.find((s) => !obDone.includes(s.n))?.n ?? 4;
  const progress = [33, 55, 78, 100][obDone.length] ?? 100;

  const go = (n: number) => {
    const firstActive = channels.find((c) => !c.archived)?.id ?? '0';
    const firstMod = modules.find((m) => m.joined)?.id ?? modules[0]?.id ?? 'mathe1';
    if (n === 1) navigate('catalog');
    if (n === 2) {
      setActiveChannelId(firstActive);
      navigate('chat');
      setSubgroupModal(firstMod);
    }
    if (n === 3) {
      setActiveChannelId(firstActive);
      navigate('invite');
    }
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <StatusBar />
      <View style={styles.obHeader}>
        <Text style={{ fontSize: fs(23), fontWeight: '700', color: colors.g900 }}>
          Willkommen, {userId}!
        </Text>
      </View>
      <View style={[styles.progressBar, { backgroundColor: colors.line }]}>
        <View
          style={[styles.progressFill, { width: `${progress}%`, backgroundColor: colors.red }]}
        />
      </View>
      <ScrollView contentContainerStyle={[styles.formBody, { paddingTop: 18, gap: 12 }]}>
        <View>
          <Text style={{ fontSize: fs(17), fontWeight: '700', color: colors.g900 }}>
            {next > 3 ? 'Alles erledigt!' : 'Schnellstart in 3 Schritten'}
          </Text>
          <Text style={{ fontSize: fs(13), color: colors.g500, marginTop: 2 }}>
            So nutzt du HEy! optimal für dein Studium.
          </Text>
        </View>

        {STEPS.map((s) => {
          const done = obDone.includes(s.n);
          const isDim = !done && s.n !== next;
          return (
            <Pressable
              key={s.n}
              onPress={() => go(s.n)}
              style={({ pressed }) => [
                styles.obStep,
                {
                  backgroundColor: colors.surface,
                  borderColor: done ? colors.success : colors.line,
                  borderRadius: radii.lg,
                  opacity: isDim ? 0.65 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <View
                style={[
                  styles.obNum,
                  { backgroundColor: done ? colors.success : colors.navy },
                ]}
              >
                {done ? (
                  <Check size={15} color="#ffffff" strokeWidth={3} />
                ) : (
                  <Text style={{ color: '#ffffff', fontWeight: '700', fontSize: fs(13) }}>
                    {s.n}
                  </Text>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: fs(14), fontWeight: '700', color: colors.g900 }}>
                  {s.title}
                </Text>
                <Text style={{ fontSize: fs(12), color: colors.g500, marginTop: 2 }}>{s.desc}</Text>
              </View>
              <ChevronRight size={20} color={colors.g400} />
            </Pressable>
          );
        })}

        <Pressable
          onPress={() => (next === 1 ? go(1) : tab('chats'))}
          style={({ pressed }) => [
            styles.btnPrimary,
            {
              backgroundColor: colors.red,
              borderRadius: radii.lg,
              marginTop: 8,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Text style={[styles.btnPrimaryText, { fontSize: fs(15) }]}>
            {next === 1 ? 'Zum Modulkatalog' : 'Zu den Chats'}
          </Text>
        </Pressable>

        <View style={styles.linkRow}>
          <Pressable onPress={() => tab('chats')}>
            <Text style={{ color: colors.navy, fontSize: fs(13.5), fontWeight: '600' }}>
              Überspringen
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
  formBody: {
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  obHeader: {
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  progressBar: {
    height: 5,
    width: '100%',
  },
  progressFill: {
    height: '100%',
  },
  obStep: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderWidth: 1.5,
  },
  obNum: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimary: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnPrimaryText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
});
