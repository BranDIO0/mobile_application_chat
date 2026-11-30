import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Calendar, RotateCcw } from 'lucide-react-native';
import { SelectField } from '../../components/SelectField';
import { useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import {
  DEFAULT_SEMESTER_CONFIG,
  MONTH_NAMES_DE,
  computeSemesterCodeForDate,
  formatSemesterLabel,
} from '../../utils/semesterConfig';

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({
  value: i + 1,
  label: `${i + 1}.`,
}));
const MONTH_OPTIONS = MONTH_NAMES_DE.map((name, idx) => ({
  value: idx + 1,
  label: name,
}));

export function SemesterSettingsSection() {
  const { toast } = useUI();
  const { semesterConfig, updateSemesterConfig, activeSemesterCode, activeSemesterLabel } =
    useServerState();
  const { colors, fs, radii } = useTheme();

  const autoDetectedSem = computeSemesterCodeForDate(undefined, semesterConfig);

  const semesterPresets = [
    {
      id: 'auto',
      label: `Auto (${autoDetectedSem})`,
      active: semesterConfig.mode === 'auto',
      onSelect: () => {
        updateSemesterConfig({ ...semesterConfig, mode: 'auto' });
        toast(`Automatische Erkennung aktiv (${formatSemesterLabel(autoDetectedSem)})`);
      },
    },
    {
      id: 'WS26',
      label: 'WS 26/27',
      active: semesterConfig.mode === 'manual' && semesterConfig.manualSemester === 'WS26',
      onSelect: () => {
        updateSemesterConfig({ ...semesterConfig, mode: 'manual', manualSemester: 'WS26' });
        toast('Aktives Semester: WS 26/27 (SS25-Kurse archiviert)');
      },
    },
    {
      id: 'SS27',
      label: 'SS 27 (Neu)',
      active: semesterConfig.mode === 'manual' && semesterConfig.manualSemester === 'SS27',
      onSelect: () => {
        updateSemesterConfig({ ...semesterConfig, mode: 'manual', manualSemester: 'SS27' });
        toast('Neues Semester SS 27 gestartet · Alle WS26-Module + Unterräume archiviert!');
      },
    },
    {
      id: 'SS25',
      label: 'SS 25',
      active: semesterConfig.mode === 'manual' && semesterConfig.manualSemester === 'SS25',
      onSelect: () => {
        updateSemesterConfig({ ...semesterConfig, mode: 'manual', manualSemester: 'SS25' });
        toast('Aktives Semester: SS 25');
      },
    },
  ];

  return (
    <>
      <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
        SEMESTER-ZEITRAUM & AUTO-ARCHIVIERUNG
      </Text>
      <View
        style={[
          styles.settingBlock,
          { backgroundColor: colors.surface, borderBottomColor: colors.line, gap: 10 },
        ]}
      >
        <View style={styles.rowBetween}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
            <Calendar size={16} color={colors.navy} />
            <Text style={{ fontSize: fs(13), fontWeight: '700', color: colors.navy }}>
              Aktiv: {activeSemesterLabel} ({activeSemesterCode})
            </Text>
          </View>
          <Text style={{ fontSize: fs(11), fontWeight: '600', color: colors.g500 }}>
            {semesterConfig.mode === 'auto' ? 'Automatisch' : 'Simulation'}
          </Text>
        </View>

        <View
          style={[
            styles.segGrid,
            { backgroundColor: colors.input, borderColor: colors.line, borderRadius: radii.md },
          ]}
        >
          {semesterPresets.map((opt) => (
            <Pressable
              key={opt.id}
              onPress={opt.onSelect}
              style={[
                styles.segCell,
                { backgroundColor: opt.active ? colors.navy : 'transparent', paddingHorizontal: 3 },
              ]}
            >
              <Text
                numberOfLines={1}
                style={{
                  fontSize: fs(10.5),
                  fontWeight: '700',
                  color: opt.active ? '#ffffff' : colors.g600,
                }}
              >
                {opt.label}
              </Text>
            </Pressable>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: colors.g700 }}>
              Beginn SSXX
            </Text>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              <SelectField
                label="Starttag Sommersemester"
                value={semesterConfig.ssStartDay}
                options={DAY_OPTIONS}
                compact
                style={{ width: 64 }}
                onChange={(d) => {
                  updateSemesterConfig({ ...semesterConfig, ssStartDay: d });
                  toast(
                    `SSXX-Beginn auf ${d}. ${MONTH_NAMES_DE[semesterConfig.ssStartMonth - 1]} gesetzt`,
                  );
                }}
              />
              <SelectField
                label="Startmonat Sommersemester"
                value={semesterConfig.ssStartMonth}
                options={MONTH_OPTIONS}
                compact
                style={{ flex: 1 }}
                onChange={(m) => {
                  updateSemesterConfig({ ...semesterConfig, ssStartMonth: m });
                  toast(
                    `SSXX-Beginn auf ${semesterConfig.ssStartDay}. ${MONTH_NAMES_DE[m - 1]} gesetzt`,
                  );
                }}
              />
            </View>
          </View>

          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: colors.g700 }}>
              Beginn WSXX
            </Text>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              <SelectField
                label="Starttag Wintersemester"
                value={semesterConfig.wsStartDay}
                options={DAY_OPTIONS}
                compact
                style={{ width: 64 }}
                onChange={(d) => {
                  updateSemesterConfig({ ...semesterConfig, wsStartDay: d });
                  toast(
                    `WSXX-Beginn auf ${d}. ${MONTH_NAMES_DE[semesterConfig.wsStartMonth - 1]} gesetzt`,
                  );
                }}
              />
              <SelectField
                label="Startmonat Wintersemester"
                value={semesterConfig.wsStartMonth}
                options={MONTH_OPTIONS}
                compact
                style={{ flex: 1 }}
                onChange={(m) => {
                  updateSemesterConfig({ ...semesterConfig, wsStartMonth: m });
                  toast(
                    `WSXX-Beginn auf ${semesterConfig.wsStartDay}. ${MONTH_NAMES_DE[m - 1]} gesetzt`,
                  );
                }}
              />
            </View>
          </View>
        </View>

        <View style={styles.rowBetween}>
          <Text style={{ flex: 1, fontSize: fs(11), color: colors.g500, paddingRight: 8 }}>
            Zu Semesterbeginn werden alle Module + Unterräume älterer Semester automatisch ins
            Archiv verschoben.
          </Text>
          <Pressable
            onPress={() => {
              updateSemesterConfig(DEFAULT_SEMESTER_CONFIG);
              toast('Standard-Zeitraum wiederhergestellt (28. Feb. = SSXX · 31. Aug. = WSXX)');
            }}
            style={[
              styles.smallOutlineBtn,
              { backgroundColor: colors.input, borderColor: colors.line },
            ]}
          >
            <RotateCcw size={12} color={colors.navy} />
            <Text style={{ fontSize: fs(11), fontWeight: '700', color: colors.navy }}>
              Standard
            </Text>
          </Pressable>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  secHeading: {
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 6,
  },
  settingBlock: {
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  segGrid: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderWidth: 1.5,
  },
  segCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    paddingHorizontal: 6,
    borderRadius: 8,
  },
  smallOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
  },
});
