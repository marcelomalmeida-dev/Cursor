import { formatEuro, formatPercent } from "../format"
import type { Bucket } from "../types"

type Props = {
  title: string
  buckets: Bucket[]
  emptyLabel: string
}

export function RankedBars({ title, buckets, emptyLabel }: Props) {
  const max = buckets[0]?.total ?? 0
  const grand = buckets.reduce((s, b) => s + b.total, 0)

  return (
    <section className="ranked">
      <header className="ranked-head">
        <h2>{title}</h2>
        <span className="muted">{formatEuro(grand)}</span>
      </header>
      {buckets.length === 0 ? (
        <p className="empty">{emptyLabel}</p>
      ) : (
        <ul className="bar-list">
          {buckets.map((b) => {
            const width = max > 0 ? (b.total / max) * 100 : 0
            const share = grand > 0 ? b.total / grand : 0
            return (
              <li key={b.name}>
                <div className="bar-meta">
                  <span className="bar-name">{b.name}</span>
                  <span className="bar-vals">
                    {formatEuro(b.total)}
                    <span className="muted"> · {formatPercent(share)}</span>
                  </span>
                </div>
                <div className="bar-track" aria-hidden="true">
                  <div className="bar-fill" style={{ width: `${width}%` }} />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
