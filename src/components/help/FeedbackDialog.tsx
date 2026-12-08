import { useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Check, Copy, Mail } from 'lucide-react-native';
import { useTheme } from '../../theme/theme';
import { copyTextToClipboard } from '../../utils/clipboard';
import {
  buildFeedbackEmail, FEEDBACK_RATINGS, FEEDBACK_RECIPIENTS, FEEDBACK_TEXT_LIMIT,
  type FeedbackContext, type FeedbackRating,
} from '../../utils/feedbackEmail';
import { HelpDialog } from './HelpDialog';

/** Prepare an explicitly user-sent email. Opening the composer never means "sent". */
export function FeedbackDialog({ context, onClose }: { context: FeedbackContext; onClose: () => void }) {
  const { colors, fs, radii } = useTheme();
  const [rating, setRating] = useState<FeedbackRating | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState(false);
  const [copying, setCopying] = useState(false);
  const [copiedText, setCopiedText] = useState<string | null>(null);
  const copyContent = rating
    ? `An: ${FEEDBACK_RECIPIENTS.join(', ')}\n\n${buildFeedbackEmail(rating, text, context).body}`
    : '';
  // Editing the rating/text invalidates the success indicator for the previous draft.
  const copied = Boolean(copyContent && copiedText === copyContent);

  /** Keep the draft available on failure or return from a cancelled email composer. */
  const openEmail = async () => {
    if (!rating || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setStatus('');
    setError(false);
    try {
      await Linking.openURL(buildFeedbackEmail(rating, text, context).url);
      // Some browsers resolve even without a mail handler; always offer copying too.
      setStatus('Bitte prüfe und sende den Entwurf in deiner Mail-App. Falls sie sich nicht öffnet, kannst du dein Feedback kopieren.');
    } catch {
      setError(true);
      setStatus('Die Mail-App konnte nicht geöffnet werden. Du kannst dein Feedback kopieren und selbst per E-Mail senden.');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  /** Independent copy action, available without first opening the email composer. */
  const copyDraft = async () => {
    if (!rating || copying) return;
    setCopying(true);
    try {
      const ok = await copyTextToClipboard(copyContent);
      setCopiedText(ok ? copyContent : null);
      setStatus(ok ? 'Feedback kopiert. Du kannst es in deine E-Mail einfügen.' : 'Kopieren fehlgeschlagen. Bitte versuche es erneut.');
      setError(!ok);
    } finally {
      setCopying(false);
    }
  };

  return (
    <HelpDialog title="Feedback geben" onClose={onClose}>
      <Text style={{ color: colors.g700, fontSize: fs(14) }}>Wie war deine Erfahrung gerade?</Text>
      <View style={styles.ratings}>
        {FEEDBACK_RATINGS.map((item) => (
          <Pressable
            key={item.value}
            accessibilityRole="radio"
            accessibilityLabel={item.label}
            accessibilityState={{ checked: rating === item.value }}
            onPress={() => { setRating(item.value); setStatus(''); }}
            style={({ pressed }) => [styles.rating, {
              borderColor: rating === item.value ? colors.navy : colors.line,
              backgroundColor: rating === item.value ? colors.chatBg : colors.surface,
              opacity: pressed ? 0.75 : 1,
            }]}
          >
            <Text style={{ fontSize: 28 }}>{item.emoji}</Text>
            <Text style={{ color: colors.navy, fontSize: fs(11), textAlign: 'center' }}>{item.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ gap: 6 }}>
        <Text style={{ color: colors.g700, fontSize: fs(14), fontWeight: '600' }}>Was war gerade unklar?</Text>
        <TextInput
          accessibilityLabel="Was war gerade unklar?"
          placeholder="Beschreibe kurz, was dir aufgefallen ist (optional)."
          placeholderTextColor={colors.g600}
          multiline
          maxLength={FEEDBACK_TEXT_LIMIT}
          value={text}
          onChangeText={(value) => { setText(value); setStatus(''); }}
          style={[styles.input, { borderColor: colors.inputBorder, color: colors.g900, fontSize: fs(14), borderRadius: radii.md }]}
        />
        <Text style={{ color: colors.g600, fontSize: fs(11), textAlign: 'right' }}>{text.length}/{FEEDBACK_TEXT_LIMIT}</Text>
      </View>
      <Text style={{ color: colors.g600, fontSize: fs(12) }}>
        Bildschirm: {context.screenId}{context.tabId ? ` · ${context.tabId}` : ''}
      </Text>
      <Text selectable style={{ color: colors.g600, fontSize: fs(12) }}>
        An das Team: {FEEDBACK_RECIPIENTS.join(', ')}
      </Text>
      <Text style={{ color: colors.g700, fontSize: fs(12) }}>
        Öffnet deine Mail-App. Du prüfst die Nachricht und sendest sie dort selbst.
      </Text>
      {status ? <Text accessibilityLiveRegion="polite" style={{ color: error ? colors.red : colors.g700, fontSize: fs(13) }}>{status}</Text> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !rating || busy }}
        disabled={!rating || busy}
        onPress={() => void openEmail()}
        style={({ pressed }) => [styles.button, { backgroundColor: colors.navy, borderRadius: radii.md, opacity: !rating || busy ? 0.5 : pressed ? 0.8 : 1 }]}
      >
        <Mail size={18} color={colors.white} />
        <Text style={{ color: colors.white, fontSize: fs(14), fontWeight: '700' }}>{busy ? 'Öffnet…' : 'E-Mail-Entwurf öffnen'}</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !rating || copying }}
        disabled={!rating || copying}
        onPress={() => void copyDraft()}
        style={[styles.button, { borderRadius: radii.md, backgroundColor: copied ? '#dcfce7' : colors.input, opacity: !rating || copying ? 0.5 : 1 }]}
      >
        {copied ? <Check size={19} color="#166534" /> : <Copy size={18} color={colors.navy} />}
        <Text accessibilityLiveRegion="polite" style={{ color: copied ? '#166534' : colors.navy, fontSize: fs(14), fontWeight: '700' }}>
          {copying ? 'Wird kopiert…' : copied ? 'Feedback kopiert' : 'Feedback kopieren'}
        </Text>
      </Pressable>
    </HelpDialog>
  );
}
const styles = StyleSheet.create({
  ratings: { flexDirection: 'row', gap: 8 },
  rating: { flex: 1, minWidth: 0, borderWidth: 2, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 3, alignItems: 'center', gap: 4 },
  input: { minHeight: 100, borderWidth: 1, padding: 12, textAlignVertical: 'top' },
  button: { minHeight: 44, padding: 10, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
