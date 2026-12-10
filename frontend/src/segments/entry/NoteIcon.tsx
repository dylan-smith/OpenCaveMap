// A small "i" in a circle, the mark for a row that has a note. Drawn here, since the app has no icon set.
function NoteIcon() {
  return (
    <svg viewBox="0 0 16 16" width={16} height={16} aria-hidden>
      <circle
        cx={8}
        cy={8}
        r={7}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
      />
      <circle cx={8} cy={4.75} r={1} fill="currentColor" />
      <line
        x1={8}
        y1={7}
        x2={8}
        y2={11.5}
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
      />
    </svg>
  )
}

export default NoteIcon
