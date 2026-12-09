// The date on the device's own calendar at now, as YYYY-MM-DD. Not toISOString, which gives the UTC date: late in
// the evening west of UTC, that is already tomorrow.
export function localDate(now: Date) {
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
