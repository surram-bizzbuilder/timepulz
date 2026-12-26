export function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean)
  const letters = [words[0], words.length > 1 ? words[words.length - 1] : undefined]
  return letters.map((word) => (word ? [...word][0] : '')).join('').toUpperCase()
}
