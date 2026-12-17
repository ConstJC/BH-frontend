export interface Segment {
  key: string;
  label: string;
  color: string;
  count: number;
}

/**
 * One-bar status breakdown with a labelled legend, so colour is never the only
 * signal. Zero-count segments stay in the legend and out of the bar.
 */
export function SegmentedBar({ segments }: { segments: Segment[] }) {
  const total = segments.reduce((sum, s) => sum + s.count, 0);
  const shown = segments.filter((s) => s.count > 0);

  return (
    <>
      <div
        role="img"
        aria-label={shown.map((s) => `${s.label} ${s.count}`).join(", ")}
        className="flex h-3 overflow-hidden rounded-full bg-slate-100"
      >
        {shown.map((s) => (
          <div
            key={s.key}
            style={{
              width: `${(s.count / total) * 100}%`,
              background: s.color,
            }}
          />
        ))}
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
        {segments.map((s) => (
          <li
            key={s.key}
            className="flex items-center justify-between gap-2 text-sm"
          >
            <span className="flex items-center gap-2 text-slate-700">
              <span
                aria-hidden
                className="size-2.5 rounded-full"
                style={{ background: s.color }}
              />
              {s.label}
            </span>
            <span className="font-semibold tabular-nums text-slate-900">
              {s.count}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}
