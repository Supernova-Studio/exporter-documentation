import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => {
  vi.unstubAllGlobals()
})

test('opens the search without an error on a click on the Search button', async () => {
  const onClick: Record<string, (event: object) => void> = {}
  const toggleClass = vi.fn()
  vi.stubGlobal('$', (selector: string) => ({
    on: (_: string, handler: (event: object) => void) => (onClick[selector] = handler),
    toggleClass,
    is: () => false,
  }))
  vi.stubGlobal('document', { addEventListener() {} })
  vi.stubGlobal('hotkeys', () => {})
  await import('../assets/js/search.js')
  const preventDefault = vi.fn()
  onClick['.search']({ preventDefault })
  expect(toggleClass).toHaveBeenCalledWith('active')
  expect(preventDefault).toHaveBeenCalledOnce()
})
