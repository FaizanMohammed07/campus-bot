import { motion } from 'framer-motion';

/**
 * StructuredCard
 *
 * Renders the `structured` payload that travels alongside an assistant
 * response — fee tables, admission steps, placement stats, etc. Three
 * renderers:
 *
 *   type: 'table' → columns + rows
 *   type: 'list'  → ordered steps or bullets
 *   type: 'stats' → key/value tiles
 *
 * If `structured` is null or has an unknown type, we render nothing.
 * Fail-safe — never crash the conversation UI over a malformed KB entry.
 */

export function StructuredCard({ data }) {
  if (!data || typeof data !== 'object') return null;

  const Wrapper = ({ children }) => (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="glass rounded-2xl p-6 max-w-2xl mx-auto w-full"
    >
      {data.title && (
        <h3 className="text-sm uppercase tracking-[0.18em] text-ink-soft mb-4">{data.title}</h3>
      )}
      {children}
    </motion.div>
  );

  switch (data.type) {
    case 'table':
      return (
        <Wrapper>
          <table className="w-full text-left text-ink">
            <thead>
              <tr className="border-b border-white/10">
                {data.columns?.map((c) => (
                  <th key={c} className="py-2 pr-4 text-sm font-medium text-ink-soft">{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows?.map((row, i) => (
                <tr key={i} className="border-b border-white/5 last:border-0">
                  {row.map((cell, j) => (
                    <td key={j} className="py-3 pr-4 text-base">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Wrapper>
      );

    case 'list':
      return (
        <Wrapper>
          <ol className="space-y-3">
            {data.items?.map((item, i) => (
              <li key={i} className="flex items-start gap-3">
                <span
                  className="flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center text-sm font-semibold"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}
                >
                  {i + 1}
                </span>
                <span className="text-base text-ink pt-0.5">{item}</span>
              </li>
            ))}
          </ol>
        </Wrapper>
      );

    case 'stats':
      return (
        <Wrapper>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {data.items?.map((item, i) => (
              <div key={i} className="text-center">
                <div
                  className="text-2xl md:text-3xl font-display font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  {item.value}
                </div>
                <div className="text-xs uppercase tracking-wider text-ink-soft mt-1">
                  {item.label}
                </div>
              </div>
            ))}
          </div>
        </Wrapper>
      );

    default:
      return null;
  }
}
