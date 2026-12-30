import { useState } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { DashboardView } from './components/dashboard/DashboardView';
import { QuickWarmupModal } from './components/dashboard/QuickWarmupModal';
import { VocabularyView } from './components/vocabulary/VocabularyView';
import { GrammarView } from './components/grammar/GrammarView';
import { ListeningView } from './components/listening/ListeningView';
import { WritingView } from './components/writing/WritingView';
import { ReadingView } from './components/reading/ReadingView';
import { SettingsView } from './components/settings/SettingsView';
import type { QueueFilter } from './lib/srs';

function HanbadaAppInner() {
  const { activeSection, setActiveSection, isLoaded } = useApp();
  const [warmupOpen, setWarmupOpen] = useState(false);
  const [vocabInitialQueue, setVocabInitialQueue] = useState<QueueFilter | undefined>(undefined);

  const handleOpenLeeches = () => {
    setVocabInitialQueue('leeches');
    setActiveSection('vocabulary');
  };

  if (!isLoaded) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[var(--surface-bg)] text-sm text-zinc-500">
        Загрузка учебной базы…
      </div>
    );
  }

  return (
    <AppShell onStartWarmup={() => setWarmupOpen(true)}>
      {activeSection === 'dashboard' && (
        <DashboardView
          onStartWarmup={() => setWarmupOpen(true)}
          onOpenLeeches={handleOpenLeeches}
        />
      )}
      {activeSection === 'vocabulary' && (
        <VocabularyView
          key={vocabInitialQueue ?? 'default'}
          initialQueueFilter={vocabInitialQueue}
        />
      )}
      {activeSection === 'grammar' && <GrammarView />}
      {activeSection === 'listening' && <ListeningView />}
      {activeSection === 'writing' && <WritingView />}
      {activeSection === 'reading' && <ReadingView />}
      {activeSection === 'settings' && <SettingsView />}

      <QuickWarmupModal open={warmupOpen} onClose={() => setWarmupOpen(false)} />
    </AppShell>
  );
}

export default function App() {
  return (
    <AppProvider>
      <HanbadaAppInner />
    </AppProvider>
  );
}
