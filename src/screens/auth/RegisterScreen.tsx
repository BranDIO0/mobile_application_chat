import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SubHeader } from '../../components/Layout';
import { AccessTokenInput } from '../../components/common/AccessTokenInput';
import { ServerModeSelector } from '../../components/common/ServerModeSelector';
import { useAuthContext, useUI } from '../../context/AppContext';
import { parseProgramFromUserId } from '../../data/programs';
import {
  getRoleDisplayLabel,
  isDozentUserId,
  isValidUserId,
  resolveBaseRoleFromUserId,
} from '../../data/roles';
import { useTheme } from '../../theme/theme';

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
      : tried && !isValidUserId(id.trim())
        ? 'Ungültiges Kürzel (Studierende: z. B. jaehit00 · Dozierende: 6 Buchstaben, z. B. chkohl)'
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
      !isValidUserId(id.trim()) ||
      pw.length < 6 ||
      pw !== pw2 ||
      loading
    ) {
      return;
    }
    setLoading(true);
    const cleanId = id.trim();
    const nick = nickname.trim() || cleanId.slice(0, 6);
    const full =
      fullname.trim() ||
      nickname.trim() ||
      (isDozentUserId(cleanId) ? `Prof. ${cleanId}` : `${cleanId} Student`);
    const errorMsg = await register(cleanId, nick, full, pw);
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
        <ScrollView
          contentContainerStyle={[styles.formBody, { gap: 11 }]}
          keyboardShouldPersistTaps="handled"
        >
          <ServerModeSelector disabled={loading} />

          {serverMode === 'live' && (
            <AccessTokenInput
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
              placeholder="z. B. jaehit00 oder chkohl"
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
                {isValidUserId(id)
                  ? (() => {
                      const roleText = getRoleDisplayLabel(resolveBaseRoleFromUserId(id));
                      const prog = parseProgramFromUserId(id);
                      return prog
                        ? `Erkannt: ${roleText} · ${prog.chipLabel}`
                        : `Erkannte Rolle: ${roleText}`;
                    })()
                  : 'Studierende: 6 Buchst. + 2 Ziffern (z. B. jaehit00) · Dozierende: 6 Buchst. (z. B. chkohl)'}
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

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  formBody: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    gap: 14,
  },
  field: {
    gap: 5,
  },
  label: {
    fontWeight: '600',
  },
  input: {
    borderWidth: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 10,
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
