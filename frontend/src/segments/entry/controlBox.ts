// The border a box beside a map has when it is only read, as the project map's dense list is.
export const plainBox = {
  border: 1,
  borderColor: 'divider',
  borderRadius: 1,
} as const

// A box that switches the entry screen's mode on a click, as map mode's dense list and edit mode's small segment map
// do: bordered as a segment map is, with the border darker under the pointer and with keyboard focus, so it reads as
// something to click.
export const controlBox = {
  ...plainBox,
  cursor: 'pointer',
  '&:hover, &:focus-visible': { borderColor: 'text.primary' },
} as const
