const PATHS = {
  plane: "M10 2.5c.8 0 1.2 1 1.2 2.2v3.1l6.3 3.9v1.6l-6.3-1.9v3.4l1.9 1.4v1.3L10 16.6l-3.1.9v-1.3l1.9-1.4v-3.4l-6.3 1.9v-1.6l6.3-3.9V4.7c0-1.2.4-2.2 1.2-2.2Z",
  train: "M6 3h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM4 9h12M7 14l-2 3M13 14l2 3M7.5 11.5h.01M12.5 11.5h.01",
  car: "M3 11.5 4.8 6.6A1.5 1.5 0 0 1 6.2 5.5h7.6a1.5 1.5 0 0 1 1.4 1.1L17 11.5V15H3ZM3 11.5h14M5 15v1.5M15 15v1.5M6 13.3h.01M14 13.3h.01",
  bed: "M2.5 4.5v11M2.5 12.5h15v3M17.5 12.5v-1.5a2.5 2.5 0 0 0-2.5-2.5H8.5v4M5.5 10.2h.01",
  people: "M7.5 9a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5ZM2.5 16.5c0-3 2-5 5-5s5 2 5 5M13 4a2.5 2.5 0 0 1 0 4.8M14.5 11.8c2 .5 3 2.2 3 4.7",
  plus: "M10 4v12M4 10h12",
  move: "M3 6.5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2V15a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2ZM3 8.5h14M7 2.5v4M13 2.5v4M7.5 12.75h5m-2-2 2 2-2 2",
  unschedule: "M5 5l10 10M15 5 5 15",
  route: "M3.5 9.3 16.5 3.5l-5.8 13-1.9-5.3Z",
  down: "m5 7.5 5 5 5-5",
  more: "M4 10h.01M10 10h.01M16 10h.01",
}

export type IconName = keyof typeof PATHS

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "more" ? 3 : 1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
