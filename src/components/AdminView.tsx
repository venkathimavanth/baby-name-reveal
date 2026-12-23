import { useRef, useState, type ChangeEvent } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Cloud,
  Copy,
  Download,
  FileUp,
  HelpCircle,
  ImagePlus,
  Images,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Settings,
  Sparkles,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import type { GalleryPhoto, PlayerScore, QuizConfig, QuizQuestion, SyncStatus } from '../types';
import {
  clearAllScores,
  clearLocalConfig,
  deleteScore,
  exportScoresAsCsv,
  fetchPublishedConfig,
  getSupabaseCreds,
  hasEnvSupabaseCreds,
  saveLocalSupabaseCreds,
} from '../services/storage';
import { compressImageFile, downloadJson, formatShortDate, generateId } from '../utils/image';

interface AdminViewProps {
  config: QuizConfig;
  scores: PlayerScore[];
  syncStatus: SyncStatus;
  onSaveConfig: (next: QuizConfig) => Promise<SyncStatus>;
  onScoresChange: (nextScores: PlayerScore[], nextStatus: SyncStatus) => void;
  onSyncRefresh: () => Promise<void>;
  onBack: () => void;
}

type AdminTab = 'basics' | 'questions' | 'media' | 'data';

const inputClass =
  'w-full rounded-xl border border-border-warm bg-ivory px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 outline-none transition focus:border-sage focus:bg-cream focus:ring-3 focus:ring-sage/10';
const labelClass = 'block text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted mb-1.5';

export function AdminView({
  config,
  scores,
  syncStatus,
  onSaveConfig,
  onScoresChange,
  onSyncRefresh,
  onBack,
}: AdminViewProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [tab, setTab] = useState<AdminTab>('basics');
  const [draft, setDraft] = useState<QuizConfig>(() => structuredClone(config));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const existingCreds = getSupabaseCreds();
  const envLocked = hasEnvSupabaseCreds();
  const [supaUrl, setSupaUrl] = useState(existingCreds?.url ?? '');
  const [supaKey, setSupaKey] = useState(existingCreds?.anonKey ?? '');

  const importInputRef = useRef<HTMLInputElement>(null);

  const flashNotice = (kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice(null), 4200);
  };

  const updateDraft = (updater: (prev: QuizConfig) => QuizConfig) => {
    setDraft((prev) => updater(prev));
    setDirty(true);
  };

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    const expected = (config.adminPin || '9876').trim();
    if (pinInput.trim() === expected) {
      setUnlocked(true);
      setPinError('');
      setDraft(structuredClone(config));
      setDirty(false);
    } else {
      setPinError('Incorrect PIN. Please try again.');
    }
  };

  const handleSave = async () => {
    if (draft.questions.length === 0) {
      flashNotice('err', 'Please keep at least one question in the quiz.');
      return;
    }
    setSaving(true);
    const status = await onSaveConfig(draft);
    setSaving(false);
    setDirty(false);
    if (status.mode === 'supabase' && !status.connected) {
      flashNotice('err', `Saved locally, but Supabase sync failed: ${status.error ?? 'check keys'}`);
    } else if (status.mode === 'supabase') {
      flashNotice('ok', 'Changes saved & synced live to Supabase!');
    } else {
      flashNotice('ok', 'Changes saved locally! Export quiz-data.json to publish to all devices.');
    }
  };

  const handleImageUpload = async (
    file: File | undefined,
    apply: (dataUrl: string) => void,
    maxDim = 900
  ) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFile(file, maxDim, 0.82);
      apply(dataUrl);
      flashNotice('ok', `Loaded "${file.name}". Remember to click Save Changes!`);
    } catch {
      flashNotice('err', 'Could not read that image file. Try a JPG, PNG, WebP, or SVG.');
    }
  };

  // --- Question helpers ---
  const addQuestion = (type: QuizQuestion['type']) => {
    const newQ: QuizQuestion = {
      id: generateId('q'),
      type,
      prompt: type === 'yes-no' ? 'New Yes/No question about baby?' : 'New question about baby?',
      options: type === 'yes-no' ? ['Yes', 'No'] : ['Option 1', 'Option 2', 'Option 3', 'Option 4'],
      correctIndex: 0,
      isNameReveal: false,
    };
    updateDraft((prev) => ({ ...prev, questions: [...prev.questions, newQ] }));
  };

  const updateQuestion = (idx: number, patch: Partial<QuizQuestion>) => {
    updateDraft((prev) => {
      const next = [...prev.questions];
      let updated = { ...next[idx], ...patch };
      if (patch.type === 'yes-no') {
        updated = {
          ...updated,
          options: ['Yes', 'No'],
          correctIndex: updated.correctIndex > 1 ? 0 : updated.correctIndex,
        };
      } else if (patch.type === 'multiple-choice' && updated.options.length < 2) {
        updated = { ...updated, options: ['Option 1', 'Option 2', 'Option 3', 'Option 4'] };
      }
      next[idx] = updated;
      return { ...prev, questions: next };
    });
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    updateDraft((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.questions.length) return prev;
      const next = [...prev.questions];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, questions: next };
    });
  };

  const deleteQuestion = (idx: number) => {
    updateDraft((prev) => ({
      ...prev,
      questions: prev.questions.filter((_, i) => i !== idx),
    }));
  };

  // --- Media list helpers ---
  const addMediaItem = (listKey: 'celebrationSlides' | 'galleryPhotos') => {
    const newItem: GalleryPhoto = {
      id: generateId(listKey === 'celebrationSlides' ? 'slide' : 'gal'),
      src: './images/slide-1.svg',
      caption: 'Sweet Memory',
      subcaption: '',
    };
    updateDraft((prev) => ({ ...prev, [listKey]: [...prev[listKey], newItem] }));
  };

  const updateMediaItem = (
    listKey: 'celebrationSlides' | 'galleryPhotos',
    idx: number,
    patch: Partial<GalleryPhoto>
  ) => {
    updateDraft((prev) => {
      const next = [...prev[listKey]];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, [listKey]: next };
    });
  };

  const moveMediaItem = (
    listKey: 'celebrationSlides' | 'galleryPhotos',
    idx: number,
    dir: -1 | 1
  ) => {
    updateDraft((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev[listKey].length) return prev;
      const next = [...prev[listKey]];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, [listKey]: next };
    });
  };

  const removeMediaItem = (listKey: 'celebrationSlides' | 'galleryPhotos', idx: number) => {
    updateDraft((prev) => ({
      ...prev,
      [listKey]: prev[listKey].filter((_, i) => i !== idx),
    }));
  };

  const copySlidesToGallery = () => {
    updateDraft((prev) => ({
      ...prev,
      galleryPhotos: prev.celebrationSlides.map((s) => ({ ...s, id: generateId('gal') })),
    }));
    flashNotice('ok', 'Copied slideshow photos into the Keepsake Gallery!');
  };

  // --- Export / Import ---
  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<QuizConfig>;
      if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
        throw new Error('Missing questions array');
      }
      setDraft({ ...draft, ...parsed } as QuizConfig);
      setDirty(true);
      flashNotice('ok', 'Imported config file. Review and click Save Changes.');
    } catch {
      flashNotice('err', 'Invalid quiz-data.json file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleResetToPublished = async () => {
    if (!window.confirm('Discard your local overrides and reload public/quiz-data.json?')) return;
    clearLocalConfig();
    const published = await fetchPublishedConfig();
    setDraft(structuredClone(published));
    setDirty(false);
    await onSaveConfig(published);
    flashNotice('ok', 'Reset to published quiz-data.json defaults.');
  };

  const handleDownloadCsv = () => {
    const csv = exportScoresAsCsv(scores);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'baby-quiz-scores.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSaveSupabase = async () => {
    saveLocalSupabaseCreds(supaUrl, supaKey);
    await onSyncRefresh();
    flashNotice(
      'ok',
      supaUrl.trim() && supaKey.trim()
        ? 'Supabase settings saved! Refreshing connection…'
        : 'Cleared local Supabase settings — using localStorage mode.'
    );
  };

  // Locked screen
  if (!unlocked) {
    return (
      <section className="mx-auto max-w-md px-4 py-12 animate-fade-up">
        <div className="heirloom-card heirloom-frame rounded-3xl px-7 py-10 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-champagne/60 bg-ivory text-champagne-dark">
            <Lock className="h-5 w-5" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-champagne-dark">
            Parents Only
          </p>
          <h1 className="mt-2 font-display text-4xl font-medium text-ink">Admin Studio</h1>
          <p className="mt-2 text-xs sm:text-sm text-ink-muted">
            Enter your Admin PIN to customize questions, baby reaction photos, slideshow, and scores.
          </p>

          <form onSubmit={handleUnlock} className="mt-6 space-y-3">
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value);
                if (pinError) setPinError('');
              }}
              placeholder=""
              aria-label="Admin PIN"
              className={`${inputClass} text-center tracking-[0.3em] text-base`}
            />
            {pinError && <p className="text-xs font-medium text-blush">{pinError}</p>}
            <button
              type="submit"
              className="w-full rounded-full bg-sage px-6 py-3 text-sm font-semibold text-cream shadow-sm transition hover:bg-sage-dark cursor-pointer"
            >
              Unlock Studio
            </button>
          </form>

          <p className="mt-5 text-[11px] leading-relaxed text-ink-muted">
            Lightweight screen lock to prevent curious guests from accidentally editing the quiz.
          </p>

          <button
            type="button"
            onClick={onBack}
            className="mt-5 inline-flex items-center gap-1.5 text-xs text-ink-muted hover:text-ink cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Quiz
          </button>
        </div>
      </section>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: typeof Settings }> = [
    { id: 'basics', label: 'Baby & Photos', icon: Settings },
    { id: 'questions', label: `Questions (${draft.questions.length})`, icon: HelpCircle },
    { id: 'media', label: 'Slides & Gallery', icon: Images },
    { id: 'data', label: 'Scores & Hosting', icon: Users },
  ];

  const renderMediaSection = (
    title: string,
    description: string,
    listKey: 'celebrationSlides' | 'galleryPhotos',
    extraAction?: React.ReactNode
  ) => (
    <div className="heirloom-card rounded-2xl p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
        <div>
          <h3 className="font-display text-2xl font-medium text-ink">{title}</h3>
          <p className="text-xs text-ink-muted mt-0.5">{description}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {extraAction}
          <button
            type="button"
            onClick={() => addMediaItem(listKey)}
            className="inline-flex items-center gap-1.5 rounded-full bg-sage px-4 py-1.5 text-xs font-semibold text-cream hover:bg-sage-dark cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Photo
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {draft[listKey].map((item, idx) => (
          <div
            key={item.id}
            className="flex flex-col sm:flex-row gap-4 rounded-2xl border border-border-warm bg-ivory/60 p-4"
          >
            <div className="w-full sm:w-40 shrink-0">
              <div className="overflow-hidden rounded-xl border border-border-warm bg-parchment aspect-[10/7]">
                <img
                  src={item.src}
                  alt={item.caption || 'Preview'}
                  className="h-full w-full object-cover"
                />
              </div>
              <label className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-border-warm bg-cream px-2.5 py-1.5 text-xs font-medium text-ink hover:border-champagne cursor-pointer">
                <ImagePlus className="h-3.5 w-3.5 text-sage" />
                Upload File
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleImageUpload(
                      e.target.files?.[0],
                      (url) => updateMediaItem(listKey, idx, { src: url }),
                      1200
                    );
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div className="flex-1 space-y-2.5">
              <div>
                <label className={labelClass}>Caption</label>
                <input
                  type="text"
                  value={item.caption}
                  onChange={(e) => updateMediaItem(listKey, idx, { caption: e.target.value })}
                  className={inputClass}
                  placeholder="Short title for this photo"
                />
              </div>
              <div>
                <label className={labelClass}>Subcaption (optional)</label>
                <input
                  type="text"
                  value={item.subcaption ?? ''}
                  onChange={(e) => updateMediaItem(listKey, idx, { subcaption: e.target.value })}
                  className={inputClass}
                  placeholder="Date or sweet note"
                />
              </div>
              <div>
                <label className={labelClass}>Image URL or Path</label>
                <input
                  type="text"
                  value={item.src.startsWith('data:') ? '(Uploaded image stored inline)' : item.src}
                  onChange={(e) => {
                    if (!e.target.value.startsWith('(Uploaded')) {
                      updateMediaItem(listKey, idx, { src: e.target.value });
                    }
                  }}
                  className={`${inputClass} text-xs`}
                  placeholder="./images/my-photo.jpg or https://..."
                />
              </div>
            </div>

            <div className="flex sm:flex-col items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => moveMediaItem(listKey, idx, -1)}
                disabled={idx === 0}
                className="rounded-lg border border-border-warm bg-cream p-1.5 text-ink-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                title="Move up"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => moveMediaItem(listKey, idx, 1)}
                disabled={idx === draft[listKey].length - 1}
                className="rounded-lg border border-border-warm bg-cream p-1.5 text-ink-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                title="Move down"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => removeMediaItem(listKey, idx)}
                className="rounded-lg border border-blush/30 bg-cream p-1.5 text-blush hover:bg-blush-soft cursor-pointer"
                title="Delete photo"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  return (
    <section className="mx-auto max-w-5xl px-4 py-6 sm:py-10 animate-fade-up">
      {/* Header row */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Game
          </button>
          <h1 className="font-display text-4xl font-medium text-ink">Admin Studio</h1>
          <p className="text-xs sm:text-sm text-ink-muted mt-0.5">
            {syncStatus.mode === 'supabase' && syncStatus.connected
              ? 'Connected to Supabase — saving updates live for all family members.'
              : syncStatus.mode === 'server' && syncStatus.connected
              ? 'Shared server active — all devices share the same leaderboard & quiz updates (saved on disk).'
              : 'Local mode — save here to preview, then export quiz-data.json to publish.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadJson('quiz-data.json', draft)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-cream px-4 py-2 text-xs font-semibold text-ink hover:border-champagne cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-champagne-dark" />
            Export JSON
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2 text-xs sm:text-sm font-semibold text-cream shadow-sm transition cursor-pointer ${
              dirty
                ? 'bg-champagne-dark hover:bg-champagne'
                : 'bg-sage hover:bg-sage-dark'
            }`}
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving…' : dirty ? 'Save Changes *' : 'Saved'}
          </button>
        </div>
      </div>

      {/* Inline Toast */}
      {notice && (
        <div
          className={`mb-5 flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            notice.kind === 'ok'
              ? 'border-sage/40 bg-sage-soft text-sage-dark'
              : 'border-blush/40 bg-blush-soft text-blush'
          }`}
        >
          <Check className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Tabs */}
      <div className="mb-6 flex flex-wrap gap-2 border-b border-border-warm pb-3">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs sm:text-sm font-medium transition cursor-pointer ${
              tab === id
                ? 'bg-sage text-cream shadow-sm'
                : 'bg-cream text-ink-muted border border-border-warm hover:text-ink'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: BASICS & REACTION IMAGES */}
      {tab === 'basics' && (
        <div className="space-y-6">
          <div className="heirloom-card rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-2xl font-medium text-ink mb-4">
              Baby &amp; Welcome Details
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Quiz Title</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => updateDraft((p) => ({ ...p, title: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Subtitle Eyebrow</label>
                <input
                  type="text"
                  value={draft.subtitle}
                  onChange={(e) => updateDraft((p) => ({ ...p, subtitle: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Welcome Note</label>
                <textarea
                  rows={2}
                  value={draft.welcomeNote}
                  onChange={(e) => updateDraft((p) => ({ ...p, welcomeNote: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Baby’s Full Name (revealed at the end!)</label>
                <input
                  type="text"
                  value={draft.babyName}
                  onChange={(e) => updateDraft((p) => ({ ...p, babyName: e.target.value }))}
                  className={`${inputClass} font-display text-lg`}
                />
              </div>
              <div>
                <label className={labelClass}>Birth Details Line</label>
                <input
                  type="text"
                  value={draft.babyBirthMeta}
                  onChange={(e) => updateDraft((p) => ({ ...p, babyBirthMeta: e.target.value }))}
                  className={inputClass}
                  placeholder="e.g., Dec 12 · 7 lbs 4 oz · 20 inches"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Name Meaning / Sweet Note</label>
                <input
                  type="text"
                  value={draft.babyMeaning}
                  onChange={(e) => updateDraft((p) => ({ ...p, babyMeaning: e.target.value }))}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Admin PIN</label>
                <input
                  type="text"
                  value={draft.adminPin}
                  onChange={(e) => updateDraft((p) => ({ ...p, adminPin: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>
          </div>

          {/* Reaction Images */}
          <div className="grid gap-5 sm:grid-cols-2">
            {/* Happy Face */}
            <div className="heirloom-card rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sage-dark mb-3">
                Happy Baby Photo (Correct Answer)
              </p>
              <div className="flex items-center gap-4">
                <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-sage/40 bg-sage-soft/40">
                  <img
                    src={draft.happyImage}
                    alt="Happy baby preview"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-sage px-4 py-2 text-xs font-semibold text-cream hover:bg-sage-dark cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" />
                    Upload Happy Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleImageUpload(
                          e.target.files?.[0],
                          (url) => updateDraft((p) => ({ ...p, happyImage: url })),
                          700
                        );
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={
                      draft.happyImage.startsWith('data:')
                        ? '(Uploaded image stored inline)'
                        : draft.happyImage
                    }
                    onChange={(e) => {
                      if (!e.target.value.startsWith('(Uploaded')) {
                        updateDraft((p) => ({ ...p, happyImage: e.target.value }));
                      }
                    }}
                    placeholder="./images/baby-happy.jpg"
                    className={`${inputClass} text-xs`}
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className={labelClass}>Default Happy Message</label>
                <input
                  type="text"
                  value={draft.happyMessage}
                  onChange={(e) => updateDraft((p) => ({ ...p, happyMessage: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>

            {/* Angry Face */}
            <div className="heirloom-card rounded-2xl p-5">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blush mb-3">
                Angry Baby Photo (Wrong Answer)
              </p>
              <div className="flex items-center gap-4">
                <div className="h-28 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-blush/40 bg-blush-soft/40">
                  <img
                    src={draft.angryImage}
                    alt="Angry baby preview"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="flex-1 space-y-2">
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-blush px-4 py-2 text-xs font-semibold text-cream hover:opacity-90 cursor-pointer">
                    <ImagePlus className="h-3.5 w-3.5" />
                    Upload Grumpy Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void handleImageUpload(
                          e.target.files?.[0],
                          (url) => updateDraft((p) => ({ ...p, angryImage: url })),
                          700
                        );
                        e.target.value = '';
                      }}
                    />
                  </label>
                  <input
                    type="text"
                    value={
                      draft.angryImage.startsWith('data:')
                        ? '(Uploaded image stored inline)'
                        : draft.angryImage
                    }
                    onChange={(e) => {
                      if (!e.target.value.startsWith('(Uploaded')) {
                        updateDraft((p) => ({ ...p, angryImage: e.target.value }));
                      }
                    }}
                    placeholder="./images/baby-angry.jpg"
                    className={`${inputClass} text-xs`}
                  />
                </div>
              </div>
              <div className="mt-4">
                <label className={labelClass}>Default Grumpy Message</label>
                <input
                  type="text"
                  value={draft.angryMessage}
                  onChange={(e) => updateDraft((p) => ({ ...p, angryMessage: e.target.value }))}
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QUIZ QUESTIONS */}
      {tab === 'questions' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-ink-muted">
              Mark the last question as <strong>“Final Name Reveal”</strong> so guests can keep
              guessing until they pick the real baby name and unlock the celebration slideshow.
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => addQuestion('multiple-choice')}
                className="inline-flex items-center gap-1.5 rounded-full bg-sage px-4 py-2 text-xs font-semibold text-cream hover:bg-sage-dark cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Multiple Choice
              </button>
              <button
                type="button"
                onClick={() => addQuestion('yes-no')}
                className="inline-flex items-center gap-1.5 rounded-full border border-champagne/70 bg-cream px-4 py-2 text-xs font-semibold text-ink hover:bg-champagne-soft/50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5 text-champagne-dark" />
                Yes / No
              </button>
            </div>
          </div>

          {draft.questions.map((q, qIdx) => (
            <div
              key={q.id}
              className={`heirloom-card rounded-2xl p-5 space-y-4 ${
                q.isNameReveal ? 'ring-1 ring-champagne/70' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-parchment text-xs font-semibold text-ink">
                    {qIdx + 1}
                  </span>
                  <select
                    value={q.type}
                    onChange={(e) =>
                      updateQuestion(qIdx, { type: e.target.value as QuizQuestion['type'] })
                    }
                    className="rounded-lg border border-border-warm bg-ivory px-2.5 py-1 text-xs font-medium text-ink"
                  >
                    <option value="multiple-choice">Multiple Choice</option>
                    <option value="yes-no">Yes / No</option>
                  </select>

                  <label className="inline-flex items-center gap-1.5 rounded-full border border-champagne/50 bg-champagne-soft/35 px-3 py-1 text-xs font-medium text-champagne-dark cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(q.isNameReveal)}
                      onChange={(e) => updateQuestion(qIdx, { isNameReveal: e.target.checked })}
                      className="accent-champagne-dark"
                    />
                    <Sparkles className="h-3 w-3" />
                    Final Name Reveal
                  </label>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => moveQuestion(qIdx, -1)}
                    disabled={qIdx === 0}
                    className="rounded-lg border border-border-warm bg-ivory p-1.5 text-ink-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveQuestion(qIdx, 1)}
                    disabled={qIdx === draft.questions.length - 1}
                    className="rounded-lg border border-border-warm bg-ivory p-1.5 text-ink-muted hover:text-ink disabled:opacity-35 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteQuestion(qIdx)}
                    disabled={draft.questions.length <= 1}
                    className="rounded-lg border border-blush/30 bg-ivory p-1.5 text-blush hover:bg-blush-soft disabled:opacity-35 cursor-pointer"
                    title="Delete question"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Question Prompt</label>
                  <input
                    type="text"
                    value={q.prompt}
                    onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Optional Hint</label>
                  <input
                    type="text"
                    value={q.hint ?? ''}
                    onChange={(e) => updateQuestion(qIdx, { hint: e.target.value })}
                    className={inputClass}
                    placeholder="Add a playful clue (optional)"
                  />
                </div>
              </div>

              {/* Options */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className={labelClass}>
                    Choices (select the correct answer)
                  </span>
                  {q.type === 'multiple-choice' && q.options.length < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(qIdx, {
                          options: [...q.options, `Option ${q.options.length + 1}`],
                        })
                      }
                      className="text-xs font-medium text-sage-dark hover:underline cursor-pointer"
                    >
                      + Add Choice
                    </button>
                  )}
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt, oIdx) => (
                    <div
                      key={`${q.id}-edit-opt-${oIdx}`}
                      className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${
                        q.correctIndex === oIdx
                          ? 'border-sage bg-sage-soft/55'
                          : 'border-border-warm bg-ivory'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`correct-${q.id}`}
                        checked={q.correctIndex === oIdx}
                        onChange={() => updateQuestion(qIdx, { correctIndex: oIdx })}
                        className="accent-sage cursor-pointer"
                        aria-label={`Mark option ${oIdx + 1} as correct`}
                      />
                      <input
                        type="text"
                        value={opt}
                        disabled={q.type === 'yes-no'}
                        onChange={(e) => {
                          const nextOpts = [...q.options];
                          nextOpts[oIdx] = e.target.value;
                          updateQuestion(qIdx, { options: nextOpts });
                        }}
                        className="w-full bg-transparent text-sm text-ink outline-none disabled:text-ink"
                      />
                      {q.type === 'multiple-choice' && q.options.length > 2 && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextOpts = q.options.filter((_, i) => i !== oIdx);
                            const nextCorrect =
                              q.correctIndex === oIdx
                                ? 0
                                : q.correctIndex > oIdx
                                ? q.correctIndex - 1
                                : q.correctIndex;
                            updateQuestion(qIdx, { options: nextOpts, correctIndex: nextCorrect });
                          }}
                          className="text-ink-muted hover:text-blush cursor-pointer"
                          title="Remove choice"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Custom Happy Caption (optional)</label>
                  <input
                    type="text"
                    value={q.correctCaption ?? ''}
                    onChange={(e) => updateQuestion(qIdx, { correctCaption: e.target.value })}
                    className={inputClass}
                    placeholder="Uses default happy message if blank"
                  />
                </div>
                <div>
                  <label className={labelClass}>Custom Grumpy Caption (optional)</label>
                  <input
                    type="text"
                    value={q.wrongCaption ?? ''}
                    onChange={(e) => updateQuestion(qIdx, { wrongCaption: e.target.value })}
                    className={inputClass}
                    placeholder="Uses default grumpy message if blank"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 3: SLIDES & GALLERY */}
      {tab === 'media' && (
        <div className="space-y-6">
          {renderMediaSection(
            'Celebration Slideshow',
            'Auto-plays right after guests guess the baby’s name correctly.',
            'celebrationSlides'
          )}
          {renderMediaSection(
            'Keepsake Photo Gallery',
            'Displayed in the photo gallery grid with a full-screen lightbox viewer.',
            'galleryPhotos',
            <button
              type="button"
              onClick={copySlidesToGallery}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-cream px-3 py-1.5 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Copy from Slideshow
            </button>
          )}
        </div>
      )}

      {/* TAB 4: SCORES, JSON EXPORT & OPTIONAL SUPABASE */}
      {tab === 'data' && (
        <div className="space-y-6">
          {/* Scores Table */}
          <div className="heirloom-card rounded-2xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-2xl font-medium text-ink">
                  Guest Scores ({scores.length})
                </h2>
                <p className="text-xs text-ink-muted">
                  Export results or clear test entries before sharing your link.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleDownloadCsv}
                  disabled={scores.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-cream px-3.5 py-1.5 text-xs font-medium text-ink hover:border-champagne disabled:opacity-45 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!window.confirm('Clear ALL saved scores? This cannot be undone.')) return;
                    const res = await clearAllScores();
                    onScoresChange(res.scores, res.status);
                    flashNotice('ok', 'All scores cleared.');
                  }}
                  disabled={scores.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-full border border-blush/35 bg-cream px-3.5 py-1.5 text-xs font-medium text-blush hover:bg-blush-soft disabled:opacity-45 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All
                </button>
              </div>
            </div>

            {scores.length === 0 ? (
              <p className="rounded-xl bg-ivory px-4 py-6 text-center text-sm text-ink-muted">
                No guest scores yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[460px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-warm text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                      <th className="py-2 pr-3">Guest</th>
                      <th className="py-2 pr-3">Score</th>
                      <th className="py-2 pr-3">Name Guess</th>
                      <th className="py-2 pr-3">Played</th>
                      <th className="py-2 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-warm/60">
                    {scores.map((s) => (
                      <tr key={s.id}>
                        <td className="py-2.5 pr-3 font-medium text-ink">{s.playerName}</td>
                        <td className="py-2.5 pr-3 tabular-nums">
                          {s.score} / {s.totalQuestions}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-ink-muted">
                          {s.nameGuessedFirstTry ? '1st try!' : `${s.nameAttempts} tries`}
                        </td>
                        <td className="py-2.5 pr-3 text-xs text-ink-muted">
                          {formatShortDate(s.completedAt)}
                        </td>
                        <td className="py-2.5 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await deleteScore(s.id);
                              onScoresChange(res.scores, res.status);
                            }}
                            className="text-ink-muted hover:text-blush cursor-pointer"
                            title="Delete score"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Pure FE Export / Import */}
          <div className="heirloom-card rounded-2xl p-5 sm:p-6">
            <h2 className="font-display text-2xl font-medium text-ink">
              Publish Config (Pure Frontend Workflow)
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
              Without a cloud database, browsers store changes locally. To share your exact
              questions and uploaded photos with every guest on free static hosting (Netlify,
              Vercel, GitHub Pages, or Cloudflare Pages), export <code>quiz-data.json</code>,
              replace <code>public/quiz-data.json</code>, and redeploy!
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => downloadJson('quiz-data.json', draft)}
                className="inline-flex items-center gap-1.5 rounded-full bg-sage px-4 py-2 text-xs font-semibold text-cream hover:bg-sage-dark cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export quiz-data.json
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-cream px-4 py-2 text-xs font-semibold text-ink hover:border-champagne cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                Import JSON
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportFile}
              />
              <button
                type="button"
                onClick={() => void handleResetToPublished()}
                className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-ivory px-4 py-2 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to Published File
              </button>
            </div>
          </div>

          {/* Optional Supabase Live Sync */}
          <div className="heirloom-card rounded-2xl p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Cloud className="h-5 w-5 text-sage" />
              <h2 className="font-display text-2xl font-medium text-ink">
                Optional: Live Cross-Device Sync (Free Supabase)
              </h2>
            </div>
            <p className="mt-1 text-xs sm:text-sm text-ink-muted leading-relaxed">
              Want every friend and family member’s score on one shared leaderboard AND instant
              admin edits without redeploying? Paste a free Supabase project URL &amp; anon key
              after running <code>supabase-schema.sql</code>. For all guests to connect
              automatically when deployed, set <code>VITE_SUPABASE_URL</code> and{' '}
              <code>VITE_SUPABASE_ANON_KEY</code> in your hosting dashboard.
            </p>

            {envLocked ? (
              <div className="mt-4 rounded-xl border border-sage/35 bg-sage-soft/50 px-4 py-3 text-xs text-sage-dark">
                Configured via environment variables (<code>VITE_SUPABASE_URL</code>). Connection
                status: <strong>{syncStatus.connected ? 'Connected' : 'Unreachable'}</strong>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className={labelClass}>Supabase Project URL</label>
                  <input
                    type="url"
                    value={supaUrl}
                    onChange={(e) => setSupaUrl(e.target.value)}
                    placeholder="https://xxxxx.supabase.co"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Supabase Anon Key</label>
                  <input
                    type="password"
                    value={supaKey}
                    onChange={(e) => setSupaKey(e.target.value)}
                    placeholder="eyJhbGciOi..."
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleSaveSupabase()}
                    className="inline-flex items-center gap-1.5 rounded-full bg-sage px-4 py-2 text-xs font-semibold text-cream hover:bg-sage-dark cursor-pointer"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    Save &amp; Test Connection
                  </button>
                  <span className="text-xs text-ink-muted">
                    Current mode:{' '}
                    <strong>
                      {syncStatus.mode === 'supabase'
                        ? syncStatus.connected
                          ? 'Supabase Connected'
                          : 'Supabase Unreachable'
                        : 'Local Only'}
                    </strong>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
