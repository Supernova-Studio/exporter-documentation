import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { initPageFrame, printFramedPage } from '../assets/js/ask-ai-page.js'

const ORIGIN = 'https://docs.example.com'

// One document in the frame, with the parts of its window that the module uses
function createPage(path: string) {
  const location = new URL(path, ORIGIN) as URL & { replace: (url: string) => void }
  const page: any = Object.assign(new EventTarget(), {
    location,
    scrollY: 0,
    height: 5000,
    navigation: new EventTarget(),
    history: { replaceState: (_: unknown, __: string, url: string) => (location.href = new URL(url, location).href) },
    MutationObserver: class {
      observe() {}
    },
    stop: vi.fn(),
    focus() {},
    print: vi.fn(),
    scrollTo: ({ top }: { top: number }) => (page.scrollY = Math.min(top, page.height)),
  })
  page.document = { title: path, location, defaultView: page, querySelector: () => ({}) }
  return page
}

let outer: any
let entries: { url: string; state?: { scrollY: number } }[]
let index: number
let frame: any
let requested: string[]

// Puts a page in the frame. It announces itself once its scripts have run
function commit(path: string) {
  const page = createPage(path)
  page.location.replace = (url: string) => {
    const target = new URL(url, page.location)
    if (target.hash && target.href.split('#')[0] === page.location.href.split('#')[0]) {
      page.location.href = target.href
    } else {
      requested.push(target.pathname)
    }
  }
  frame.contentWindow = page
  frame.contentDocument = page.document
  return page
}
const announce = () => frame.dispatchEvent(new Event('ask-ai-page-ready'))

function follow(url: string) {
  const current = outer.location.href
  const href = new URL(url, ORIGIN).href
  let handler: undefined | (() => unknown)
  const isSamePath = href.split('#')[0] === current.split('#')[0]
  const event = Object.assign(new Event('navigate'), {
    canIntercept: true,
    downloadRequest: null,
    formData: null,
    hashChange: isSamePath && href !== current,
    navigationType: href === current ? 'replace' : 'push',
    destination: { url: href, sameDocument: isSamePath },
    info: 'ask-ai-open-url',
    intercept: (options: { handler: () => unknown }) => (handler = options.handler),
  })
  outer.navigation.dispatchEvent(event)
  if (event.navigationType === 'push') {
    entries = [...entries.slice(0, index + 1), { url: href }]
    index++
  }
  outer.location.href = href
  return handler?.()
}

function back() {
  outer.navigation.dispatchEvent(
    Object.assign(new Event('navigate'), { navigationType: 'traverse', destination: { url: '' } })
  )
  index--
  outer.location.href = entries[index].url
  outer.askAiOnPopstate(new Event('popstate'))
}

beforeEach(() => {
  vi.useFakeTimers()
  requested = []
  entries = [{ url: `${ORIGIN}/latest/first` }]
  index = 0
  const navigation = Object.assign(new EventTarget(), {
    get currentEntry() {
      return { getState: () => entries[index].state }
    },
    updateCurrentEntry: ({ state }: { state: { scrollY: number } }) => (entries[index].state = state),
    navigate: (url: string) => {
      entries[index].url = new URL(url, outer.location).href
      outer.location.href = entries[index].url
    },
  })
  outer = Object.assign(new EventTarget(), {
    location: new URL(entries[0].url),
    scrollY: 0,
    navigation,
    NavigateEvent: { prototype: { intercept() {} } },
    sessionStorage: { getItem: () => null, setItem() {} },
    performance,
  })
  vi.stubGlobal('window', outer)
  frame = Object.assign(new EventTarget(), { classList: { add() {}, remove() {}, toggle() {} } })
  vi.stubGlobal('document', { createElement: () => frame, body: { children: [], append() {} } })
  initPageFrame({ widget: { contains: () => false, dataset: {} }, isChatLoaded: () => true, onPage() {} })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function showButtonPage() {
  follow('/latest/button')
  const page = commit('/latest/button')
  announce()
  return page
}

describe('Page frame', () => {
  test('ignores a page that the reader has left', () => {
    showButtonPage()
    follow('/latest/input')
    commit('/latest/input')
    follow('/latest/card')
    announce()
    expect(outer.location.pathname).toBe('/latest/card')
  })

  test('loads the page before again when the next page is already in the frame', () => {
    showButtonPage()
    follow('/latest/input')
    commit('/latest/input')
    requested = []
    back()
    expect(requested).toEqual(['/latest/button'])
  })

  test('stops a page that still loads when the reader opens a section', () => {
    const button = showButtonPage()
    follow('/latest/input')
    follow('/latest/button#usage')
    expect(button.stop).toHaveBeenCalledOnce()
  })

  test('restores the position after the scroll to a heading in a tab', () => {
    const button = showButtonPage()
    follow('/latest/button#usage')
    button.scrollY = 900
    follow('/latest/button#code')
    button.addEventListener('hashchange', () => setTimeout(() => button.scrollTo({ top: 100 }), 250))
    back()
    vi.runAllTimers()
    expect(button.scrollY).toBe(900)
  })

  test('opens the tab again for a chat link to the open section', () => {
    const button = showButtonPage()
    follow('/latest/button#usage')
    const onHashChange = vi.fn()
    button.addEventListener('hashchange', onHashChange)
    follow('/latest/button#usage')
    expect(onHashChange).toHaveBeenCalledOnce()
  })

  test('saves the position of the first page after a script changes its query', () => {
    outer.location.search = '?utm_source=mail'
    outer.scrollY = 700
    follow('/latest/button')
    expect(entries[0].state).toEqual({ scrollY: 700 })
  })

  test('saves the position of a page whose scripts have not run', () => {
    showButtonPage()
    follow('/latest/input')
    commit('/latest/input').scrollY = 1500
    follow('/latest/card')
    expect(entries[2].state).toEqual({ scrollY: 1500 })
  })

  test('saves no position while the page in the address still loads', () => {
    showButtonPage().scrollY = 900
    follow('/latest/input')
    follow('/latest/card')
    expect(entries[1].state).toEqual({ scrollY: 900 })
    expect(entries[2].state).toBeUndefined()
    // Two quick Back presses: the address is the button page's again, but the frame has moved on
    commit('/latest/input')
    entries = entries.slice(0, 2)
    index = 1
    outer.location.href = entries[1].url
    back()
    expect(entries[1].state).toEqual({ scrollY: 900 })
  })
})

describe('Print shortcut', () => {
  const press = (keys: object) => ({ key: 'p', metaKey: false, ctrlKey: false, preventDefault: vi.fn(), ...keys })

  test('prints the framed page, and leaves Ctrl+P alone on a Mac', () => {
    vi.stubGlobal('navigator', { platform: 'MacIntel' })
    const page = createPage('/latest/button')
    printFramedPage(press({ ctrlKey: true }), page.document)
    expect(page.print).not.toHaveBeenCalled()
    printFramedPage(press({ metaKey: true }), page.document)
    expect(page.print).toHaveBeenCalledOnce()
  })

  test('leaves the key to the browser while the frame changes pages', () => {
    vi.stubGlobal('navigator', { platform: 'Win32' })
    const event = press({ ctrlKey: true })
    printFramedPage(event, { defaultView: null })
    expect(event.preventDefault).not.toHaveBeenCalled()
  })
})
