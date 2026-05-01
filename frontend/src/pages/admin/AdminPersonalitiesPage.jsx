import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Edit3, Trash2, X, Save } from 'lucide-react';
import { adminApi } from '../../services/api.js';

export function AdminPersonalitiesPage() {
  const [list, setList] = useState(null);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);

  const reload = () => adminApi.personalities.list().then(setList).catch(setError);

  useEffect(() => {
    reload();
  }, []);

  const remove = async (p) => {
    if (!window.confirm(`Delete ${p.name}? This cannot be undone.`)) return;
    try {
      await adminApi.personalities.remove(p._id);
      reload();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold">Personalities</h1>
          <p className="text-ink-soft">Manage the digital people visitors can talk to.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({})}
          className="touch-btn glass px-4 py-2.5 rounded-lg flex items-center gap-2 hover:bg-white/10"
        >
          <Plus className="w-4 h-4" />
          New personality
        </button>
      </div>

      {error && (
        <div className="text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg p-3 text-sm">
          {error.message}
        </div>
      )}

      {!list ? (
        <div className="text-ink-soft">Loading…</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {list.map((p) => (
            <div
              key={p._id}
              className="glass rounded-2xl p-5 flex items-start gap-4"
              style={{ borderLeft: `3px solid ${p.accentColor}` }}
            >
              <div className="flex-1 min-w-0">
                <div className="text-xs uppercase tracking-widest text-ink-soft">{p.title}</div>
                <div className="font-display text-xl font-semibold">{p.name}</div>
                <div className="text-sm text-ink-soft mt-1 truncate">{p.department}</div>
                <div className="text-xs text-ink-dim mt-2 flex flex-wrap gap-1.5">
                  <span className="px-2 py-0.5 bg-white/5 rounded-full">{p.tone}</span>
                  <span className={`px-2 py-0.5 rounded-full ${p.active ? 'text-emerald-400 bg-emerald-500/10' : 'text-rose-400 bg-rose-500/10'}`}>
                    {p.active ? 'active' : 'inactive'}
                  </span>
                  {p.voice?.voiceId ? (
                    <span className="px-2 py-0.5 bg-white/5 rounded-full">voice set</span>
                  ) : (
                    <span className="px-2 py-0.5 bg-amber-500/10 text-amber-400 rounded-full">no voice</span>
                  )}
                  {p.avatarUrl ? <span className="px-2 py-0.5 bg-white/5 rounded-full">photo set</span> : null}
                </div>
              </div>
              <div className="flex flex-col gap-2">
                <button type="button" onClick={() => setEditing(p)} className="p-2 rounded-lg hover:bg-white/10 text-ink-soft" aria-label="Edit">
                  <Edit3 className="w-4 h-4" />
                </button>
                <button type="button" onClick={() => remove(p)} className="p-2 rounded-lg hover:bg-rose-500/20 text-rose-400" aria-label="Delete">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <AnimatePresence>
        {editing !== null && (
          <PersonalityModal
            initial={editing}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              reload();
            }}
            onError={setError}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

const EMPTY = {
  slug: '',
  name: '',
  title: '',
  department: '',
  bio: '',
  avatarUrl: '',
  accentColor: '#6366f1',
  tone: 'friendly',
  greeting: '',
  voice: { voiceId: '', stability: 0.5, similarityBoost: 0.75, style: 0, languageCode: 'en-IN' },
  animation: {
    blinkIntervalMs: 4200,
    blinkVarianceMs: 1400,
    blinkDurationMs: 160,
    idleBreathSeconds: 4,
    speakingMotion: 0.08,
    listeningMotion: 0.05,
    haloIntensity: 0.9,
  },
  interaction: {
    speakingStyle: '',
    mannerisms: '',
    responseCadence: '',
    presence: '',
  },
  knowledgeScopes: [],
  systemPromptAddendum: '',
  languages: ['en'],
  active: true,
  order: 0,
};

function PersonalityModal({ initial, onClose, onSaved, onError }) {
  const isNew = !initial?._id;
  const [form, setForm] = useState({
    ...EMPTY,
    ...initial,
    voice: { ...EMPTY.voice, ...(initial?.voice || {}) },
    animation: { ...EMPTY.animation, ...(initial?.animation || {}) },
    interaction: { ...EMPTY.interaction, ...(initial?.interaction || {}) },
  });
  const [saving, setSaving] = useState(false);

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));
  const updateVoice = (patch) => setForm((f) => ({ ...f, voice: { ...f.voice, ...patch } }));
  const updateAnimation = (patch) => setForm((f) => ({ ...f, animation: { ...f.animation, ...patch } }));
  const updateInteraction = (patch) => setForm((f) => ({ ...f, interaction: { ...f.interaction, ...patch } }));

  const save = async () => {
    setSaving(true);
    try {
      const { _id, createdAt, updatedAt, __v, ...body } = form;
      if (isNew) await adminApi.personalities.create(body);
      else await adminApi.personalities.update(_id, body);
      onSaved();
    } catch (err) {
      onError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="glass-strong rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-auto nice-scroll p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">{isNew ? 'New personality' : `Edit ${initial.name}`}</h2>
          <button type="button" onClick={onClose} className="p-1 text-ink-soft hover:text-ink">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Field label="Slug" required>
            <input value={form.slug} onChange={(e) => update({ slug: e.target.value })} className="input" placeholder="e.g. principal" />
          </Field>
          <Field label="Accent color">
            <input type="color" value={form.accentColor} onChange={(e) => update({ accentColor: e.target.value })} className="input h-10 p-1" />
          </Field>
          <Field label="Name" required>
            <input value={form.name} onChange={(e) => update({ name: e.target.value })} className="input" />
          </Field>
          <Field label="Title" required>
            <input value={form.title} onChange={(e) => update({ title: e.target.value })} className="input" />
          </Field>
          <Field label="Department">
            <input value={form.department} onChange={(e) => update({ department: e.target.value })} className="input" />
          </Field>
          <Field label="Tone">
            <select value={form.tone} onChange={(e) => update({ tone: e.target.value })} className="input">
              <option value="formal">Formal</option>
              <option value="friendly">Friendly</option>
              <option value="warm">Warm</option>
              <option value="authoritative">Authoritative</option>
              <option value="mentor">Mentor</option>
            </select>
          </Field>
        </div>

        <Field label="Greeting">
          <input value={form.greeting} onChange={(e) => update({ greeting: e.target.value })} className="input" />
        </Field>

        <Field label="Bio">
          <textarea rows={3} value={form.bio} onChange={(e) => update({ bio: e.target.value })} className="input resize-none" />
        </Field>

        <Field label="Avatar URL">
          <input value={form.avatarUrl} onChange={(e) => update({ avatarUrl: e.target.value })} className="input" placeholder="/avatars/principal.png or https://..." />
        </Field>

        <Field label="Knowledge scopes (comma-separated)">
          <input
            value={(form.knowledgeScopes || []).join(', ')}
            onChange={(e) =>
              update({
                knowledgeScopes: e.target.value.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean),
              })
            }
            className="input"
            placeholder="admissions, courses, fees"
          />
        </Field>

        <div className="border-t border-white/5 pt-4 space-y-3">
          <div className="text-sm uppercase tracking-widest text-ink-soft">Voice</div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="ElevenLabs Voice ID">
              <input value={form.voice?.voiceId || ''} onChange={(e) => updateVoice({ voiceId: e.target.value })} className="input" placeholder="voice id" />
            </Field>
            <Field label="Language code">
              <input value={form.voice?.languageCode || ''} onChange={(e) => updateVoice({ languageCode: e.target.value })} className="input" placeholder="en-IN" />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label={`Stability (${form.voice?.stability ?? 0.5})`}>
              <input type="range" min="0" max="1" step="0.05" value={form.voice?.stability ?? 0.5} onChange={(e) => updateVoice({ stability: Number(e.target.value) })} />
            </Field>
            <Field label={`Similarity (${form.voice?.similarityBoost ?? 0.75})`}>
              <input type="range" min="0" max="1" step="0.05" value={form.voice?.similarityBoost ?? 0.75} onChange={(e) => updateVoice({ similarityBoost: Number(e.target.value) })} />
            </Field>
            <Field label={`Style (${form.voice?.style ?? 0})`}>
              <input type="range" min="0" max="1" step="0.05" value={form.voice?.style ?? 0} onChange={(e) => updateVoice({ style: Number(e.target.value) })} />
            </Field>
          </div>
        </div>

        <div className="border-t border-white/5 pt-4 space-y-3">
          <div className="text-sm uppercase tracking-widest text-ink-soft">Behavior</div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Speaking style">
              <input value={form.interaction?.speakingStyle || ''} onChange={(e) => updateInteraction({ speakingStyle: e.target.value })} className="input" placeholder="calm, authoritative, patient" />
            </Field>
            <Field label="Response cadence">
              <input value={form.interaction?.responseCadence || ''} onChange={(e) => updateInteraction({ responseCadence: e.target.value })} className="input" placeholder="measured, direct, energetic" />
            </Field>
          </div>
          <Field label="Presence">
            <input value={form.interaction?.presence || ''} onChange={(e) => updateInteraction({ presence: e.target.value })} className="input" placeholder="warm academic leader, strict but kind principal" />
          </Field>
          <Field label="Mannerisms">
            <textarea rows={3} value={form.interaction?.mannerisms || ''} onChange={(e) => updateInteraction({ mannerisms: e.target.value })} className="input resize-none" placeholder="Uses reassuring phrasing, references students often, speaks with quiet confidence." />
          </Field>
        </div>

        <div className="border-t border-white/5 pt-4 space-y-3">
          <div className="text-sm uppercase tracking-widest text-ink-soft">Avatar Motion</div>
          <div className="grid grid-cols-3 gap-3">
            <Field label={`Blink interval (${form.animation?.blinkIntervalMs}ms)`}>
              <input type="range" min="1500" max="12000" step="100" value={form.animation?.blinkIntervalMs ?? 4200} onChange={(e) => updateAnimation({ blinkIntervalMs: Number(e.target.value) })} />
            </Field>
            <Field label={`Blink variance (${form.animation?.blinkVarianceMs}ms)`}>
              <input type="range" min="0" max="6000" step="100" value={form.animation?.blinkVarianceMs ?? 1400} onChange={(e) => updateAnimation({ blinkVarianceMs: Number(e.target.value) })} />
            </Field>
            <Field label={`Blink duration (${form.animation?.blinkDurationMs}ms)`}>
              <input type="range" min="80" max="500" step="10" value={form.animation?.blinkDurationMs ?? 160} onChange={(e) => updateAnimation({ blinkDurationMs: Number(e.target.value) })} />
            </Field>
            <Field label={`Idle breath (${form.animation?.idleBreathSeconds}s)`}>
              <input type="range" min="2" max="8" step="0.5" value={form.animation?.idleBreathSeconds ?? 4} onChange={(e) => updateAnimation({ idleBreathSeconds: Number(e.target.value) })} />
            </Field>
            <Field label={`Speaking motion (${form.animation?.speakingMotion})`}>
              <input type="range" min="0.02" max="0.2" step="0.01" value={form.animation?.speakingMotion ?? 0.08} onChange={(e) => updateAnimation({ speakingMotion: Number(e.target.value) })} />
            </Field>
            <Field label={`Listening motion (${form.animation?.listeningMotion})`}>
              <input type="range" min="0.02" max="0.15" step="0.01" value={form.animation?.listeningMotion ?? 0.05} onChange={(e) => updateAnimation({ listeningMotion: Number(e.target.value) })} />
            </Field>
          </div>
          <Field label={`Halo intensity (${form.animation?.haloIntensity})`}>
            <input type="range" min="0.2" max="1.5" step="0.05" value={form.animation?.haloIntensity ?? 0.9} onChange={(e) => updateAnimation({ haloIntensity: Number(e.target.value) })} />
          </Field>
        </div>

        <Field label="System prompt addendum">
          <textarea rows={3} value={form.systemPromptAddendum} onChange={(e) => update({ systemPromptAddendum: e.target.value })} className="input resize-none" placeholder="Extra persona guidance injected into the LLM system prompt." />
        </Field>

        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.active} onChange={(e) => update({ active: e.target.checked })} />
          Active (visible to visitors)
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-ink-soft hover:text-ink">
            Cancel
          </button>
          <button type="button" onClick={save} disabled={saving} className="px-4 py-2 rounded-lg flex items-center gap-2 font-medium" style={{ background: 'var(--accent)' }}>
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>

        <style>{`
          .input {
            width: 100%;
            background: rgba(255,255,255,0.05);
            border: 1px solid rgba(255,255,255,0.08);
            border-radius: 0.5rem;
            padding: 0.5rem 0.75rem;
            color: inherit;
            font-size: 0.875rem;
          }
          .input:focus { outline: none; border-color: var(--accent); }
        `}</style>
      </motion.div>
    </motion.div>
  );
}

function Field({ label, children, required }) {
  return (
    <label className="block">
      <span className="text-xs text-ink-soft mb-1 block">
        {label}
        {required && <span className="text-rose-400">*</span>}
      </span>
      {children}
    </label>
  );
}
