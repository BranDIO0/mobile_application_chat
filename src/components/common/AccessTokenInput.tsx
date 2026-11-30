import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { useTheme } from '../../theme/theme';

interface AccessTokenInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string | null;
  showStatusBadge?: boolean;
  compact?: boolean;
}

/**
 * Shared X-Access-Token input with visibility toggle (used in Login, Register, Settings).
 */
export function AccessTokenInput({
  value,
  onChange,
  disabled = false,
  error = null,
  showStatusBadge = false,
  compact = false,
}: AccessTokenInputProps) {
  const [visible, setVisible] = useState(false);
  const { colors, fs, radii } = useTheme();

  return (
    <View style={styles.field}>
      <View style={styles.labelRow}>
        <Text
          style={{
            fontSize: fs(compact ? 13.5 : 13),
            fontWeight: compact ? '500' : '600',
            color: compact ? colors.g900 : colors.g700,
          }}
        >
          X-Access-Token (HSE-Live)
        </Text>
        {showStatusBadge && (
          <Text
            style={{
              fontSize: fs(11),
              fontWeight: '600',
              color: value.trim() ? colors.navy : colors.g500,
            }}
          >
            {value.trim() ? 'Gespeichert' : 'Fehlt'}
          </Text>
        )}
      </View>

      <View style={styles.inputWrap}>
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
              backgroundColor: compact ? colors.input : colors.surface,
              borderColor: error ? colors.red : compact ? colors.line : colors.inputBorder,
              color: colors.g900,
              borderRadius: radii.md,
              fontSize: fs(compact ? 13 : 14),
              paddingVertical: compact ? 8 : 10,
            },
          ]}
        />
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityLabel={visible ? 'Token verbergen' : 'Token anzeigen'}
          style={styles.eyeBtn}
        >
          {visible ? (
            <EyeOff size={17} color={colors.g500} />
          ) : (
            <Eye size={17} color={colors.g500} />
          )}
        </Pressable>
      </View>

      {error ? (
        <Text style={{ color: colors.red, fontSize: fs(12) }}>{error}</Text>
      ) : !compact ? (
        <Text style={{ color: colors.g500, fontSize: fs(11.5) }}>
          Wird nur lokal auf dem Gerät gespeichert (nicht im Code).
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: 5,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  inputWrap: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    borderWidth: 1.5,
    paddingLeft: 12,
    paddingRight: 40,
  },
  eyeBtn: {
    position: 'absolute',
    right: 4,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
