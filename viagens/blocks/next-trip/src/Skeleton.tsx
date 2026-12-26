const CELLS = [0, 1, 2, 3]

/** The shape of what is coming, so nothing jumps when it arrives. */
export function Skeleton({ shape, label }: { shape: "trip" | "days" | "cards"; label: string }) {
  const days = (
    <>
      <span className="trip-map bone" />
      <div className="trip-main bones">
        {CELLS.map((cell) => (
          <span key={cell} className="cover place" />
        ))}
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
            <span key={cell} className="cover card-cover" />
          ))}
        </div>
      ) : shape === "trip" ? (
        <div className="trip" aria-hidden="true">
          <span className="trip-hero cover hero" />
          <span className="trip-title bone" />
          {days}
        </div>
      ) : (
        days
      )}
    </>
  )
}
