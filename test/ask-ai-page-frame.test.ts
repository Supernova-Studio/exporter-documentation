import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { initPageFrame, printFramedPage } from '../assets/js/ask-ai-page.js'

const ORIGIN = 'https://docs.example.com'

// One document in the frame, with the parts of its window that the module uses
function createPage(path: string) {
  const location = new URL(path, ORIGIN) as any
  const page: any = Object.assign(new EventTarget(), {
    location,
    scrollY: 0,
    history: { replaceState: (_: unknown, __: string, url: string) => (location.href = new URL(url, location).href) },
    MutationObserver: class {
      observe() {}
    },
    stop: vi.fn(),
    focus() {},
    print: vi.fn(),
    scrollTo: ({ top }: { top: number }) => (page.scrollY = top),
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
  page.location.reload = vi.fn()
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

  test('loads the previous page again when the next page is already in the frame', () => {
    showButtonPage()
    follow('/latest/input')
    commit('/latest/input')
    requested = []
    back()
    expect(requested).toEqual(['/latest/button'])
  })

  test('loads a page again when the reader goes back to it before its scripts have run', () => {
    showButtonPage()
    follow('/latest/input#usage')
    const input = commit('/latest/input#usage')
    follow('/latest/card')
    back()
    expect(input.location.reload).toHaveBeenCalledOnce()
    commit('/latest/input#usage')
    announce()
    expect(document.title).toBe('/latest/input#usage')
  })

  test('stops a page that still loads when the reader opens a section', () => {
    const button = showButtonPage()
    follow('/latest/input')
    follow('/latest/button#usage')
    expect(button.stop).toHaveBeenCalledOnce()
  })

  test('scrolls to a section without a reload after Back stops a page that still loads', () => {
    const button = showButtonPage()
    follow('/latest/input')
    back()
    follow('/latest/button#usage')
    expect(button.location.reload).not.toHaveBeenCalled()
    expect(button.location.hash).toBe('#usage')
  })

  test('restores the position when the reader scrolls the page that they leave with Back', () => {
    showButtonPage().scrollY = 900
    follow('/latest/input')
    const input = commit('/latest/input')
    announce()
    back()
    input.dispatchEvent(new Event('wheel'))
    const button = commit('/latest/button')
    announce()
    expect(button.scrollY).toBe(900)
  })

  test('restores the position when the page that the reader leaves loads during a version check', async () => {
    vi.stubGlobal('fetch', async () => ({ text: async () => '' }))
    vi.stubGlobal('DOMParser', class { parseFromString = () => ({ querySelector: () => ({ dataset: {} }) }) })
    showButtonPage().scrollY = 900
    await follow('/v2/button')
    commit('/v2/button')
    announce()
    back()
    frame.dispatchEvent(new Event('load'))
    await vi.runAllTimersAsync()
    const button = commit('/latest/button')
    announce()
    expect(button.scrollY).toBe(900)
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

  test('leaves the reader where they scroll right after Back', () => {
    const button = showButtonPage()
    follow('/latest/button#usage')
    button.scrollY = 900
    follow('/latest/button#code')
    back()
    button.dispatchEvent(new Event('wheel'))
    button.scrollY = 1000
    vi.runAllTimers()
    expect(button.scrollY).toBe(1000)
  })

  test('restores the position after a loaded page scrolls to its heading', () => {
    follow('/latest/button#usage')
    commit('/latest/button#usage')
    announce()
    frame.contentWindow.scrollY = 900
    follow('/latest/input')
    commit('/latest/input')
    announce()
    back()
    const button = commit('/latest/button#usage')
    announce()
    setTimeout(() => button.scrollTo({ top: 100 }), 500)
    frame.dispatchEvent(new Event('load'))
    vi.runAllTimers()
    expect(button.scrollY).toBe(900)
  })

  test('saves no position for a page that differs from the shown one only in its query', () => {
    follow('/latest/button?view=a')
    commit('/latest/button?view=a').scrollY = 900
    announce()
    follow('/latest/button?view=b')
    follow('/latest/card')
    expect(entries[2].state).toBeUndefined()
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

  test('saves the position of the first page after Back from a version that still loads', () => {
    vi.stubGlobal('fetch', () => new Promise(() => {}))
    follow('/v2/button')
    back()
    outer.scrollY = 1500
    follow('/latest/input')
    expect(entries[0].state).toEqual({ scrollY: 1500 })
  })

  test('loads a page of another version once after Back and Forward', async () => {
    const answers: (() => void)[] = []
    vi.stubGlobal('fetch', () => new Promise((resolve) => answers.push(() => resolve({ text: async () => '' }))))
    vi.stubGlobal('DOMParser', class { parseFromString = () => ({ querySelector: () => ({ dataset: {} }) }) })
    showButtonPage()
    follow('/v2/button')
    back()
    const opened = follow('/v2/button')
    requested = []
    answers.forEach((answer) => answer())
    await opened
    await Promise.resolve()
    expect(requested).toEqual(['/v2/button'])
  })

  test('opens the page in the whole tab again when a sign-in page loads twice', () => {
    showButtonPage()
    follow('/latest/input#usage')
    outer.location.replace = vi.fn()
    frame.contentDocument = null
    frame.dispatchEvent(new Event('load'))
    frame.dispatchEvent(new Event('load'))
    expect(outer.location.href).toBe(`${ORIGIN}/latest/button`)
    expect(outer.location.replace.mock.calls).toEqual(Array(2).fill([`${ORIGIN}/latest/input#usage`]))
  })

  test('changes the address before the open page loads again in the whole tab', () => {
    showButtonPage()
    outer.location.replace = vi.fn()
    follow('/latest/button')
    frame.contentDocument = null
    frame.dispatchEvent(new Event('load'))
    expect(outer.location.search).toBe('?reload')
    expect(outer.location.replace).toHaveBeenCalledWith(`${ORIGIN}/latest/button`)
  })

  test('shows the address of the open page after links that the server answers with a download', async () => {
    vi.stubGlobal('fetch', () => Promise.reject())
    outer.location.replace = vi.fn()
    showButtonPage()
    for (const url of ['/files/a.zip', '/files/b.zip']) {
      await follow(url)
      expect(outer.location.href).toBe(`${ORIGIN}/latest/button`)
      expect(outer.location.replace).toHaveBeenLastCalledWith(`${ORIGIN}${url}`)
    }
  })

  test('opens the shown page in the whole tab when it needs sign-in after Back from a download', async () => {
    vi.stubGlobal('fetch', () => Promise.reject())
    outer.location.replace = vi.fn()
    showButtonPage()
    await follow('/files/a.zip')
    back()
    frame.contentDocument = null
    frame.dispatchEvent(new Event('load'))
    expect(outer.location.replace).toHaveBeenLastCalledWith(`${ORIGIN}/latest/button`)
  })

  test('opens the shown page in the whole tab when its own link needs sign-in after a download', async () => {
    vi.stubGlobal('fetch', () => Promise.reject())
    outer.location.replace = vi.fn()
    const button = showButtonPage()
    button.navigation = new EventTarget()
    frame.askAiForwardLinks(button)
    await follow('/files/a.zip')
    button.navigation.dispatchEvent(Object.assign(new Event('navigate'), { navigationType: 'replace' }))
    frame.contentDocument = null
    frame.dispatchEvent(new Event('load'))
    expect(outer.location.replace).toHaveBeenLastCalledWith(`${ORIGIN}/latest/button`)
  })

  test('leaves the reader on a later link to another site while a version is checked', async () => {
    let answer = () => {}
    vi.stubGlobal('fetch', () => new Promise((_, reject) => (answer = reject)))
    outer.location.replace = vi.fn()
    const opened = follow('/v2/button')
    const destination = { url: 'https://example.com/', sameDocument: false }
    const event = { canIntercept: false, downloadRequest: null, navigationType: 'push', destination }
    outer.navigation.dispatchEvent(Object.assign(new Event('navigate'), event))
    answer()
    await opened
    expect(outer.location.replace).not.toHaveBeenCalled()
  })

  test('saves the position of a page whose scripts have not run', () => {
    showButtonPage()
    follow('/latest/input')
    commit('/latest/input').scrollY = 1500
    follow('/latest/card')
    expect(entries[2].state).toEqual({ scrollY: 1500 })
  })

  test('keeps a saved position that is not restored yet', () => {
    showButtonPage().scrollY = 900
    follow('/latest/input')
    commit('/latest/input')
    back()
    commit('/latest/button')
    back()
    expect(entries[1].state).toEqual({ scrollY: 900 })
  })

  test('saves no position while the page in the address still loads', () => {
    showButtonPage().scrollY = 900
    follow('/latest/input')
    follow('/latest/card')
    expect(entries[1].state).toEqual({ scrollY: 900 })
    expect(entries[2].state).toBeUndefined()
    // Two quick Back presses: the address is `/latest/button` again, but the frame has moved on
    commit('/latest/input')
    entries = entries.slice(0, 2)
    index = 1
    outer.location.href = entries[1].url
    back()
    expect(entries[1].state).toEqual({ scrollY: 900 })
  })
})

describe('Print shortcut', () => {
  const press = (keys: object) => ({ keyCode: 80, metaKey: false, ctrlKey: false, preventDefault: vi.fn(), ...keys })

  test('prints the framed page, and leaves Ctrl+P alone on a Mac', () => {
    vi.stubGlobal('navigator', { platform: 'MacIntel' })
    const page = createPage('/latest/button')
    printFramedPage(press({ ctrlKey: true }), page.document)
    expect(page.print).not.toHaveBeenCalled()
    printFramedPage(press({ metaKey: true }), page.document)
    expect(page.print).toHaveBeenCalledOnce()
  })

  test('prints the framed page on Ctrl+P, but not with Shift or Alt', () => {
    vi.stubGlobal('navigator', { platform: 'Win32' })
    const page = createPage('/latest/button')
    printFramedPage(press({ ctrlKey: true, shiftKey: true }), page.document)
    printFramedPage(press({ ctrlKey: true, altKey: true }), page.document)
    expect(page.print).not.toHaveBeenCalled()
    printFramedPage(press({ ctrlKey: true }), page.document)
    expect(page.print).toHaveBeenCalledOnce()
  })

  test('leaves the key to the browser while the frame changes pages', () => {
    vi.stubGlobal('navigator', { platform: 'Win32' })
    const event = press({ ctrlKey: true })
    printFramedPage(event, { defaultView: null })
    expect(event.preventDefault).not.toHaveBeenCalled()
  })
})
