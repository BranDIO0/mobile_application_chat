import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { ChevronRight, HardDrive, Trash2, UserX } from 'lucide-react-native';
import { formatError } from '../../api/client';
import { SubHeader } from '../../components/Layout';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { AccessTokenInput } from '../../components/common/AccessTokenInput';
import { ServerModeSelector } from '../../components/common/ServerModeSelector';
import { useAuthContext, useServerState, useUI } from '../../context/AppContext';
import { useTheme } from '../../theme/theme';
import { formatFileSize } from '../../utils/roomParser';
import { LogoutButton } from './LogoutButton';
import { RoleSimulatorSection } from './RoleSimulatorSection';
import { SemesterSettingsSection } from './SemesterSettingsSection';

export function Settings() {
  const { settings: s, setSettings, navigate, reset, toast } = useUI();
  const {
    serverMode,
    setServerMode,
    accessToken,
    setAccessToken,
    displayName,
    userId,
    deleteAccount,
  } = useAuthContext();
  const { simulatedOffline, setSimulatedOffline, mediaCacheStats, clearOldMediaCache } =
    useServerState();
  const { colors, fs, radii } = useTheme();
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const setFlag = (k: 'highContrast' | 'showTabLabels' | 'reducedMotion' | 'contextualHelp') => (v: boolean) =>
    setSettings({ ...s, [k]: v });

  const shortName = displayName
    .split(' ')
    .map((w, i) => (i === 0 ? w : `${w[0]}.`))
    .join(' ');

  const cycleServerMode = () => {
    const order: ('live' | 'backup' | 'mock')[] = ['live', 'backup', 'mock'];
    const next = order[(order.indexOf(serverMode) + 1) % order.length]!;
    setServerMode(next);
    const labels = {
      live: 'Server: HSE-Live (www2.hs-esslingen.de)',
      backup: 'Server: Backup (api.chat.throin.de)',
      mock: 'Server: Mockup-Daten (Lokal)',
    };
    toast(labels[next]);
  };

  const serverModeLabel =
    serverMode === 'live'
      ? 'HSE-Server (Live)'
      : serverMode === 'backup'
        ? 'Backup (throin.de)'
        : 'Lokaler Mock-Server';

  const handleDeleteAccount = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await deleteAccount();
      reset('login', 'pop');
      toast(`Konto ${userId} gelöscht`);
    } catch (e) {
      toast(formatError(e));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={[styles.flex1, { backgroundColor: colors.bg }]}>
      <SubHeader title="Einstellungen" />
      <ScrollView style={styles.flex1}>
        {/* 1. Konto & Profil (Oben) */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          KONTO & PROFIL
        </Text>
        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
            Hochschulkürzel
          </Text>
          <Text style={{ fontSize: fs(13.5), color: colors.g600, fontWeight: '600' }}>
            {userId}
          </Text>
        </View>
        <Pressable
          onPress={() => navigate('profile')}
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
            Anzeigename
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: fs(13.5), color: colors.g600, fontWeight: '600' }}>
              {shortName}
            </Text>
            <ChevronRight size={16} color={colors.g400} />
          </View>
        </Pressable>

        {/* 2. Usability & Barrierefreiheit */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          USABILITY & BARRIEREFREIHEIT
        </Text>
        <View
          style={[
            styles.settingBlock,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={styles.rowBetween}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Schriftgröße
            </Text>
            <Text style={{ fontSize: fs(12), fontWeight: '600', color: colors.g600 }}>
              {s.fontSizeScale === '130'
                ? 'Sehr groß (130 %)'
                : s.fontSizeScale === '115'
                  ? 'Groß (115 %)'
                  : 'Standard (100 %)'}
            </Text>
          </View>
          <View
            style={[
              styles.segGrid3,
              { backgroundColor: colors.input, borderColor: colors.line, borderRadius: radii.md },
            ]}
          >
            {(
              [
                { id: '100' as const, label: 'Standard (100 %)' },
                { id: '115' as const, label: 'Groß (115 %)' },
                { id: '130' as const, label: 'Sehr groß (130 %)' },
              ] as const
            ).map((opt) => {
              const active = s.fontSizeScale === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setSettings({ ...s, fontSizeScale: opt.id })}
                  style={[
                    styles.segCell,
                    { backgroundColor: active ? colors.navy : 'transparent' },
                  ]}
                >
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: fs(11),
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
        </View>

        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Hoher Kontrast
            </Text>
            <Text style={{ fontSize: fs(11), color: colors.g500 }}>
              WCAG AAA (7:1) & stärkere Konturen
            </Text>
          </View>
          <Switch
            value={s.highContrast}
            onValueChange={setFlag('highContrast')}
            trackColor={{ false: colors.g300, true: colors.navy }}
            thumbColor="#ffffff"
          />
        </View>

        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Text-Labels in Navigation
            </Text>
            <Text style={{ fontSize: fs(11), color: colors.g500 }}>
              Beschriftungen in unterer TabBar
            </Text>
          </View>
          <Switch
            value={s.showTabLabels}
            onValueChange={setFlag('showTabLabels')}
            trackColor={{ false: colors.g300, true: colors.navy }}
            thumbColor="#ffffff"
          />
        </View>

        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Animationen reduzieren
            </Text>
            <Text style={{ fontSize: fs(11), color: colors.g500 }}>
              Reduziert Übergänge & Bildschirmeffekte
            </Text>
          </View>
          <Switch
            value={s.reducedMotion}
            onValueChange={setFlag('reducedMotion')}
            trackColor={{ false: colors.g300, true: colors.navy }}
            thumbColor="#ffffff"
          />
        </View>

        {/* Persist the help preference with the existing accessibility settings. */}
        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Kontextsensitive Hilfe
            </Text>
            <Text style={{ fontSize: fs(11), color: colors.g600 }}>
              Hilfe bei wiederholtem Tippen oder ständigem Hin- und Herwechseln anbieten.
              Nach dem Schließen bleibt der Hinweis bis zum nächsten App-Start oder Login ausgeblendet.
            </Text>
          </View>
          <Switch
            accessibilityLabel="Kontextsensitive Hilfe"
            value={s.contextualHelp}
            onValueChange={setFlag('contextualHelp')}
            trackColor={{ false: colors.g300, true: colors.navy }}
            thumbColor="#ffffff"
          />
        </View>

        {/* 3. Medien-Speicher & Cache */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          MEDIEN-SPEICHER & CACHE (LRU / TTL)
        </Text>
        <View
          style={[
            styles.settingBlock,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <HardDrive size={19} color={colors.navy} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: fs(13.5), fontWeight: '600', color: colors.g900 }}>
                Lokaler Medien-Cache ({mediaCacheStats.count} / {mediaCacheStats.maxItems} Dateien)
              </Text>
              <Text style={{ fontSize: fs(11.5), color: colors.g500 }}>
                Belegt: {formatFileSize(mediaCacheStats.totalBytes)} von max. 15 MB · Auto-Löschung
                nach 14 Tagen
              </Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Pressable
              disabled={mediaCacheStats.count === 0}
              onPress={() => void clearOldMediaCache(5)}
              style={[
                styles.smallOutlineBtn,
                {
                  flex: 1,
                  backgroundColor: colors.input,
                  borderColor: colors.line,
                  opacity: mediaCacheStats.count === 0 ? 0.5 : 1,
                },
              ]}
            >
              <Trash2 size={14} color={colors.navy} />
              <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: colors.navy }}>
                Ältere bereinigen (Top 5)
              </Text>
            </Pressable>
            <Pressable
              disabled={mediaCacheStats.count === 0}
              onPress={() => void clearOldMediaCache(0)}
              style={[
                styles.smallOutlineBtn,
                {
                  backgroundColor: colors.input,
                  borderColor: colors.line,
                  opacity: mediaCacheStats.count === 0 ? 0.5 : 1,
                },
              ]}
            >
              <Text style={{ fontSize: fs(11.5), fontWeight: '700', color: colors.navy }}>
                Alle leeren
              </Text>
            </Pressable>
          </View>
        </View>

        {/* 4. Ansicht & Rolle simulieren */}
        <RoleSimulatorSection />

        {/* 5. Semester-Zeitraum & Auto-Archivierung */}
        <SemesterSettingsSection />

        {/* 6. Datenquelle & Server-Verbindung */}
        <Text style={[styles.secHeading, { color: colors.g500, fontSize: fs(12) }]}>
          DATENQUELLE & SERVER-VERBINDUNG
        </Text>
        <View
          style={[
            styles.settingBlock,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <ServerModeSelector />
        </View>

        <Pressable
          onPress={cycleServerMode}
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
            Aktiver Endpunkt
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Text style={{ fontSize: fs(13), color: colors.g600, fontWeight: '600' }}>
              {serverModeLabel}
            </Text>
            <ChevronRight size={16} color={colors.g400} />
          </View>
        </Pressable>

        {serverMode === 'live' && (
          <View
            style={[
              styles.settingBlock,
              { backgroundColor: colors.surface, borderBottomColor: colors.line },
            ]}
          >
            <AccessTokenInput
              value={accessToken}
              onChange={setAccessToken}
              showStatusBadge
              compact
            />
          </View>
        )}

        <View
          style={[
            styles.settingRow,
            { backgroundColor: colors.surface, borderBottomColor: colors.line },
          ]}
        >
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={{ fontSize: fs(14), color: colors.g900, fontWeight: '500' }}>
              Offline-Modus simulieren
            </Text>
            <Text style={{ fontSize: fs(11), color: colors.g500 }}>
              Trennt Server-Verbindung zum Testen von Backoff & Warteschleife
            </Text>
          </View>
          <Switch
            value={simulatedOffline}
            onValueChange={setSimulatedOffline}
            trackColor={{ false: colors.g300, true: colors.navy }}
            thumbColor="#ffffff"
          />
        </View>

        <View style={{ padding: 18, gap: 10 }}>
          <LogoutButton variant="secondary" />
          <Pressable
            disabled={deleting}
            onPress={() => setConfirmDeleteOpen(true)}
            style={({ pressed }) => [
              styles.actionBtn,
              {
                backgroundColor: colors.red10,
                borderColor: 'rgba(227, 0, 57, 0.3)',
                borderRadius: radii.md,
                opacity: deleting ? 0.6 : pressed ? 0.8 : 1,
              },
            ]}
          >
            <Text style={{ color: colors.red, fontWeight: '700', fontSize: fs(14) }}>
              {deleting ? 'Lösche Konto…' : 'Konto löschen'}
            </Text>
          </Pressable>
          <ConfirmDialog
            visible={confirmDeleteOpen}
            icon={<UserX size={30} color={colors.red} />}
            title="Konto endgültig löschen?"
            description={`Dein Konto „${userId}“ wird dauerhaft vom Server gelöscht und du wirst abgemeldet. Lokale Daten auf diesem Gerät werden entfernt. Das lässt sich nicht rückgängig machen.`}
            confirmLabel="Konto löschen"
            busyLabel="Lösche Konto…"
            onConfirm={handleDeleteAccount}
            onClose={() => setConfirmDeleteOpen(false)}
          />
        </View>
        <Text
          style={{
            textAlign: 'center',
            fontSize: fs(11),
            color: colors.g500,
            paddingBottom: 24,
          }}
        >
          HEy! v1.0.0 · React Native (Expo)
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  secHeading: {
    fontWeight: '700',
    letterSpacing: 0.4,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 6,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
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
  actionBtn: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
  },
});
