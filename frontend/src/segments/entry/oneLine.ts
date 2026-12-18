// Parts of what the screen says of something, on one line between middle dots, each trimmed and with the blank ones
// left out, such as "White arrow · Shot 3.2 · Exit".
export function oneLine(parts: string[]) {
  return parts
    .map((part) => part.trim())
    .filter((part) => part !== '')
    .join(' · ')
}
