import { describe, expect, test } from 'vitest'
import { opensInFrame } from '../assets/js/ask-ai-page.js'

const CURRENT_URL = 'https://docs.example.com/latest/button'

const pageLink = {
  canIntercept: true,
  downloadRequest: null,
  formData: null,
  hashChange: false,
  navigationType: 'push',
  destination: { url: 'https://docs.example.com/latest/input', sameDocument: false },
}
const samePage = { url: CURRENT_URL, sameDocument: false }
const hashLink = {
  ...pageLink,
  hashChange: true,
  destination: { url: `${CURRENT_URL}#usage`, sameDocument: true },
}

const opens = (event: object, state = {}) =>
  opensInFrame({ ...pageLink, ...event }, { currentUrl: CURRENT_URL, hasFrame: false, isChatLoaded: true, ...state })

describe('Page change with the Ask AI chat loaded', () => {
  test.each([
    ['a link to another page', {}],
    ['a page chip for the open page', { navigationType: 'replace', destination: samePage }],
  ])('opens %s in the frame', (_, event) => {
    expect(opens(event)).toBe(true)
  })

  test.each([
    ['a link to another site', { canIntercept: false }],
    ['a download', { downloadRequest: '' }],
    ['a form', { formData: {} }],
    ['a reload', { navigationType: 'reload', destination: samePage }],
    ['a redirect to another page', { navigationType: 'replace' }],
    ['an address changed by a script', { destination: { ...pageLink.destination, sameDocument: true } }],
    ['another design system', { destination: { ...samePage, url: 'https://docs.example.com/ds-switch/2' } }],
  ])('leaves %s to the browser', (_, event) => {
    expect(opens(event)).toBe(false)
  })

  test('leaves every page to the browser before the chat has loaded', () => {
    expect(opens({}, { isChatLoaded: false })).toBe(false)
  })

  test('sends a hash link to the frame only when a page is in it', () => {
    expect(opens(hashLink, { hasFrame: true })).toBe(true)
    expect(opens(hashLink)).toBe(false)
  })

  test('sends a page chip for the open section to the frame, but not an address that a script sets', () => {
    const openSection = { ...hashLink, hashChange: false, navigationType: 'replace' }
    expect(opens({ ...openSection, info: 'ask-ai-open-url' }, { hasFrame: true })).toBe(true)
    expect(opens(openSection, { hasFrame: true })).toBe(false)
  })
})
