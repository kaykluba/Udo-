import React, { useEffect, useRef, useState } from 'react';
import { JOURNAL_NOTEBOOKS, MOOD_OPTIONS, UNLOCKABLE_FEATURES } from '../../data/seedCatalog';
import { useWellness } from '../../context/WellnessContext';
import { useMobileThumbBar } from '../../context/MobileThumbBarContext';
import {
  JournalEntry,
  JournalMomentType,
  JournalNotebookId,
  MoodId,
} from '../../types/wellness';
import {
  evaluateFeatureUnlocks,
  evaluateSanctuaryStage,
  filterJournalEntries,
  formatTimeMMSS,
} from '../../utils/wellnessLogic';
import {
  createBrowserSpeechRecognizer,
  deleteVoiceMemo,
  getVoiceMemoBlob,
  OfflineAsrSnapshot,
  saveVoiceMemo,
  SpeechRecognitionLike,
  voiceJournalEngine,
} from '../../utils/voiceJournalEngine';
import {
  CalmButton,
  EmptyState,
  InputField,
  PrimaryButton,
  SecondaryButton,
  SectionHeading,
  SurfaceCard,
  TextAreaField,
} from '../ui/Primitives';
import {
  ZenBookIcon,
  ZenDawnStarIcon,
  ZenDownloadIcon,
  ZenEditIcon,
  ZenLockIcon,
  ZenMicIcon,
  ZenPauseIcon,
  ZenPlayIcon,
  ZenPlusIcon,
  ZenRefreshIcon,
  ZenSearchIcon,
  ZenStopIcon,
  ZenTargetIcon,
  ZenTrashIcon,
} from '../ui/ZenIcons';

const MOMENT_OPTIONS: { id: JournalMomentType; label: string }[] = [
  { id: 'note', label: 'Daily Note' },
  { id: 'breakthrough', label: 'Breakthrough' },
  { id: 'gratitude', label: 'Grateful Moment' },
  { id: 'lesson', label: 'Lesson Learned' },
];

function getNotebookTitle(id?: JournalNotebookId): string {
  const found = JOURNAL_NOTEBOOKS.find((n) => n.id === (id || 'freeform'));
  return found ? found.title : 'Freeform Sanctuary';
}

function getMomentLabel(id?: JournalMomentType): string {
  const found = MOMENT_OPTIONS.find((m) => m.id === (id || 'note'));
  return found ? found.label : 'Daily Note';
}

const VoiceMemoPlayer: React.FC<{ memoId: string; durationSec?: number }> = ({
  memoId,
  durationSec,
}) => {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    getVoiceMemoBlob(memoId).then((blob) => {
      if (!active) return;
      if (!blob) {
        setMissing(true);
        return;
      }
      createdUrl = URL.createObjectURL(blob);
      setAudioUrl(createdUrl);
      setMissing(false);
    });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [memoId]);

  if (missing) {
    return (
      <div className="px-3 py-2 rounded-xl bg-[var(--pc-mist)]/60 border border-[var(--pc-border)] text-xs text-[var(--pc-muted)]">
        Private voice memo recorded on another browser profile.
      </div>
    );
  }

  if (!audioUrl) return null;

  return (
    <div className="p-2.5 rounded-xl bg-[var(--pc-mist)]/65 border border-[var(--pc-border)] space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-medium text-[var(--pc-charcoal)]">
        <span className="inline-flex items-center gap-1.5">
          <ZenMicIcon className="w-3.5 h-3.5 text-[var(--pc-accent)]" />
          Private Voice Note
        </span>
        {typeof durationSec === 'number' && durationSec > 0 && (
          <span className="font-mono-tabular text-[var(--pc-muted)]">
            {formatTimeMMSS(durationSec)}
          </span>
        )}
      </div>
      <audio controls src={audioUrl} className="w-full h-9" />
    </div>
  );
};

export const PersonalJournal: React.FC = () => {
  const {
    view,
    navigate,
    journalEntries,
    moodLog,
    personalGoals,
    completedSessions,
    savedMixes,
    habits,
    preferences,
    journalDraft,
    setJournalDraft,
    addJournalEntry,
    updateJournalEntry,
    deleteJournalEntry,
    exportLifeChronicleMarkdown,
    showToast,
  } = useWellness();

  const { notebook, promptUsed, homeNotebookFilter, linkedGoalId: draftGoalId, editingEntryId } =
    journalDraft;

  const setNotebook = (next: JournalNotebookId) =>
    setJournalDraft((prev) => ({ ...prev, notebook: next }));
  const setPromptUsed = (next: string) =>
    setJournalDraft((prev) => ({ ...prev, promptUsed: next }));
  const setHomeNotebookFilter = (next: JournalNotebookId | 'all') =>
    setJournalDraft((prev) => ({ ...prev, homeNotebookFilter: next }));

  const [title, setTitle] = useState(() =>
    journalDraft.editingEntryId ? '' : journalDraft.draftTitle || ''
  );
  const [body, setBody] = useState(() =>
    journalDraft.editingEntryId ? '' : journalDraft.draftBody || ''
  );
  const [mood, setMood] = useState<MoodId>('calm');
  const [momentType, setMomentType] = useState<JournalMomentType>('note');
  const [linkedGoalId, setLinkedGoalId] = useState<string>('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [sleepHoursRaw, setSleepHoursRaw] = useState('7.5');
  const [sleepQuality, setSleepQuality] = useState<number>(4);
  const [urgeIntensity, setUrgeIntensity] = useState<number>(3);

  // Voice Note + Offline Speech-to-Text state
  const [voiceMemoId, setVoiceMemoId] = useState<string | undefined>(undefined);
  const [voiceMemoDurationSec, setVoiceMemoDurationSec] = useState<number>(0);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [recordedPreviewUrl, setRecordedPreviewUrl] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [isDictating, setIsDictating] = useState(false);
  const [liveInterim, setLiveInterim] = useState('');
  const [asrState, setAsrState] = useState<OfflineAsrSnapshot>(() => voiceJournalEngine.getStatus());

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recSecRef = useRef<number>(0);
  const speechRecRef = useRef<SpeechRecognitionLike | null>(null);

  const [promptIndex, setPromptIndex] = useState(0);
  const [showPrompts, setShowPrompts] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [moodFilter, setMoodFilter] = useState<MoodId | 'all'>('all');
  const [goalFilter, setGoalFilter] = useState<string>('all');
  const [historyNotebookFilter, setHistoryNotebookFilter] = useState<JournalNotebookId | 'all'>(
    'all'
  );

  const stage = evaluateSanctuaryStage(
    completedSessions,
    journalEntries,
    savedMixes,
    habits,
    preferences.elementTheme || 'earth',
    personalGoals
  );
  const featureUnlocks = evaluateFeatureUnlocks(UNLOCKABLE_FEATURES, stage.mindfulPoints);
  const exportFeature = featureUnlocks.find((f) => f.id === 'life-export');

  useEffect(() => {
    const unsub = voiceJournalEngine.subscribe(setAsrState);
    return unsub;
  }, []);

  // Hydrate form when editing an entry or starting a goal-linked note
  useEffect(() => {
    if (view !== 'journal-new') return;
    if (editingEntryId) {
      const target = journalEntries.find((e) => e.id === editingEntryId);
      if (target) {
        setTitle(target.title);
        setBody(target.body);
        setMood(target.mood);
        setMomentType(target.momentType || 'note');
        setLinkedGoalId(target.linkedGoalId || '');
        setTagsRaw(target.tags.join(', '));
        setSleepHoursRaw(target.meta?.sleepHours ? String(target.meta.sleepHours) : '7.5');
        setSleepQuality(target.meta?.sleepQuality ?? 4);
        setUrgeIntensity(target.meta?.urgeIntensity ?? 3);
        setVoiceMemoId(target.voiceMemoId);
        setVoiceMemoDurationSec(target.voiceMemoDurationSec || 0);
        setRecordedBlob(null);
      }
    } else {
      setLinkedGoalId(draftGoalId || '');
    }
  }, [view, editingEntryId, draftGoalId]);

  // Keep unsaved new-entry title/body persisted across mobile OS background reloads
  useEffect(() => {
    if (view !== 'journal-new' || editingEntryId) return;
    setJournalDraft((prev) => {
      if (prev.draftTitle === title && prev.draftBody === body) return prev;
      return { ...prev, draftTitle: title, draftBody: body };
    });
  }, [view, editingEntryId, title, body, setJournalDraft]);

  // Clean up object URLs & active mic streams on unmount or view exit
  useEffect(() => {
    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (speechRecRef.current) {
        try {
          speechRecRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  useEffect(() => {
    if (!recordedBlob) {
      setRecordedPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(recordedBlob);
    setRecordedPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [recordedBlob]);

  const stopLiveDictation = () => {
    if (speechRecRef.current) {
      try {
        speechRecRef.current.stop();
      } catch {
        // ignore
      }
      speechRecRef.current = null;
    }
    setIsDictating(false);
    setLiveInterim('');
  };

  const stopRecordingMic = () => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const resetComposer = () => {
    stopRecordingMic();
    stopLiveDictation();
    setTitle('');
    setBody('');
    setTagsRaw('');
    setMomentType('note');
    setLinkedGoalId('');
    setVoiceMemoId(undefined);
    setVoiceMemoDurationSec(0);
    setRecordedBlob(null);
    setJournalDraft((prev) => ({
      ...prev,
      promptUsed: '',
      linkedGoalId: undefined,
      editingEntryId: null,
      draftTitle: '',
      draftBody: '',
    }));
  };

  const activeNotebookMeta =
    JOURNAL_NOTEBOOKS.find((n) => n.id === notebook) || JOURNAL_NOTEBOOKS[0];

  const openNewWithNotebook = (
    targetNb: JournalNotebookId,
    prefilledPrompt?: string,
    goalId?: string
  ) => {
    resetComposer();
    setNotebook(targetNb);
    setPromptUsed(prefilledPrompt || '');
    setLinkedGoalId(goalId || '');
    if (targetNb === 'sleep') setMood('tired');
    else if (targetNb === 'craving') setMood('craving');
    else setMood('calm');
    navigate('journal-new', { tab: 'explore' });
  };

  const openEditEntry = (entry: JournalEntry) => {
    stopRecordingMic();
    stopLiveDictation();
    setJournalDraft((prev) => ({
      ...prev,
      notebook: entry.notebook || 'freeform',
      promptUsed: entry.promptUsed || '',
      linkedGoalId: entry.linkedGoalId,
      editingEntryId: entry.id,
    }));
    navigate('journal-new', { tab: 'explore' });
  };

  const getGoalTitle = (id?: string) => {
    if (!id) return null;
    return personalGoals.find((g) => g.id === id)?.title || null;
  };

  const handleToggleRecording = async () => {
    if (isRecording) {
      stopRecordingMic();
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      showToast('Microphone recording is not available in this browser.', 'warning');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recSecRef.current = 0;
      setRecordingSec(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const memoId = `memo-${Date.now()}`;
        try {
          await saveVoiceMemo(memoId, blob);
          setVoiceMemoId(memoId);
          setVoiceMemoDurationSec(Math.max(1, recSecRef.current));
          setRecordedBlob(blob);
          showToast('Voice note saved privately on device.', 'success');
        } catch {
          showToast('Could not save voice audio locally.', 'warning');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      recordTimerRef.current = window.setInterval(() => {
        recSecRef.current += 1;
        setRecordingSec(recSecRef.current);
      }, 1000);
    } catch {
      showToast('Microphone permission was declined or unavailable.', 'warning');
    }
  };

  const handleToggleLiveDictation = () => {
    if (isDictating) {
      stopLiveDictation();
      return;
    }
    const rec = createBrowserSpeechRecognizer();
    if (!rec) {
      showToast(
        'Live browser dictation is unavailable here. Record audio and use Offline Whisper AI instead.',
        'calm'
      );
      return;
    }
    rec.onresult = (event) => {
      let finalSegment = '';
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        if (res.isFinal) {
          finalSegment += res[0].transcript;
        } else {
          interim += res[0].transcript;
        }
      }
      if (finalSegment.trim()) {
        setBody((prev) => (prev.trim() ? `${prev.trim()} ${finalSegment.trim()}` : finalSegment.trim()));
      }
      setLiveInterim(interim);
    };
    rec.onerror = () => {
      stopLiveDictation();
      showToast('Live dictation paused.', 'calm');
    };
    rec.onend = () => {
      setIsDictating(false);
      setLiveInterim('');
    };
    try {
      speechRecRef.current = rec;
      rec.start();
      setIsDictating(true);
    } catch {
      showToast('Could not start live speech dictation.', 'warning');
    }
  };

  const handleTranscribeOfflineWhisper = async () => {
    let targetBlob = recordedBlob;
    if (!targetBlob && voiceMemoId) {
      targetBlob = await getVoiceMemoBlob(voiceMemoId);
    }
    if (!targetBlob) {
      showToast('Record a voice note first to transcribe offline.', 'warning');
      return;
    }
    try {
      const transcript = await voiceJournalEngine.transcribeBlobOffline(targetBlob);
      if (!transcript) {
        showToast('No speech detected in the recording.', 'calm');
        return;
      }
      setBody((prev) => (prev.trim() ? `${prev.trim()}\n\n${transcript}` : transcript));
      showToast('Offline transcript added to your reflection.', 'success');
    } catch {
      showToast('Offline transcription could not process this clip.', 'warning');
    }
  };

  const isEditing = Boolean(editingEntryId);

  const submitJournalEntry = () => {
    if (!body.trim() && !voiceMemoId) {
      showToast('Write a reflection or record a voice note before saving.', 'warning');
      return;
    }
    const tags = tagsRaw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const meta =
      notebook === 'sleep'
        ? {
            sleepHours: Number(sleepHoursRaw) > 0 ? Number(sleepHoursRaw) : undefined,
            sleepQuality,
          }
        : notebook === 'craving'
          ? { urgeIntensity }
          : undefined;

    const resolvedBody = body.trim() || 'Private voice memo recorded in sanctuary.';

    const payload = {
      notebook,
      promptUsed: promptUsed.trim() || undefined,
      mood,
      momentType,
      linkedGoalId: linkedGoalId || undefined,
      voiceMemoId,
      voiceMemoDurationSec: voiceMemoId ? voiceMemoDurationSec : undefined,
      title: title.trim() || activeNotebookMeta.title,
      body: resolvedBody,
      tags,
      meta,
    };

    if (isEditing && editingEntryId) {
      updateJournalEntry(editingEntryId, payload);
    } else {
      addJournalEntry(payload);
    }

    const savedNb = notebook;
    resetComposer();
    setHomeNotebookFilter(savedNb);
    navigate('journal-home', { tab: 'explore' });
  };

  useMobileThumbBar(
    view === 'journal-new'
      ? {
          back: {
            label: 'Back',
            onClick: () => {
              resetComposer();
              navigate('journal-home', { tab: 'explore' });
            },
          },
          secondary: isEditing
            ? {
                label: 'Cancel Edit',
                onClick: () => {
                  resetComposer();
                  navigate('journal-history', { tab: 'explore' });
                },
              }
            : undefined,
          primary: {
            label: isEditing ? 'Save Changes' : 'Save Privately',
            icon: <ZenLockIcon className="w-4 h-4" />,
            onClick: submitJournalEntry,
          },
        }
      : view === 'journal-history'
        ? {
            back: { label: 'Back', onClick: () => navigate('journal-home', { tab: 'explore' }) },
            primary: {
              label: 'New Entry',
              icon: <ZenPlusIcon className="w-4 h-4" />,
              onClick: () => openNewWithNotebook('life-chapters'),
            },
          }
        : {
            secondary: {
              label: `History (${journalEntries.length})`,
              onClick: () => navigate('journal-history', { tab: 'explore' }),
            },
            primary: {
              label: 'New Entry',
              icon: <ZenPlusIcon className="w-4 h-4" />,
              onClick: () =>
                openNewWithNotebook(
                  homeNotebookFilter === 'all' ? 'life-chapters' : homeNotebookFilter
                ),
            },
          }
  );

  // Screen 45 — New / Edit Journal Entry
  if (view === 'journal-new') {
    const handleSave = (e: React.FormEvent) => {
      e.preventDefault();
      submitJournalEntry();
    };

    const speechSupported =
      typeof window !== 'undefined' &&
      ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

    return (
      <div className="max-w-3xl space-y-6">
        <SectionHeading
          title={isEditing ? 'Edit Journal Reflection' : 'New Life & Goal Entry'}
          subtitle="Link to a personal goal, speak privately with voice-to-text, or write freely — stored locally on your device."
          onBack={() => {
            resetComposer();
            navigate('journal-home', { tab: 'explore' });
          }}
        />

        <SurfaceCard>
          <form onSubmit={handleSave} className="space-y-6">
            {/* Notebook Selector */}
            <div>
              <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-2">
                Select notebook
              </div>
              <div className="flex flex-wrap gap-2">
                {JOURNAL_NOTEBOOKS.map((nb) => {
                  const selected = notebook === nb.id;
                  return (
                    <button
                      key={nb.id}
                      type="button"
                      onClick={() => {
                        setNotebook(nb.id);
                        setPromptUsed('');
                      }}
                      aria-pressed={selected}
                      className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                        selected
                          ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                          : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                      }`}
                    >
                      {nb.title}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[var(--pc-muted)] mt-2">{activeNotebookMeta.subtitle}</p>
            </div>

            {/* Life Moment + Link to Personal Goal */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-2xl bg-[var(--pc-mist)]/55 border border-[var(--pc-border)]">
              <div>
                <div className="text-xs font-semibold text-[var(--pc-charcoal)] mb-2">
                  Life moment type
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {MOMENT_OPTIONS.map((opt) => {
                    const active = momentType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMomentType(opt.id)}
                        aria-pressed={active}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                            : 'bg-[var(--pc-surface)] border-[var(--pc-border)] text-[var(--pc-charcoal)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="journal-goal-link"
                  className="block text-xs font-semibold text-[var(--pc-charcoal)] mb-2"
                >
                  Link to personal goal (optional)
                </label>
                <select
                  id="journal-goal-link"
                  value={linkedGoalId}
                  onChange={(e) => setLinkedGoalId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-xs text-[var(--pc-charcoal)]"
                >
                  <option value="">General life entry (unlinked)</option>
                  {personalGoals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.status === 'accomplished' ? 'Accomplished' : 'Active'})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Guided Prompt Templates (collapsible so Voice & Reflection sit above the fold) */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  aria-expanded={showPrompts || Boolean(promptUsed)}
                  onClick={() => setShowPrompts((s) => !s)}
                  className="inline-flex items-center min-h-[44px] px-2 -ml-2 text-xs font-medium text-[var(--pc-charcoal)] hover:text-[var(--pc-accent)] gap-1.5 cursor-pointer"
                >
                  <ZenDawnStarIcon className="w-4 h-4 text-[var(--pc-accent)]" />
                  <span>
                    {showPrompts || promptUsed
                      ? `Hide guided prompts for ${activeNotebookMeta.title}`
                      : `Need inspiration? Choose a guided prompt (${activeNotebookMeta.prompts.length})`}
                  </span>
                </button>
                {promptUsed && (
                  <button
                    type="button"
                    onClick={() => setPromptUsed('')}
                    className="inline-flex items-center min-h-[44px] px-2 text-xs text-[var(--pc-muted)] hover:underline cursor-pointer"
                  >
                    Clear prompt
                  </button>
                )}
              </div>
              {(showPrompts || Boolean(promptUsed)) && (
                <div className="grid grid-cols-1 gap-2">
                  {activeNotebookMeta.prompts.map((p) => {
                    const isActive = promptUsed === p;
                    return (
                      <div
                        key={p}
                        className={`p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                          isActive
                            ? 'bg-[var(--pc-active-card)] border-[var(--pc-action)]'
                            : 'border-[var(--pc-border)] bg-[var(--pc-surface)]'
                        }`}
                      >
                        <span className="text-xs text-[var(--pc-charcoal)] leading-relaxed">{p}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setPromptUsed(p);
                            if (!title.trim()) {
                              setTitle(activeNotebookMeta.title);
                            }
                          }}
                          className={`min-h-[44px] px-3.5 rounded-xl text-xs font-medium shrink-0 cursor-pointer transition-colors whitespace-nowrap ${
                            isActive
                              ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)]'
                              : 'border border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                          }`}
                        >
                          {isActive ? 'Prompt Active' : 'Use Prompt'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Notebook-Specific Micro-Fields */}
            {notebook === 'sleep' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#E7ECE6]/40 dark:bg-[#1A3C2D]/60 border border-[var(--pc-border)]">
                <InputField
                  label="Hours slept (estimate)"
                  type="number"
                  step="0.5"
                  min="0"
                  max="16"
                  value={sleepHoursRaw}
                  onChange={(e) => setSleepHoursRaw(e.target.value)}
                />
                <div>
                  <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-1.5">
                    Morning restfulness (1–5)
                  </div>
                  <div className="flex gap-2">
                    {[1, 2, 3, 4, 5].map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setSleepQuality(q)}
                        className={`min-h-[44px] flex-1 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                          sleepQuality === q
                            ? 'bg-[#1B3B2B] text-[#F6F4EE] border-[#1B3B2B] dark:bg-[#D4AF37] dark:text-[#0B1F17] dark:border-[#D4AF37]'
                            : 'border-[var(--pc-border)] text-[var(--pc-charcoal)]'
                        }`}
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {notebook === 'craving' && (
              <div className="p-4 rounded-xl bg-[#E7ECE6]/40 dark:bg-[#1A3C2D]/60 border border-[var(--pc-border)] space-y-2">
                <div className="text-sm font-medium text-[var(--pc-charcoal)]">
                  Urge intensity right now (1 gentle – 5 strong)
                </div>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setUrgeIntensity(lvl)}
                      className={`min-h-[44px] flex-1 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                        urgeIntensity === lvl
                          ? 'bg-[#1B3B2B] text-[#F6F4EE] border-[#1B3B2B] dark:bg-[#D4AF37] dark:text-[#0B1F17] dark:border-[#D4AF37]'
                          : 'border-[var(--pc-border)] text-[var(--pc-charcoal)]'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <InputField
              label="Entry title (optional)"
              placeholder="e.g., Quiet evening gratitude"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />

            <div>
              <div className="text-sm font-medium text-[var(--pc-charcoal)] mb-2">Current mood</div>
              <div className="flex flex-wrap gap-2">
                {MOOD_OPTIONS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMood(m.id)}
                    aria-pressed={mood === m.id}
                    className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                      mood === m.id
                        ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                        : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Hybrid Offline Voice Note & Speech-to-Text Box */}
            <div className="p-4 rounded-2xl bg-[var(--pc-mist)]/55 border border-[var(--pc-border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ZenMicIcon className="w-5 h-5 text-[var(--pc-accent)]" />
                  <div>
                    <div className="text-xs font-semibold text-[var(--pc-charcoal)]">
                      Private Voice Note &amp; Offline Speech-to-Text
                    </div>
                    <div className="text-[11px] text-[var(--pc-muted)]">
                      Record offline audio privately on your device, or convert speech to journal text.
                    </div>
                  </div>
                </div>
                <span className="font-mono-tabular text-[11px] text-[var(--pc-muted)]">
                  {isRecording
                    ? `REC ${formatTimeMMSS(recordingSec)}`
                    : voiceMemoId
                      ? `Saved ${formatTimeMMSS(voiceMemoDurationSec)}`
                      : 'On-device audio'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleToggleRecording}
                  className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    isRecording
                      ? 'bg-rose-600 text-white'
                      : 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] hover:bg-[var(--pc-action-hover)]'
                  }`}
                >
                  {isRecording ? <ZenStopIcon className="w-4 h-4" /> : <ZenMicIcon className="w-4 h-4" />}
                  {isRecording ? 'Stop Recording' : voiceMemoId ? 'Re-record Voice Note' : 'Record Voice Note'}
                </button>

                {speechSupported && (
                  <button
                    type="button"
                    onClick={handleToggleLiveDictation}
                    className={`inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                      isDictating
                        ? 'bg-[var(--pc-accent)] text-[#0B1F17] border-[var(--pc-accent)]'
                        : 'bg-[var(--pc-surface)] border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
                    }`}
                  >
                    <ZenMicIcon className="w-4 h-4" />
                    {isDictating ? 'Stop Live Dictation' : 'Live Dictation'}
                  </button>
                )}

                {asrState.status === 'idle' || asrState.status === 'error' ? (
                  <button
                    type="button"
                    onClick={() => voiceJournalEngine.preloadOfflineModel()}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-[var(--pc-border)] bg-[var(--pc-surface)] hover:bg-[var(--pc-hover)] text-xs font-semibold text-[var(--pc-charcoal)] cursor-pointer transition-colors"
                  >
                    <ZenDownloadIcon className="w-4 h-4 text-[var(--pc-accent)]" />
                    Prepare Offline Whisper AI (~40 MB)
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={asrState.status === 'loading' || asrState.status === 'transcribing' || (!recordedBlob && !voiceMemoId)}
                    onClick={handleTranscribeOfflineWhisper}
                    className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-[var(--pc-border)] bg-[var(--pc-surface)] hover:bg-[var(--pc-hover)] disabled:opacity-50 text-xs font-semibold text-[var(--pc-charcoal)] cursor-pointer transition-colors"
                  >
                    <ZenDawnStarIcon className="w-4 h-4 text-[var(--pc-accent)]" />
                    {asrState.status === 'loading'
                      ? `Loading Offline Model (${asrState.progress}%)`
                      : asrState.status === 'transcribing'
                        ? 'Transcribing Offline...'
                        : 'Transcribe Audio Offline'}
                  </button>
                )}
              </div>

              {liveInterim && (
                <div className="text-xs italic text-[var(--pc-accent)]">
                  Listening: “{liveInterim}”
                </div>
              )}

              {asrState.status !== 'idle' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-[var(--pc-muted)]">
                    <span>{asrState.detail}</span>
                    <span className="font-mono-tabular uppercase">{asrState.backend}</span>
                  </div>
                  {asrState.status === 'loading' && (
                    <div className="h-1.5 rounded-full bg-[var(--pc-surface)] overflow-hidden">
                      <div
                        className="h-full bg-[var(--pc-accent)] transition-all duration-300"
                        style={{ width: `${asrState.progress}%` }}
                      />
                    </div>
                  )}
                </div>
              )}

              {(recordedPreviewUrl || voiceMemoId) && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                  {recordedPreviewUrl ? (
                    <audio controls src={recordedPreviewUrl} className="w-full h-9" />
                  ) : voiceMemoId ? (
                    <div className="flex-1">
                      <VoiceMemoPlayer memoId={voiceMemoId} durationSec={voiceMemoDurationSec} />
                    </div>
                  ) : null}
                  {voiceMemoId && (
                    <button
                      type="button"
                      onClick={() => {
                        void deleteVoiceMemo(voiceMemoId);
                        setVoiceMemoId(undefined);
                        setVoiceMemoDurationSec(0);
                        setRecordedBlob(null);
                      }}
                      className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-500/10 cursor-pointer shrink-0"
                    >
                      Remove Audio
                    </button>
                  )}
                </div>
              )}
            </div>

            {promptUsed && (
              <div className="text-xs text-[var(--pc-muted)] italic">
                Prompt: “{promptUsed}”
              </div>
            )}

            <TextAreaField
              label="Your reflection"
              rows={6}
              placeholder="Write freely at your own pace, or tap Live Dictation / Record Voice Note above..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />

            <InputField
              label="Optional tags (comma-separated)"
              placeholder="e.g., breakthrough, goal-step, gratitude"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--pc-muted)]">
                <ZenLockIcon className="w-4 h-4 text-[#B38B32] dark:text-[#D4AF37]" />
                Stored privately on your device
              </span>
              <div className="flex items-center gap-2">
                {isEditing && (
                  <CalmButton
                    onClick={() => {
                      resetComposer();
                      navigate('journal-history', { tab: 'explore' });
                    }}
                  >
                    Cancel Edit
                  </CalmButton>
                )}
                <PrimaryButton type="submit">
                  {isEditing ? 'Save Changes' : 'Save Privately'}
                </PrimaryButton>
              </div>
            </div>
          </form>
        </SurfaceCard>
      </div>
    );
  }

  // Screen 46 — Journal History
  if (view === 'journal-history') {
    const filtered = filterJournalEntries(
      journalEntries,
      searchQuery,
      moodFilter,
      historyNotebookFilter,
      goalFilter
    );

    return (
      <div className="space-y-6">
        <SectionHeading
          title="Life & Journal History"
          subtitle="Search, edit, replay voice notes, and filter reflections across notebooks and goals."
          onBack={() => navigate('journal-home', { tab: 'explore' })}
          action={
            <div className="flex flex-wrap gap-2">
              {exportFeature?.unlocked ? (
                <SecondaryButton onClick={exportLifeChronicleMarkdown}>
                  <ZenDownloadIcon className="w-4 h-4" />
                  Export Life Chronicle (.md)
                </SecondaryButton>
              ) : (
                <CalmButton
                  onClick={() =>
                    showToast(
                      `Earn ${exportFeature?.remainingPoints || 0} more Sanctuary Points to unlock Life Chronicle export.`,
                      'calm'
                    )
                  }
                >
                  <ZenLockIcon className="w-4 h-4" />
                  Export ({exportFeature?.remainingPoints || 0} pts left)
                </CalmButton>
              )}
              <div className="hidden lg:inline-flex">
                <PrimaryButton onClick={() => openNewWithNotebook('life-chapters')}>
                  <ZenPlusIcon className="w-5 h-5" />
                  New Entry
                </PrimaryButton>
              </div>
            </div>
          }
        />

        {/* Notebook Filter Bar */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setHistoryNotebookFilter('all')}
            className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
              historyNotebookFilter === 'all'
                ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
            }`}
          >
            All Notebooks
          </button>
          {JOURNAL_NOTEBOOKS.map((nb) => (
            <button
              key={nb.id}
              type="button"
              onClick={() => setHistoryNotebookFilter(nb.id)}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                historyNotebookFilter === nb.id
                  ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                  : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
              }`}
            >
              {nb.title}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <ZenSearchIcon className="w-5 h-5 text-[var(--pc-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              aria-label="Search journal entries"
              placeholder="Search words, prompts, or tags..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-[44px] pl-11 pr-4 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm"
            />
          </div>
          <select
            aria-label="Filter by mood"
            value={moodFilter}
            onChange={(e) => setMoodFilter(e.target.value as MoodId | 'all')}
            className="min-h-[44px] px-3.5 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm"
          >
            <option value="all">All moods</option>
            {MOOD_OPTIONS.map((m) => (
              <option key={m.id} value={m.id}>
                {m.label}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by personal goal"
            value={goalFilter}
            onChange={(e) => setGoalFilter(e.target.value)}
            className="min-h-[44px] px-3.5 rounded-xl bg-[var(--pc-surface)] border border-[var(--pc-border)] text-sm"
          >
            <option value="all">All goals</option>
            {personalGoals.map((g) => (
              <option key={g.id} value={g.id}>
                Goal: {g.title}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            title="No matching reflections"
            description="Adjust your notebook filter, goal filter, or search — or write a fresh life note."
            actionLabel="Write Entry"
            onAction={() => openNewWithNotebook('life-chapters')}
          />
        ) : (
          <div className="space-y-3">
            {filtered.map((entry) => {
              const linkedTitle = getGoalTitle(entry.linkedGoalId);
              return (
                <SurfaceCard key={entry.id}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--pc-muted)]">
                        <span>{getNotebookTitle(entry.notebook)}</span>
                        <span>· {new Date(entry.createdAt).toLocaleDateString()}</span>
                        {entry.momentType && entry.momentType !== 'note' && (
                          <span className="font-semibold text-[var(--pc-accent)]">
                            · {getMomentLabel(entry.momentType)}
                          </span>
                        )}
                        <span>
                          · Mood:{' '}
                          {MOOD_OPTIONS.find((m) => m.id === entry.mood)?.label || entry.mood}
                        </span>
                        {linkedTitle && (
                          <span className="inline-flex items-center gap-1 font-medium text-[var(--pc-cyan-ink)]">
                            · <ZenTargetIcon className="w-3.5 h-3.5" /> {linkedTitle}
                          </span>
                        )}
                        {entry.meta?.sleepHours ? ` · ${entry.meta.sleepHours}h sleep` : ''}
                        {entry.meta?.sleepQuality ? ` · Rest ${entry.meta.sleepQuality}/5` : ''}
                        {entry.meta?.urgeIntensity ? ` · Urge ${entry.meta.urgeIntensity}/5` : ''}
                        {entry.tags.length > 0 ? ` · ${entry.tags.join(', ')}` : ''}
                      </div>
                      <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
                        {entry.title}
                      </h3>
                      {entry.promptUsed && (
                        <div className="text-xs text-[var(--pc-muted)] italic">
                          Prompt: “{entry.promptUsed}”
                        </div>
                      )}
                      <p className="text-sm text-[var(--pc-muted)] leading-relaxed whitespace-pre-line">
                        {entry.body}
                      </p>
                      {entry.voiceMemoId && (
                        <VoiceMemoPlayer
                          memoId={entry.voiceMemoId}
                          durationSec={entry.voiceMemoDurationSec}
                        />
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit entry ${entry.title}`}
                        onClick={() => openEditEntry(entry)}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] cursor-pointer"
                      >
                        <ZenEditIcon className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete entry ${entry.title}`}
                        onClick={() => {
                          if (entry.voiceMemoId) void deleteVoiceMemo(entry.voiceMemoId);
                          deleteJournalEntry(entry.id);
                        }}
                        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--pc-muted)] hover:text-rose-600 cursor-pointer"
                      >
                        <ZenTrashIcon className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </SurfaceCard>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // Screen 44 — Journal Home
  const inspirationNotebook =
    homeNotebookFilter === 'all'
      ? JOURNAL_NOTEBOOKS[JOURNAL_NOTEBOOKS.length - 1]
      : JOURNAL_NOTEBOOKS.find((n) => n.id === homeNotebookFilter) || JOURNAL_NOTEBOOKS[0];
  const inspirationPrompt =
    inspirationNotebook.prompts[promptIndex % inspirationNotebook.prompts.length];

  const recentFiltered = filterJournalEntries(journalEntries, '', 'all', homeNotebookFilter);

  return (
    <div className="space-y-6">
      <SectionHeading
        title="Life & Wellness Journal"
        subtitle="Document your life chapters, voice thoughts offline, and connect reflections directly to your personal goals."
        action={
          <div className="flex flex-wrap gap-2">
            {exportFeature?.unlocked && (
              <CalmButton onClick={exportLifeChronicleMarkdown}>
                <ZenDownloadIcon className="w-4 h-4" />
                Export (.md)
              </CalmButton>
            )}
            <div className="hidden lg:inline-flex">
              <SecondaryButton onClick={() => navigate('journal-history', { tab: 'explore' })}>
                Full History ({journalEntries.length})
              </SecondaryButton>
            </div>
            <div className="hidden lg:inline-flex">
              <PrimaryButton
                onClick={() =>
                  openNewWithNotebook(
                    homeNotebookFilter === 'all' ? 'life-chapters' : homeNotebookFilter
                  )
                }
              >
                <ZenPlusIcon className="w-5 h-5" />
                Create Entry
              </PrimaryButton>
            </div>
          </div>
        }
      />

      {/* Six Guided Notebooks Switcher */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setHomeNotebookFilter('all')}
          className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
            homeNotebookFilter === 'all'
              ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
              : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
          }`}
        >
          All Notebooks ({journalEntries.length})
        </button>
        {JOURNAL_NOTEBOOKS.map((nb) => {
          const count = journalEntries.filter((e) => (e.notebook || 'freeform') === nb.id).length;
          return (
            <button
              key={nb.id}
              type="button"
              onClick={() => setHomeNotebookFilter(nb.id)}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                homeNotebookFilter === nb.id
                  ? 'bg-[var(--pc-action)] text-[var(--pc-action-fg)] border-[var(--pc-action)]'
                  : 'border-[var(--pc-border)] text-[var(--pc-charcoal)] hover:bg-[var(--pc-hover)]'
              }`}
            >
              {nb.title} ({count})
            </button>
          );
        })}
      </div>

      {/* Prompt Inspiration Card */}
      <SurfaceCard elevated className="bg-[#E7ECE6]/55 dark:bg-[#1A3C2D]/75 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[#1B3B2B] dark:text-[#D4AF37] flex items-center gap-1.5">
            <ZenBookIcon className="w-4 h-4" />
            {inspirationNotebook.title} Prompt
          </span>
          <button
            type="button"
            onClick={() => setPromptIndex((prev) => prev + 1)}
            className="inline-flex items-center min-h-[44px] px-2 -mr-2 gap-1.5 text-xs font-medium text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] cursor-pointer"
          >
            <ZenRefreshIcon className="w-4 h-4" />
            Another prompt
          </button>
        </div>
        <p className="font-display text-xl text-[var(--pc-charcoal)] leading-snug">
          “{inspirationPrompt}”
        </p>
        <div className="flex flex-wrap gap-2">
          <PrimaryButton onClick={() => openNewWithNotebook(inspirationNotebook.id, inspirationPrompt)}>
            Write with This Prompt
          </PrimaryButton>
          <SecondaryButton onClick={() => openNewWithNotebook('life-chapters')}>
            <ZenMicIcon className="w-4 h-4" />
            Voice or Life Note
          </SecondaryButton>
          <CalmButton onClick={() => navigate('goals-home', { tab: 'progress' })}>
            <ZenTargetIcon className="w-4 h-4" />
            View Personal Goals
          </CalmButton>
        </div>
      </SurfaceCard>

      {/* Mood History strip */}
      <SurfaceCard>
        <div className="text-xs text-[var(--pc-muted)] mb-2">Recent Mood Check-Ins</div>
        <div className="flex flex-wrap gap-3">
          {moodLog.slice(-6).map((m, idx) => (
            <div
              key={`${m.date}-${idx}`}
              className="px-3.5 py-2 rounded-xl bg-[#E7ECE6]/75 dark:bg-[#1A3C2D] text-xs"
            >
              <span className="font-medium text-[var(--pc-charcoal)]">
                {MOOD_OPTIONS.find((opt) => opt.id === m.mood)?.label || m.mood}
              </span>{' '}
              <span className="text-[var(--pc-muted)]">· {m.date}</span>
            </div>
          ))}
        </div>
      </SurfaceCard>

      {recentFiltered.length === 0 ? (
        <EmptyState
          title="No entries in this notebook yet"
          description="Use a guided prompt above or record an offline voice reflection."
          actionLabel="Write Entry"
          onAction={() =>
            openNewWithNotebook(
              homeNotebookFilter === 'all' ? 'life-chapters' : homeNotebookFilter
            )
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {recentFiltered.slice(0, 6).map((entry) => {
            const linkedTitle = getGoalTitle(entry.linkedGoalId);
            return (
              <SurfaceCard key={entry.id} className="space-y-2.5 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-xs text-[var(--pc-muted)]">
                      {getNotebookTitle(entry.notebook)} ·{' '}
                      {new Date(entry.createdAt).toLocaleDateString()} ·{' '}
                      {MOOD_OPTIONS.find((m) => m.id === entry.mood)?.label || entry.mood}
                      {entry.momentType && entry.momentType !== 'note'
                        ? ` · ${getMomentLabel(entry.momentType)}`
                        : ''}
                    </div>
                    <button
                      type="button"
                      aria-label={`Edit entry ${entry.title}`}
                      onClick={() => openEditEntry(entry)}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--pc-muted)] hover:text-[var(--pc-charcoal)] cursor-pointer shrink-0"
                    >
                      <ZenEditIcon className="w-4 h-4" />
                    </button>
                  </div>
                  <h3 className="font-display text-lg font-medium text-[var(--pc-charcoal)]">
                    {entry.title}
                  </h3>
                  {linkedTitle && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--pc-cyan-ink)]">
                      <ZenTargetIcon className="w-3.5 h-3.5" />
                      <span>Goal: {linkedTitle}</span>
                    </div>
                  )}
                  {entry.promptUsed && (
                    <div className="text-[11px] text-[var(--pc-muted)] italic line-clamp-1">
                      Prompt: “{entry.promptUsed}”
                    </div>
                  )}
                  <p className="text-xs text-[var(--pc-muted)] leading-relaxed line-clamp-3">
                    {entry.body}
                  </p>
                </div>
                {entry.voiceMemoId && (
                  <VoiceMemoPlayer
                    memoId={entry.voiceMemoId}
                    durationSec={entry.voiceMemoDurationSec}
                  />
                )}
              </SurfaceCard>
            );
          })}
        </div>
      )}

      <CalmButton onClick={() => navigate('journal-history', { tab: 'explore' })}>
        Search &amp; Filter All Entries
      </CalmButton>
    </div>
  );
};
