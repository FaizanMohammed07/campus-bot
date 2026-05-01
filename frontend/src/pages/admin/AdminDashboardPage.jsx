import { useEffect, useState } from 'react';
import { Activity, Users, BookOpen, MessagesSquare, Zap, TrendingUp } from 'lucide-react';
import { adminApi } from '../../services/api.js';

export function AdminDashboardPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    adminApi.dashboard().then(setData).catch(setError);
  }, []);

  if (error) return <ErrorBox error={error} />;
  if (!data) return <div className="text-ink-soft">Loading…</div>;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold">Dashboard</h1>
        <p className="text-ink-soft">System health and engagement at a glance.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatTile icon={MessagesSquare} label="Total conversations" value={data.totals.conversations} />
        <StatTile icon={Users} label="Active personalities" value={data.totals.personalities} />
        <StatTile icon={BookOpen} label="Knowledge entries" value={data.totals.knowledge} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <StatTile
          icon={Activity}
          label="Last 24 hours"
          value={data.activity.last24h}
          sub="conversations"
          accent
        />
        <StatTile
          icon={TrendingUp}
          label="Last 7 days"
          value={data.activity.last7d}
          sub="conversations"
          accent
        />
      </div>

      {data.latency && (
        <div className="glass rounded-2xl p-6">
          <div className="flex items-center gap-2 text-sm text-ink-soft mb-1">
            <Zap className="w-4 h-4" />
            Response latency (7-day)
          </div>
          <div className="flex items-baseline gap-6">
            <div>
              <div className="text-3xl font-display font-semibold">{data.latency.avgMs}ms</div>
              <div className="text-xs text-ink-soft uppercase tracking-wider">avg</div>
            </div>
            <div>
              <div className="text-3xl font-display font-semibold text-ink-soft">
                {data.latency.maxMs}ms
              </div>
              <div className="text-xs text-ink-soft uppercase tracking-wider">max observed</div>
            </div>
          </div>
        </div>
      )}

      <div className="glass rounded-2xl p-6">
        <div className="text-sm text-ink-soft mb-4">Conversations by personality (7-day)</div>
        {data.byPersonality.length === 0 ? (
          <div className="text-ink-dim text-sm">No activity yet.</div>
        ) : (
          <ul className="space-y-3">
            {data.byPersonality.map((p) => (
              <li key={p.slug} className="flex items-center justify-between">
                <div>
                  <div className="font-medium">{p.name}</div>
                  <div className="text-xs text-ink-soft">{p.turns} turns</div>
                </div>
                <div className="flex items-center gap-3 w-64">
                  <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, (p.count / Math.max(...data.byPersonality.map((x) => x.count))) * 100)}%`,
                        background: 'var(--accent)',
                      }}
                    />
                  </div>
                  <div className="text-sm tabular-nums w-10 text-right">{p.count}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function StatTile({ icon: Icon, label, value, sub, accent }) {
  return (
    <div
      className="glass rounded-2xl p-5"
      style={accent ? { boxShadow: '0 0 60px -30px var(--accent)' } : {}}
    >
      <div className="flex items-center gap-2 text-sm text-ink-soft mb-2">
        <Icon className="w-4 h-4" />
        {label}
      </div>
      <div className="text-3xl font-display font-semibold">{value}</div>
      {sub && <div className="text-xs text-ink-soft mt-0.5">{sub}</div>}
    </div>
  );
}

function ErrorBox({ error }) {
  return (
    <div className="text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg p-4">
      {error.message || 'Something went wrong'}
    </div>
  );
}
