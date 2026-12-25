const ROWS = [0, 1, 2]

/** The shape of what is coming, so nothing jumps when it arrives. */
export function Skeleton({ shape, label }: { shape: "trip" | "days" | "cards"; label: string }) {
  return (
    <div className="skeleton" role="status">
      <span className="sr-only">{label}</span>
      {shape === "cards" ? (
        <div className="cards">
          {ROWS.map((row) => (
            <div key={row} className="card">
              <span className="cover card" />
              <span className="bone name" />
              <span className="bone" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {shape === "trip" ? (
            <div className="head trip-head">
              <span className="cover hero" />
              <div className="hero-text">
                <span className="bone name" />
                <span className="bone" />
              </div>
            </div>
          ) : null}
          <div className="layout">
            <div className="main">
              {ROWS.map((row) => (
                <span key={row} className="bone line" />
              ))}
            </div>
            <div className="side">
              <span className="bone line" />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
