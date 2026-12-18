// Makes the keys that identify one kind of draft item to React, since one added in the draft has no id until it's
// saved: each call gives the next key, the prefix and a count that only goes up.
export function draftKeys(prefix: string) {
  let last = 0
  return () => {
    last += 1
    return `${prefix}-${last}`
  }
}
