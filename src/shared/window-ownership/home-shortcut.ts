export function isHomeShortcut(input: {
  code: string
  control: boolean
  meta: boolean
  alt: boolean
  shift: boolean
}): boolean {
  return input.code === 'F12' && input.shift && !input.alt && (input.control || input.meta)
}
