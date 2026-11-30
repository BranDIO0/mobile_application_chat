import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Check, ChevronRight, Eye, EyeOff } from 'lucide-react-native';
import { LOGO_ASSET, StatusBar, SubHeader } from '../components/Layout';
import { useAuthContext, useServerState, useUI } from '../context/AppContext';
import { useTheme } from '../theme/theme';

export function Splash() {
  const { finishSplash, validatingSession } = useAuthContext();
  const { colors, fs } = useTheme();

  useEffect(() => {
    if (validatingSession) return;
    const t = setTimeout(finishSplash, 1400);
    return () => clearTimeout(t);
  }, [validatingSession, finishSplash]);

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <StatusBar />
      <Pressable style={styles.splash} onPress={finishSplash} accessibilityLabel="Weiter">
        <Image source={LOGO_ASSET} style={styles.splashLogo} resizeMode="contain" />
        <Text style={[styles.splashName, { color: colors.navy, fontSize: fs(34) }]}>HEy!</Text>
        <Text style={{ color: colors.g500, fontSize: fs(14), marginBottom: 18 }}>
          Hochschul-Kommunikation
        </Text>
        <ActivityIndicator size="small" color={colors.red} />
        <Text style={{ color: colors.g500, fontSize: fs(12), marginTop: 10 }}>
          Sitzung wird geprüft…
        </Text>
      </Pressable>
    </View>
  );
}

function Checkbox({
  on,
  onChange,
  children,
}: {
  on: boolean;
  onChange: (v: boolean) => void;
  children: string;
}) {
  const { colors, fs } = useTheme();
  return (
    <Pressable
      onPress={() => onChange(!on)}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      style={styles.checkboxRow}
    >
      <View
        style={[
          styles.checkboxBox,
          {
            borderColor: on ? colors.navy : colors.inputBorder,
            backgroundColor: on ? colors.navy : colors.surface,
          },
        ]}
      >
        {on && <Check size={13} color="#ffffff" strokeWidth={3} />}
      </View>
      <Text style={{ color: colors.g700, fontSize: fs(13.5) }}>{children}</Text>
    </Pressable>
  );
}

function ModePillSelector({ disabled }: { disabled?: boolean }) {
  const { serverMode, setServerMode } = useAuthContext();
  const { toast } = useUI();
  const { colors, fs, radii } = useTheme();
  const options: { id: 'live' | 'backup' | 'mock'; label: string; toastText: string }[] = [
    {
      id: 'live',
      label: 'HSE-Live',
      toastText: 'HSE-Server (www2.hs-esslingen.de) aktiv',
    },
    {
      id: 'backup',
      label: 'Backup-Server',
      toastText: 'Backup-Server (api.chat.throin.de) aktiv',
    },
    {
      id: 'mock',
      label: 'Mockup',
      toastText: 'Mockup-Daten (Lokaler Server) aktiv',
    },
  ];

  return (
    <View
      style={[
        styles.pillGroup,
        {
          backgroundColor: colors.input,
          borderColor: colors.line,
          borderRadius: radii.md,
        },
      ]}
    >
      {options.map((opt) => {
        const active = serverMode === opt.id;
        return (
          <Pressable
            key={opt.id}
            disabled={disabled}
            onPress={() => {
              setServerMode(opt.id);
              toast(opt.toastText);
            }}
            style={[
              styles.pillBtn,
              {
                backgroundColor: active ? colors.navy : 'transparent',
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: fs(11.5),
                fontWeight: '700',
                color: active ? '#ffffff' : colors.g600,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function AccessTokenField({
  value,
  onChange,
  disabled,
  error,
}: {
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
  error?: string | null;
}) {
  const [visible, setVisible] = useState(false);
  const { colors, fs, radii } = useTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.g700, fontSize: fs(13) }]}>
        X-Access-Token (HSE-Live)
      </Text>
      <View style={styles.inputWithIconWrap}>
        <TextInput
          value={value}
          onChangeText={onChange}
          placeholder="Token eingeben (z. B. a71d…)"
          placeholderTextColor={colors.g500}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          editable={!disabled}
          style={[
            styles.input,
            {
              flex: 1,
              paddingRight: 42,
              backgroundColor: colors.surface,
              borderColor: error ? colors.red : colors.inputBorder,
              color: colors.g900,
              borderRadius: radii.md,
              fontSize: fs(14),
            },
          ]}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityLabel={visible ? 'Token verbergen' : 'Token anzeigen'}
          style={styles.eyeBtn}
        >
          {visible ? <EyeOff size={17} color={colors.g500} /> : <Eye size={17} color={colors.g500} />}
        </Pressable>
      </View>
      {error ? (
        <Text style={{ color: colors.red, fontSize: fs(12) }}>{error}</Text>
      ) : (
        <Text style={{ color: colors.g500, fontSize: fs(11.5) }}>
          Wird nur lokal auf dem Gerät gespeichert (nicht im Code).
        </Text>
      )}
    </View>
  );
}

export function Login() {
  const { login, remember, userId, mockMode, serverMode, accessToken, setAccessToken } =
    useAuthContext();
  const { navigate } = useUI();
  const { colors, fs, radii } = useTheme();
  const [id, setId] = useState(userId);
  const [pw, setPw] = useState('');
  const [keep, setKeep] = useState(remember);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tokenErr, setTokenErr] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (loading) return;
    if (serverMode === 'live' && !accessToken.trim()) {
      setTokenErr('Bitte X-Access-Token für den HSE-Live-Server eingeben.');
      return;
    }
    setLoading(true);
    setErr(null);
    setTokenErr(null);
    const effectivePw = pw || (mockMode ? 'password123' : '');
    const errorMsg = await login(id, effectivePw, keep);
    if (errorMsg) setErr(errorMsg);
    setLoading(false);
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <StatusBar />
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.formBody}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brand}>
            <Image source={LOGO_ASSET} style={styles.brandLogo} resizeMode="contain" />
            <Text style={[styles.brandName, { color: colors.navy, fontSize: fs(28) }]}>HEy!</Text>
            <Text style={{ color: colors.g500, fontSize: fs(13.5) }}>
              Anmelden mit Hochschulkürzel
            </Text>
          </View>

          <ModePillSelector disabled={loading} />

          {serverMode === 'live' && (
            <AccessTokenField
              value={accessToken}
              onChange={(v) => {
                setAccessToken(v);
                if (tokenErr) setTokenErr(null);
                if (err) setErr(null);
              }}
              disabled={loading}
              error={tokenErr}
            />
          )}

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.g700, fontSize: fs(13) }]}>
              Hochschulkürzel (User-ID)
            </Text>
            <TextInput
              value={id}
              onChangeText={(v) => {
                setId(v);
                if (err) setErr(null);
              }}
              placeholder="z. B. jaehit00"
              placeholderTextColor={colors.g500}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: err ? colors.red : colors.inputBorder,
                  color: colors.g900,
                  borderRadius: radii.md,
                  fontSize: fs(14),
                },
              ]}
            />
            <Text style={{ color: colors.g500, fontSize: fs(11.5) }}>
              Format: 4 Buchstaben + &quot;it&quot; + 2 Ziffern (z. B. jaehit00)
            </Text>
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.g700, fontSize: fs(13) }]}>Passwort</Text>
            <TextInput
              value={pw}
              onChangeText={(v) => {
                setPw(v);
                if (err) setErr(null);
              }}
              placeholder={mockMode ? 'Optional im Mock-Modus' : 'Mind. 6 Zeichen'}
              placeholderTextColor={colors.g500}
              secureTextEntry
              autoCapitalize="none"
              editable={!loading}
              onSubmitEditing={() => void handleSubmit()}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: err ? colors.red : colors.inputBorder,
                  color: colors.g900,
                  borderRadius: radii.md,
                  fontSize: fs(14),
                },
              ]}
            />
            {err ? <Text style={{ color: colors.red, fontSize: fs(12) }}>{err}</Text> : null}
          </View>

          <Checkbox on={keep} onChange={setKeep}>
            Angemeldet bleiben (Auto-Login)
          </Checkbox>

          <Pressable
            disabled={loading}
            onPress={() => void handleSubmit()}
            style={({ pressed }) => [
              styles.btnPrimary,
              {
                backgroundColor: colors.red,
                borderRadius: radii.lg,
                opacity: loading ? 0.65 : pressed ? 0.85 : 1,
                marginTop: 6,
              },
            ]}
          >
            <Text style={[styles.btnPrimaryText, { fontSize: fs(15) }]}>
              {loading ? 'Anmelden…' : 'Anmelden'}
            </Text>
          </Pressable>

          <View style={styles.linkRow}>
            <Text style={{ color: colors.g600, fontSize: fs(13.5) }}>Noch kein Konto? </Text>
            <Pressable onPress={() => navigate('register')}>
              <Text style={{ color: colors.navy, fontSize: fs(13.5), fontWeight: '700' }}>
                Jetzt registrieren
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const USER_ID_REGEX = /^[a-zA-Z]{4}it\d{2}$/;

export function Register() {
  const { register, serverMode, accessToken, setAccessToken } = useAuthContext();
  const { back } = useUI();
  const { colors, fs, radii } = useTheme();
  const [id, setId] = useState('');
  const [nickname, setNickname] = useState('');
  const [fullname, setFullname] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [tried, setTried] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverErr, setServerErr] = useState<string | null>(null);
  const [tokenErr, setTokenErr] = useState<string | null>(null);

  const errId =
    tried && !id.trim()
      ? 'Bitte Hochschulkürzel eingeben'
      : tried && !USER_ID_REGEX.test(id.trim())
        ? 'Ungültiges Kürzel (4 Buchstaben + "it" + 2 Ziffern, z. B. jaehit00)'
        : '';
  const errNick =
    tried && nickname.trim().length > 0 && nickname.trim().length < 2
      ? 'Mindestens 2 Zeichen'
      : '';
  const errPw = tried && pw.length < 6 ? 'Mindestens 6 Zeichen' : '';
  const errPw2 = tried && pw2 !== pw ? 'Passwörter stimmen nicht überein' : '';

  const handleRegister = async () => {
    setTried(true);
    setServerErr(null);
    setTokenErr(null);
    if (serverMode === 'live' && !accessToken.trim()) {
      setTokenErr('Bitte X-Access-Token für den HSE-Live-Server eingeben.');
      return;
    }
    if (
      !id.trim() ||
      !USER_ID_REGEX.test(id.trim()) ||
      pw.length < 6 ||
      pw !== pw2 ||
      loading
    ) {
      return;
    }
    setLoading(true);
    const nick = nickname.trim() || id.trim().slice(0, 4);
    const full = fullname.trim() || nickname.trim() || `${id.trim()} Student`;
    const errorMsg = await register(id, nick, full, pw);
    if (errorMsg) setServerErr(errorMsg);
    setLoading(false);
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader title="Registrieren" />
      <KeyboardAvoidingView
        style={styles.flex1}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={[styles.formBody, { gap: 11 }]} keyboardShouldPersistTaps="handled">
          <ModePillSelector disabled={loading} />

          {serverMode === 'live' && (
            <AccessTokenField
              value={accessToken}
              onChange={(v) => {
                setAccessToken(v);
                if (tokenErr) setTokenErr(null);
                if (serverErr) setServerErr(null);
              }}
              disabled={loading}
              error={tokenErr}
            />
          )}

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.g700, fontSize: fs(13) }]}>
              Hochschulkürzel (User-ID) *
            </Text>
            <TextInput
              value={id}
              onChangeText={(v) => {
                setId(v);
                if (serverErr) setServerErr(null);
              }}
              placeholder="z. B. jaehit00"
              placeholderTextColor={colors.g500}
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: errId || serverErr ? colors.red : colors.inputBorder,
                  color: colors.g900,
                  borderRadius: radii.md,
                  fontSize: fs(14),
                },
              ]}
            />
            {errId ? (
              <Text style={{ color: colors.red, fontSize: fs(12) }}>{errId}</Text>
            ) : serverErr ? (
              <Text style={{ color: colors.red, fontSize: fs(12) }}>{serverErr}</Text>
            ) : (
              <Text style={{ color: colors.g500, fontSize: fs(11.5) }}>
                Format: 4 Buchstaben + &quot;it&quot; + 2 Ziffern (z. B. jaehit00)
              </Text>
            )}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.g700, fontSize: fs(13) }]}>
              Nickname (Anzeigename)
            </Text>
            <TextInput
              value={nickname}
              onChangeText={setNickname}
              placeholder="z. B. Jan (2–30 Zeichen)"
              placeholderTextColor={colors.g500}
              editable={!loading}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: errNick ? colors.red : colors.inputBorder,
                  color: colors.g900,
                  borderRadius: radii.md,
                  fontSize: fs(14),
                },
              ]}
            />
            {errNick ? <Text style={{ color: colors.red, fontSize: fs(12) }}>{errNick}</Text> : null}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.g700, fontSize: fs(13) }]}>
              Vollständiger Name
            </Text>
            <TextInput
              value={fullname}
              onChangeText={setFullname}
              placeholder="z. B. Jan Ehrler (2–30 Zeichen)"
              placeholderTextColor={colors.g500}
              editable={!loading}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.inputBorder,
                  color: colors.g900,
                  borderRadius: radii.md,
                  fontSize: fs(14),
                },
              ]}
            />
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.g700, fontSize: fs(13) }]}>Passwort *</Text>
            <TextInput
              value={pw}
              onChangeText={setPw}
              placeholder="Mind. 6 Zeichen"
              placeholderTextColor={colors.g500}
              secureTextEntry
              autoCapitalize="none"
              editable={!loading}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: errPw ? colors.red : colors.inputBorder,
                  color: colors.g900,
                  borderRadius: radii.md,
                  fontSize: fs(14),
                },
              ]}
            />
            {errPw ? <Text style={{ color: colors.red, fontSize: fs(12) }}>{errPw}</Text> : null}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.g700, fontSize: fs(13) }]}>
              Passwort bestätigen *
            </Text>
            <TextInput
              value={pw2}
              onChangeText={setPw2}
              placeholder="Passwort wiederholen"
              placeholderTextColor={colors.g500}
              secureTextEntry
              autoCapitalize="none"
              editable={!loading}
              style={[
                styles.input,
                {
                  backgroundColor: colors.surface,
                  borderColor: errPw2 ? colors.red : colors.inputBorder,
                  color: colors.g900,
                  borderRadius: radii.md,
                  fontSize: fs(14),
                },
              ]}
            />
            {errPw2 ? <Text style={{ color: colors.red, fontSize: fs(12) }}>{errPw2}</Text> : null}
          </View>

          <Pressable
            disabled={loading}
            onPress={() => void handleRegister()}
            style={({ pressed }) => [
              styles.btnPrimary,
              {
                backgroundColor: colors.red,
                borderRadius: radii.lg,
                opacity: loading ? 0.65 : pressed ? 0.85 : 1,
                marginTop: 6,
              },
            ]}
          >
            <Text style={[styles.btnPrimaryText, { fontSize: fs(15) }]}>
              {loading ? 'Erstelle Konto…' : 'Konto erstellen'}
            </Text>
          </Pressable>

          <View style={styles.linkRow}>
            <Text style={{ color: colors.g600, fontSize: fs(13.5) }}>Bereits registriert? </Text>
            <Pressable onPress={back}>
              <Text style={{ color: colors.navy, fontSize: fs(13.5), fontWeight: '700' }}>
                Anmelden
              </Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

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
  splash: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  splashLogo: {
    width: 112,
    height: 112,
    marginBottom: 12,
  },
  splashName: {
    fontWeight: '800',
    letterSpacing: -0.8,
  },
  formBody: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 14,
  },
  brand: {
    alignItems: 'center',
    marginBottom: 4,
  },
  brandLogo: {
    width: 72,
    height: 72,
    marginBottom: 6,
  },
  brandName: {
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  pillGroup: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderWidth: 1.5,
  },
  pillBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    gap: 5,
  },
  label: {
    fontWeight: '600',
  },
  inputWithIconWrap: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  eyeBtn: {
    position: 'absolute',
    right: 6,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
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
});
