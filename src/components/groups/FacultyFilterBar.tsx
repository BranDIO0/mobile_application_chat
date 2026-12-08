import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FACULTIES, getFacultyById, type FacultyId } from '../../data/faculties';
import type { ProgramInfo } from '../../data/programs';
import { useTheme } from '../../theme/theme';
import { FacultyIcon } from '../common/FacultyIcon';

export type FacultyFilterValue = 'my-program' | 'all' | FacultyId;

interface FacultyFilterBarProps {
  selected: FacultyFilterValue;
  counts: Record<FacultyFilterValue, number>;
  detectedProgram?: ProgramInfo | null;
  onSelect: (value: FacultyFilterValue) => void;
}

/**
 * Horizontal scrollable filter chip bar for the module catalog.
 * When a student study program is detected, shows "Mein Studiengang (...)" first
 * alongside "Alle Studiengänge anzeigen" and all 7 HS Esslingen faculty chips.
 */
export function FacultyFilterBar({
  selected,
  counts,
  detectedProgram,
  onSelect,
}: FacultyFilterBarProps) {
  const { colors, fs, highContrast } = useTheme();

  const renderChip = (
    id: FacultyFilterValue,
    iconId: FacultyId | 'all',
    label: string,
    a11yLabel: string,
    accent: string,
  ) => {
    const active = selected === id;
    const count = counts[id] ?? 0;
    const activeBg = id === 'all' || highContrast ? colors.navy : accent;
    const iconColor = active ? '#ffffff' : highContrast ? colors.navy : accent;

    return (
      <Pressable
        key={id}
        onPress={() => onSelect(id)}
        accessibilityRole="button"
        accessibilityLabel={`${a11yLabel} (${count})`}
        accessibilityState={{ selected: active }}
        style={({ pressed }) => [
          styles.chip,
          {
            backgroundColor: active ? activeBg : colors.surface,
            borderColor: active ? activeBg : colors.line,
            opacity: pressed ? 0.82 : 1,
          },
        ]}
      >
        <FacultyIcon facultyId={iconId} size={14} color={iconColor} strokeWidth={2.3} />
        <Text
          numberOfLines={1}
          style={{
            fontSize: fs(12),
            fontWeight: active ? '700' : '600',
            color: active ? '#ffffff' : colors.g700,
          }}
        >
          {label}
        </Text>
        <View
          style={[
            styles.countBadge,
            {
              backgroundColor: active ? 'rgba(255, 255, 255, 0.22)' : colors.bg,
            },
          ]}
        >
          <Text
            style={{
              fontSize: fs(10.5),
              fontWeight: '700',
              color: active ? '#ffffff' : colors.g600,
            }}
          >
            {count}
          </Text>
        </View>
      </Pressable>
    );
  };

  const programFaculty = detectedProgram ? getFacultyById(detectedProgram.facultyId) : null;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
    >
      {detectedProgram && programFaculty
        ? renderChip(
            'my-program',
            detectedProgram.facultyId,
            `Mein Studiengang (${detectedProgram.chipLabel})`,
            `Mein Studiengang ${detectedProgram.chipLabel}`,
            programFaculty.accent,
          )
        : null}
      {renderChip(
        'all',
        'all',
        detectedProgram ? 'Alle Studiengänge anzeigen' : 'Alle',
        'Alle Studiengänge anzeigen',
        colors.navy,
      )}
      {FACULTIES.map((fac) => renderChip(fac.id, fac.id, fac.shortName, fac.name, fac.accent))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 9999,
    borderWidth: 1.2,
  },
  countBadge: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 9999,
  },
});
