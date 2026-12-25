import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { PhrasesScreen } from './src/screens/PhrasesScreen';
import { PracticeScreen } from './src/screens/PracticeScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { colors } from './src/theme';
import { useLanguages } from './src/useLanguages';
import { usePhrases } from './src/usePhrases';

const TABS = ['Practice', 'Phrases', 'Settings'] as const;
type Tab = (typeof TABS)[number];

export default function App() {
  const [tab, setTab] = useState<Tab>('Practice');
  const languages = useLanguages();
  const phrases = usePhrases();
  const [request, setRequest] = useState<{ phraseId: string; languageId?: string } | null>(null);
  const failed = languages.status === 'failed' || phrases.status === 'failed';
  const ready = languages.status === 'ready' && phrases.status === 'ready';
  const saveFailed = languages.saveFailed || phrases.saveFailed;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.app}>
        <View style={styles.body}>
          {!ready && !failed && <ActivityIndicator style={styles.body} />}
          {failed && (
            <Pressable
              style={styles.notice}
              onPress={() => {
                languages.reload();
                phrases.reload();
              }}
              accessibilityRole="button"
            >
              <Text style={styles.noticeText}>Couldn't load your saved data. Tap to try again.</Text>
            </Pressable>
          )}
          {ready && (
            <>
              {/* Stays mounted so you return to the same side of the same card. */}
              <View style={[styles.body, tab !== 'Practice' && styles.hidden]}>
                <PracticeScreen
                  languages={languages.items}
                  phrases={phrases.items}
                  onAddPhrase={() => setTab('Phrases')}
                  onEdit={(next) => {
                    setRequest(next);
                    setTab('Phrases');
                  }}
                />
              </View>
              {/* Stays mounted so a half-typed phrase survives a visit to another tab. */}
              <View style={[styles.body, tab !== 'Phrases' && styles.hidden]}>
                <PhrasesScreen
                  languages={languages.items}
                  phrases={phrases.items}
                  onChange={phrases.setItems}
                  request={request}
                  onRequestDone={() => setRequest(null)}
                  onReturn={() => setTab('Practice')}
                />
              </View>
              {tab === 'Settings' && (
                <SettingsScreen languages={languages.items} onChange={languages.setItems} />
              )}
            </>
          )}
        </View>

        {saveFailed && <Text style={styles.noticeText}>Your last change wasn't saved.</Text>}

        <View style={styles.tabBar} accessibilityRole="tablist">
          {TABS.map((t) => (
            <Pressable
              key={t}
              style={styles.tab}
              onPress={() => setTab(t)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t }}
            >
              <Text style={[styles.tabText, tab === t && styles.tabSelected]}>{t}</Text>
            </Pressable>
          ))}
        </View>
      </SafeAreaView>
      <StatusBar style="dark" />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  app: { flex: 1, backgroundColor: colors.background },
  body: { flex: 1 },
  hidden: { display: 'none' },
  notice: { padding: 24 },
  noticeText: { textAlign: 'center', color: colors.danger, fontSize: 15, padding: 8 },
  tabBar: { flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  tabText: { fontSize: 15, color: colors.muted },
  tabSelected: { color: colors.accent, fontWeight: '700' },
});
