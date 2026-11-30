import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { Check, ChevronDown } from 'lucide-react-native';
import { useTheme } from '../theme/theme';

export interface SelectOption<T extends string | number = string> {
  value: T;
  label: string;
}

interface SelectFieldProps<T extends string | number = string> {
  label?: string;
  value: T;
  options: SelectOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/**
 * React Native replacement for HTML `<select>` with a clean bottom-sheet picker modal.
 */
export function SelectField<T extends string | number = string>({
  label,
  value,
  options,
  onChange,
  disabled = false,
  compact = false,
  style,
  accessibilityLabel,
}: SelectFieldProps<T>) {
  const [open, setOpen] = useState(false);
  const { colors, fs, radii } = useTheme();
  const selected = options.find((o) => o.value === value);

  return (
    <>
      <Pressable
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel ?? label ?? 'Auswahl öffnen'}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.trigger,
          {
            backgroundColor: colors.input,
            borderColor: colors.inputBorder,
            borderRadius: compact ? radii.sm : radii.md,
            paddingHorizontal: compact ? 8 : 12,
            paddingVertical: compact ? 7 : 10,
            opacity: disabled ? 0.5 : pressed ? 0.82 : 1,
          },
          style,
        ]}
      >
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            fontSize: fs(compact ? 12 : 14),
            fontWeight: compact ? '600' : '500',
            color: colors.g900,
          }}
        >
          {selected?.label ?? String(value)}
        </Text>
        <ChevronDown size={compact ? 14 : 16} color={colors.g600} />
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable
            style={[styles.sheet, { backgroundColor: colors.surface }]}
            onPress={(e) => e.stopPropagation()}
          >
            <View style={[styles.handle, { backgroundColor: colors.g300 }]} />
            {label ? (
              <Text style={[styles.sheetTitle, { color: colors.g900, fontSize: fs(16) }]}>
                {label}
              </Text>
            ) : null}
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {options.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <Pressable
                    key={String(opt.value)}
                    onPress={() => {
                      onChange(opt.value);
                      setOpen(false);
                    }}
                    style={({ pressed }) => [
                      styles.optionRow,
                      {
                        backgroundColor: isSelected
                          ? colors.chatBg
                          : pressed
                            ? colors.bg
                            : 'transparent',
                        borderBottomColor: colors.line,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        flex: 1,
                        fontSize: fs(14),
                        fontWeight: isSelected ? '700' : '500',
                        color: isSelected ? colors.navy : colors.g900,
                      }}
                    >
                      {opt.label}
                    </Text>
                    {isSelected && <Check size={18} color={colors.navy} strokeWidth={2.5} />}
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              onPress={() => setOpen(false)}
              style={({ pressed }) => [
                styles.cancelBtn,
                {
                  backgroundColor: colors.input,
                  borderRadius: radii.md,
                  opacity: pressed ? 0.8 : 1,
                },
              ]}
            >
              <Text style={{ fontSize: fs(14), fontWeight: '600', color: colors.g900 }}>
                Abbrechen
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1.5,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(16, 24, 40, 0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 24,
    maxHeight: '72%',
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 99,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetTitle: {
    fontWeight: '700',
    marginBottom: 10,
  },
  list: {
    maxHeight: 340,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  cancelBtn: {
    marginTop: 12,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
