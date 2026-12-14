import { useState } from 'react';
import {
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
import { Check } from 'lucide-react-native';
import { LOGO_ASSET, StatusBar } from '../../components/Layout';
import { AccessTokenInput } from '../../components/common/AccessTokenInput';
import { ServerModeSelector } from '../../components/common/ServerModeSelector';
import { useAuthContext, useUI } from '../../context/AppContext';
import { parseProgramFromUserId } from '../../data/programs';
import { getRoleDisplayLabel, isValidUserId, resolveBaseRoleFromUserId } from '../../data/roles';
import { useTheme } from '../../theme/theme';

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

          <ServerModeSelector disabled={loading} />

          {serverMode === 'live' && (
            <AccessTokenInput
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
              placeholder="z. B. jaehit00 oder chkohl"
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
});
