import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Edit3, Trash2, X, Save, Search } from 'lucide-react';
import { adminApi } from '../../services/api.js';

const TOPICS = [
  'admissions', 'courses', 'fees', 'departments', 'faculty', 'facilities',
  'events', 'placements', 'hostel', 'transport', 'scholarships', 'contact',
  'vision', 'history', 'general',
];

export function AdminKnowledgePage() {
  const [items, setItems] = useState(null);
  const [meta, setMeta] = useState(null);
  const [topic, setTopic] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState(null);

  const reload = async () => {
    try {
      const res = await adminApi.knowledge.list({
        ...(topic && { topic }),
        page,
        pageSize: 20,
      });
      setItems(res.data);
      setMeta(res.meta);
    } catch (err) {
      setError(err);
    }
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topic, page]);

  const filtered = items?.filter((e) =>
    search
      ? (e.title + ' ' + e.content + ' ' + (e.tags || []).join(' '))
          .toLowerCase()
          .includes(search.toLowerCase())
      : true
  );

  const remove = async (e) => {
    if (!window.confirm(`Delete "${e.title}"?`)) return;
    try {
      await adminApi.knowledge.remove(e._id);
      reload();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold">Knowledge base</h1>
          <p className="text-ink-soft">Facts the assistant grounds its answers on.</p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({})}
          className="touch-btn glass px-4 py-2.5 rounded-lg flex items-center gap-2 hover:bg-white/10"
        >
          <Plus className="w-4 h-4" />
          New entry
        </button>
      </div>

      <div className="flex flex-wrap gap-3 items-center">
        <select
          value={topic}
          onChange={(e) => {
            setPage(1);
            setTopic(e.target.value);
          }}
          className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm"
        >
          <option value="">All topics</option>
          {TOPICS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <div className="flex-1 relative max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-ink-soft" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter on this page…"
            className="w-full bg-white/5 border border-white/10 rounded-lg pl-9 pr-3 py-2 text-sm"
          />
        </div>

        {meta && (
          <div className="text-xs text-ink-soft ml-auto">
            {meta.total} total · page {meta.page}
          </div>
        )}
      </div>

      {error && (
        <div className="text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg p-3 text-sm">
          {error.message}
        </div>
      )}

      {!items ? (
        <div className="text-ink-soft">Loading…</div>
      ) : (
        <div className="space-y-2">
          {filtered.map((e) => (
            <div
              key={e._id}
              className="glass rounded-xl p-4 flex items-start gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span
                    className="px-2 py-0.5 rounded-full text-xs uppercase tracking-wider"
                    style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                  >
                    {e.topic}
                  </span>
                  {!e.active && (
                    <span className="px-2 py-0.5 rounded-full text-xs text-rose-400 bg-rose-500/10">
                      inactive
                    </span>
                  )}
                  <span className="text-xs text-ink-dim">priority {e.priority || 0}</span>
                </div>
                <div className="font-medium">{e.title}</div>
                <div className="text-sm text-ink-soft mt-0.5 line-clamp-2">{e.content}</div>
              </div>
              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditing(e)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-ink-soft"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => remove(e)}
                  className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-400"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
          {filtered.length === 0 && (
            <div className="text-ink-dim text-sm text-center py-12">No entries.</div>
          )}
        </div>
      )}

      {meta && meta.total > meta.pageSize && (
        <div className="flex justify-center gap-2">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 rounded-lg bg-white/5 disabled:opacity-30"
          >
            Prev
          </button>
          <button
            type="button"
            onClick={() => setPage((p) => p + 1)}
            disabled={page * meta.pageSize >= meta.total}
            className="px-3 py-1.5 rounded-lg bg-white/5 disabled:opacity-30"
          >
            Next
          </button>
        </div>
      )}

      <AnimatePresence>
        {editing !== null && (
          <EntryModal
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

const EMPTY_ENTRY = {
  topic: 'general',
  title: '',
  content: '',
  tags: [],
  structured: null,
  language: 'en',
  priority: 0,
  active: true,
};

function EntryModal({ initial, onClose, onSaved, onError }) {
  const isNew = !initial?._id;
  const [form, setForm] = useState({ ...EMPTY_ENTRY, ...initial });
  const [saving, setSaving] = useState(false);
  const [structuredText, setStructuredText] = useState(
    initial?.structured ? JSON.stringify(initial.structured, null, 2) : ''
  );
  const [structuredError, setStructuredError] = useState(null);

  const update = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    setSaving(true);
    setStructuredError(null);
    try {
      let structured = null;
      if (structuredText.trim()) {
        try {
          structured = JSON.parse(structuredText);
        } catch {
          setStructuredError('Invalid JSON in structured field');
          setSaving(false);
          return;
        }
      }
      const { _id, createdAt, updatedAt, __v, ...body } = form;
      body.structured = structured;
      if (isNew) await adminApi.knowledge.create(body);
      else await adminApi.knowledge.update(_id, body);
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
        className="glass-strong rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-auto nice-scroll p-6 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold">
            {isNew ? 'New knowledge entry' : 'Edit entry'}
          </h2>
          <button type="button" onClick={onClose} className="p-1 text-ink-soft hover:text-ink">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="text-xs text-ink-soft">Topic</span>
            <select
              value={form.topic}
              onChange={(e) => update({ topic: e.target.value })}
              className="mt-1 w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm"
            >
              {TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-xs text-ink-soft">Priority</span>
            <input
              type="number"
              value={form.priority || 0}
              onChange={(e) => update({ priority: Number(e.target.value) })}
              className="mt-1 w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs text-ink-soft">Title</span>
          <input
            value={form.title}
            onChange={(e) => update({ title: e.target.value })}
            className="mt-1 w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm"
          />
        </label>

        <label className="block">
          <span className="text-xs text-ink-soft">Content</span>
          <textarea
            rows={6}
            value={form.content}
            onChange={(e) => update({ content: e.target.value })}
            className="mt-1 w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm resize-none"
          />
        </label>

        <label className="block">
          <span className="text-xs text-ink-soft">Tags (comma-separated)</span>
          <input
            value={(form.tags || []).join(', ')}
            onChange={(e) =>
              update({ tags: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })
            }
            className="mt-1 w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm"
          />
        </label>

        <label className="block">
          <span className="text-xs text-ink-soft">
            Structured payload (optional JSON — rendered as UI card)
          </span>
          <textarea
            rows={6}
            value={structuredText}
            onChange={(e) => setStructuredText(e.target.value)}
            placeholder='{"type":"table","title":"Fees","columns":["Head","Amount"],"rows":[["Tuition","1,85,000"]]}'
            className="mt-1 w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm font-mono resize-none"
          />
          {structuredError && <span className="text-xs text-rose-400 mt-1">{structuredError}</span>}
        </label>

        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => update({ active: e.target.checked })}
          />
          Active
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-ink-soft hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={save}
            disabled={saving}
            className="px-4 py-2 rounded-lg flex items-center gap-2 font-medium"
            style={{ background: 'var(--accent)' }}
          >
            <Save className="w-4 h-4" />
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
