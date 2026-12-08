import { Pressable, StyleSheet, Text, View } from 'react-native';
import { GraduationCap, ShieldCheck, User } from 'lucide-react-native';
import { useAuthContext, useUI } from '../../context/AppContext';
import type { UserRole } from '../../hooks/useAuth';
import { useTheme } from '../../theme/theme';

const ROLE_OPTIONS: {
  id: UserRole;
  label: string;
  Icon: typeof ShieldCheck;
  toastMsg: string;
}[] = [
  {
    id: 'admin',
    label: 'Admin',
    Icon: ShieldCheck,
    toastMsg: 'Rolle: Admin (Vollzugriff · Kann alle Räume & Module löschen)',
  },
  {
    id: 'dozent',
    label: 'Dozent',
    Icon: GraduationCap,
    toastMsg: 'Rolle: Dozent (Module erstellen, [Dozent]-Badge, eigene löschen)',
  },
  {
    id: 'student',
    label: 'Schüler',
    Icon: User,
    toastMsg: 'Rolle: Studierender (Räume erstellen & nur eigene Räume löschen)',
  },
];

export function RoleSimulatorSection() {
  const { userRole, setUserRole, isAdminUser, isSimulatingRole } = useAuthContext();
  const { toast } = useUI();
  const { colors, fs, radii } = useTheme();

  // Only real administrators (from ADMIN_USER_IDS) may see and use the role simulator.
  if (!isAdminUser) return null;

  return (
    <>
      <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
        ANSICHT & ROLLE SIMULIEREN (ADMIN-MODUS)
      </Text>
      <View
        style={[
          styles.settingBlock,
          { backgroundColor: colors.surface, borderBottomColor: colors.line },
        ]}
      >
        <View
          style={[
            styles.segGrid3,
            { backgroundColor: colors.input, borderColor: colors.line, borderRadius: radii.md },
          ]}
        >
          {ROLE_OPTIONS.map(({ id, label, Icon, toastMsg }) => {
            const active = userRole === id;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  setUserRole(id);
                  toast(toastMsg);
                }}
                style={[
                  styles.segCell,
                  { backgroundColor: active ? colors.navy : 'transparent' },
                ]}
              >
                <Icon size={14} color={active ? '#ffffff' : colors.g600} strokeWidth={2.3} />
                <Text
                  style={{
                    fontSize: fs(11.5),
                    fontWeight: '700',
                    color: active ? '#ffffff' : colors.g600,
                  }}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text style={{ fontSize: fs(11.5), color: colors.g600, lineHeight: fs(17) }}>
          {userRole === 'admin'
            ? 'Admin: Darf Module & Räume erstellen sowie alle Räume und Module (inkl. Unterräumen) löschen.'
            : userRole === 'dozent'
              ? 'Dozent:in: Darf Module & Räume erstellen, wird im Chat mit [Dozent] markiert und darf eigene Module & Räume löschen.'
              : 'Schüler / Studierende:r: Darf Räume (Untergruppen & freie Gruppen) erstellen und nur eigene Räume löschen (keine Modul-Erstellung).'}
        </Text>
        {isSimulatingRole && (
          <Text style={{ fontSize: fs(11), fontWeight: '700', color: colors.warn }}>
            Simulation aktiv — Deine echte Konto-Rolle bleibt Admin.
          </Text>
        )}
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
  segGrid3: {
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
});
