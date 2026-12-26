const CELLS = [0, 1, 2, 3]

/** The shape of what is coming, so nothing jumps when it arrives. */
export function Skeleton({ shape, label }: { shape: "trip" | "days" | "cards" | "agenda"; label: string }) {
  const days = (
    <>
      <span className="trip-map bone" />
      <div className="trip-main" aria-hidden="true">
        <div className="kinds">
          {CELLS.map((cell) => (
            <span key={cell} className="bone bone-kind" />
          ))}
        </div>
        <div>
          <div className="bookings">
            <span className="bone bone-drawer" />
            <span className="bone bone-drawer" />
          </div>
          <div className="bones">
            {CELLS.map((cell) => (
              <span key={cell} className="bone bone-day" />
            ))}
            {CELLS.map((cell) => (
              <span key={cell} className="cover place" />
            ))}
          </div>
        </div>
      </div>
    </>
  )
  return (
    <>
      <span className="sr-only" role="status">
        {label}
      </span>
      {shape === "cards" ? (
        <div className="cards" aria-hidden="true">
          {CELLS.map((cell) => (
            <div key={cell}>
              <span className="cover card-cover" />
              <span className="bone bone-text" />
            </div>
          ))}
        </div>
      ) : shape === "agenda" ? (
        <div className="today" aria-hidden="true">
          <div className="agenda">
            {CELLS.map((cell) => (
              <span key={cell} className="bone bone-line" />
            ))}
          </div>
        </div>
      ) : shape === "trip" ? (
        <div aria-hidden="true">
          <div className="trip-tabs">
            <span className="bone bone-tab" />
            <span className="bone bone-tab" />
          </div>
          <div className="trip">
            <span className="trip-hero cover hero" />
            <span className="trip-title bone" />
            {days}
          </div>
        </div>
      ) : (
        days
      )}
    </>
  )
}
