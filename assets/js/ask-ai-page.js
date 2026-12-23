/*
  Keeps the document that holds the Ask AI chat loaded while the reader moves between docs pages.

  Once the chat has loaded, later pages open in a same-origin frame that fills the window under the widget. The
  first document's history holds every address, and the frame only ever replaces its page. A page that can't take
  part, such as one without the widget or a sign-in page, opens in the whole tab.
  A browser without the Navigation API loads every page in the whole tab.
*/

const FRAME_ID = 'ask-ai-page';
const PAGE_READY = 'ask-ai-page-ready';
const SCROLL_KEY = 'sn.askAi.pageScroll';
const OPEN_URL = 'ask-ai-open-url';

export function isFramedPage() {
  return window.frameElement?.id === FRAME_ID;
}

export function announceFramedPage() {
  window.frameElement.dispatchEvent(new Event(PAGE_READY));
}

// Safari can have no current entry after Back from another site. Its Navigation API then changes no page
export function openUrl(url) {
  if (window.navigation?.currentEntry) {
    window.navigation.navigate(url, { info: OPEN_URL });
  } else {
    window.location.assign(url);
  }
}

// Printed from the first document, the framed page can lose half a line of text at a page break
export function printFramedPage(event, pageDocument) {
  // Null while the frame changes pages
  const page = pageDocument.defaultView;
  // On a Mac, Control+P moves the cursor up, and Cmd+P prints
  // `event.key` is `P` with Caps Lock on and `з` on a Russian keyboard, so the key code is compared
  const hasModifier = /Mac/.test(navigator.platform) ? event.metaKey : event.ctrlKey;
  const isPrintKey = event.keyCode === 80 && !event.shiftKey && !event.altKey && hasModifier;
  if (page && page !== window && isPrintKey) {
    event.preventDefault();
    page.print();
  }
}

// Whether the frame opens the page of a `navigate` event on the first document
export function opensInFrame(event, { currentUrl, hasFrame, isChatLoaded }) {
  const { destination, navigationType } = event;
  if (!event.canIntercept || event.downloadRequest !== null || event.formData) {
    return false;
  }
  if (event.hashChange) {
    return hasFrame && navigationType === 'push';
  }
  // A page chip for the section that is already in the address scrolls to it again
  if (destination.sameDocument && event.info === OPEN_URL) {
    return hasFrame;
  }
  return (
    isChatLoaded &&
    !destination.sameDocument &&
    // A page chip for the open page is a `replace`
    (navigationType === 'push' || (navigationType === 'replace' && destination.url === currentUrl)) &&
    // Redirects to another design system, which has its own chat
    !new URL(destination.url).pathname.includes('/ds-switch/')
  );
}

const getPath = ({ pathname, search }) => pathname + search;

// `latest` in `/latest/components/button-1a2b3c`
const getVersion = (path) => path.split(/[/?]/)[1];

/*
  `onPage` gets the window of each page that the frame shows.
*/
export function initPageFrame({ widget, isChatLoaded, onPage }) {
  const { navigation } = window;
  // Chrome 102 to 104 have `navigation` without `intercept`
  if (!window.NavigateEvent?.prototype.intercept) {
    return;
  }

  let frame = null;
  let shownDocument = null;
  let shownPath = getPath(window.location);
  // Differs from `shownPath` while the frame loads a page
  let openPath = shownPath;
  let isReadingVersion = false;
  let wholeTabUrl;
  let openCount = 0;
  // The page that the reader has just left. It can still be loading until the next one arrives
  let leftDocument;
  let scrollYToRestore;
  // Kept after `scrollYToRestore` is cleared, because `functionality.js` scrolls to a heading in a tab after a delay
  let returnScrollY;
  let restoreTimer;

  function saveScrollY(isOpening) {
    // Undefined for a page of another site
    const page = shownDocument ? frame.contentDocument?.defaultView : window;
    const path = shownDocument ? page?.location.pathname : shownPath.split('?')[0];
    const isLoading = openPath !== shownPath && (!shownDocument || isShownPageOpen());
    // While a page loads, the address is already that page's
    if (!isLoading && path === window.location.pathname) {
      const scrollY = scrollYToRestore ?? page.scrollY;
      navigation.updateCurrentEntry({ state: { scrollY } });
      if (frame || isOpening) {
        saveForPlainPage(scrollY);
      }
    }
  }

  function saveForPlainPage(scrollY) {
    try {
      window.sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ href: window.location.href, scrollY }));
    } catch {
      // The browser blocks storage
    }
  }

  function restoreScrollY() {
    if (scrollYToRestore === undefined) {
      return;
    }
    const page = frame.contentWindow;
    page.scrollTo({ top: scrollYToRestore, behavior: 'instant' });
    // A page that is still too short is scrolled again once its images have loaded
    if (page.scrollY + 1 >= scrollYToRestore) {
      scrollYToRestore = undefined;
    }
  }

  function restoreAfterHeading(delay) {
    if (window.location.hash) {
      restoreTimer = setTimeout(() => {
        scrollYToRestore = returnScrollY;
        restoreScrollY();
      }, delay);
    }
  }

  function setScrollYToRestore(scrollY) {
    clearTimeout(restoreTimer);
    scrollYToRestore = scrollY;
    returnScrollY = scrollY;
  }

  // After a reload, or Back from a page in the whole tab, the browser loads the address as a plain page and restores
  // the scroll position of the document that held the chat, which is not the framed page's
  function keepScrollYForPlainPage() {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(SCROLL_KEY));
      if (saved?.href === window.location.href) {
        window.sessionStorage.removeItem(SCROLL_KEY);
        if (window.performance.getEntriesByType('navigation')[0].type !== 'navigate') {
          window.history.scrollRestoration = 'manual';
          window.addEventListener('load', () => {
            window.scrollTo({ top: saved.scrollY, behavior: 'instant' });
            // The browser restores its own position after `load`
            setTimeout(() => {
              window.history.scrollRestoration = 'auto';
            }, 100);
          });
        }
      }
    } catch {
      // The browser blocks storage
    }
    window.addEventListener('pagehide', () => {
      const page = shownDocument?.defaultView;
      if (page?.location.href === window.location.href) {
        saveForPlainPage(page.scrollY);
      }
    });
  }

  function changeAddress(url) {
    if (navigation.currentEntry) {
      // Not `history.replaceState`, because trackers count a page on it
      navigation.navigate(url, { history: 'replace', info: FRAME_ID });
    } else {
      window.history.replaceState(null, '', url);
    }
  }

  function openWholeTab() {
    // A sign-in page can load twice in the frame, and the address is changed by then
    if (!wholeTabUrl) {
      wholeTabUrl = window.location.href;
      // `replace` with the address of the tab would open in the frame again, or only scroll to the hash.
      // After a download the tab stays on the shown page
      changeAddress(getPath(window.location) === shownPath ? '?reload' : shownPath);
    }
    window.location.replace(wholeTabUrl);
  }

  function clearFirstPage() {
    for (const element of [...document.body.children]) {
      if (element !== widget && element !== frame) {
        element.remove();
      }
    }
    // The search that these keys open was removed with the first page
    window.hotkeys?.unbind();
    // The framed page has its own Google Analytics
    for (const entry of window.dataLayer ?? []) {
      if (entry[0] === 'config') {
        window[`ga-disable-${entry[1]}`] = true;
      }
    }
  }

  function showFramedPage() {
    const page = frame.contentWindow;
    if (isReadingVersion || page.document === leftDocument) {
      return;
    }
    if (!shownDocument) {
      clearFirstPage();
      frame.classList.add('is-shown');
    }
    shownDocument = page.document;
    shownPath = getPath(page.location);
    openPath = shownPath;
    document.title = shownDocument.title;
    frame.title = shownDocument.title;
    if (page.location.href !== window.location.href) {
      changeAddress(page.location.href);
    }
    restoreScrollY();
    for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown']) {
      page.addEventListener(type, () => {
        // While Back loads a page, the reader still scrolls the page that they leave
        if (openPath === shownPath) {
          setScrollYToRestore(undefined);
        }
      });
    }
    if (!widget.contains(document.activeElement)) {
      page.focus();
    }

    const search = shownDocument.querySelector('.SNSearch');
    frame.classList.remove('is-searching');
    new page.MutationObserver(() => {
      frame.classList.toggle('is-searching', search.classList.contains('active'));
    }).observe(search, { attributeFilter: ['class'] });
    onPage(page);
  }

  // `page_head.pr` calls this function, so that links work while the page's scripts still load
  function forwardLinks(page) {
    page.navigation.addEventListener('navigate', (event) => {
      // The page's own link loads it again with no call of `open`
      wholeTabUrl = undefined;
      if (
        event.navigationType === 'push' &&
        event.downloadRequest === null &&
        !event.formData &&
        (event.hashChange || !event.destination.sameDocument)
      ) {
        event.preventDefault();
        openUrl(event.destination.url);
      }
    });
    // The answer to a posted form opens in the whole tab
    page.addEventListener('submit', ({ target: form }) => {
      form.target ||= '_top';
    });
  }

  // Another version can come from an exporter whose pages can't open in the frame. Trying such a page there first
  // would count it twice in Google Analytics. So the version's index page is checked: the exporter that published
  // the version wrote it too, and Supernova counts no visit to an index page
  async function canOpenVersion(version) {
    try {
      const html = await (await fetch(`/${version}`, { headers: { Accept: 'text/html' } })).text();
      const mark = new DOMParser().parseFromString(html, 'text/html').querySelector('[data-opens-in-frame]');
      return mark?.dataset.designSystemId === widget.dataset.designSystemId;
    } catch {
      // Sign-in is on another site
      return false;
    }
  }

  // False once the frame has moved to its next page, which can still load
  const isShownPageOpen = () => shownDocument !== null && frame.contentDocument === shownDocument;

  // Another page can still be loading when the reader goes back to the shown page or to a section of it
  function stopLoading() {
    if (openPath !== shownPath) {
      openPath = shownPath;
      leftDocument = undefined;
      wholeTabUrl = undefined;
      isReadingVersion = false;
      openCount++;
      frame?.contentWindow.stop();
    }
  }

  async function open(url) {
    wholeTabUrl = undefined;
    const path = getPath(new URL(url));
    if (path === shownPath && isShownPageOpen()) {
      stopLoading();
    }
    openPath = path;
    const count = ++openCount;
    const version = getVersion(openPath);
    isReadingVersion = version !== getVersion(shownPath);
    if (isReadingVersion) {
      const canOpen = await canOpenVersion(version);
      if (count !== openCount) {
        // The reader has moved on
        return;
      }
      isReadingVersion = false;
      if (!canOpen) {
        openWholeTab();
        return;
      }
    }
    if (frame) {
      const framed = frame.contentDocument;
      const isSamePage = framed !== null && getPath(framed.location) === openPath;
      if (framed && !isSamePage) {
        leftDocument = framed;
      }
      const isOpenAlready = framed?.location.href === url;
      frame.contentWindow.location.replace(url);
      if (isSamePage && framed === leftDocument && url.includes('#')) {
        // The hash alone would keep the page that the reader left, and the page that still loads
        frame.contentWindow.location.reload();
      }
      if (isOpenAlready) {
        // The browser sends no event when the hash stays the same. `functionality.js` needs one to open the tab that
        // holds the heading
        framed.defaultView.dispatchEvent(new Event('hashchange'));
      }
      return;
    }
    frame = document.createElement('iframe');
    frame.id = FRAME_ID;
    frame.className = 'ask-ai-page';
    frame.src = url;
    frame.askAiForwardLinks = forwardLinks;
    frame.addEventListener(PAGE_READY, showFramedPage);
    frame.addEventListener('load', () => {
      // Null for a page of another site, such as sign-in
      const loaded = frame.contentDocument;
      if (loaded && loaded === shownDocument) {
        // The page that the reader leaves can finish loading while another version is checked
        if (openPath === shownPath) {
          restoreScrollY();
          restoreAfterHeading(550);
        }
      } else if (!isReadingVersion && loaded !== leftDocument && !loaded?.querySelector('[data-opens-in-frame]')) {
        openWholeTab();
      }
    });
    document.body.append(frame);
  }

  keepScrollYForPlainPage();

  navigation.addEventListener('navigate', (event) => {
    if (event.info === FRAME_ID) {
      event.intercept({ focusReset: 'manual', scroll: 'manual' });
      return;
    }
    if (!navigation.currentEntry) {
      return;
    }
    const isOpening = opensInFrame(event, {
      currentUrl: window.location.href,
      hasFrame: frame !== null,
      isChatLoaded: isChatLoaded(),
    });
    saveScrollY(isOpening);
    if (isOpening) {
      setScrollYToRestore(undefined);
      event.intercept({
        focusReset: 'manual',
        scroll: 'manual',
        handler: () => open(event.destination.url),
      });
    } else if (!event.destination.sameDocument && event.downloadRequest === null) {
      // The tab leaves, so a version that is still checked must not open
      openCount++;
    }
  });

  // Back and Forward between the entries of the first document change only its address, so this function opens the
  // page. After a reload, that can happen before there is a frame.
  // `page_head.pr` calls this function before customers' scripts get the event
  window.askAiOnPopstate = (event) => {
    const { href, pathname } = window.location;
    if (!frame && pathname === shownPath.split('?')[0]) {
      stopLoading();
      return;
    }
    // Trackers of the first page count a page view on this event
    event.stopImmediatePropagation();
    setScrollYToRestore(navigation.currentEntry?.getState()?.scrollY);
    if (isShownPageOpen() && getPath(window.location) === shownPath) {
      const page = frame.contentWindow;
      stopLoading();
      const isNewHash = page.location.hash !== window.location.hash;
      page.history.replaceState(null, '', href);
      restoreScrollY();
      if (isNewHash) {
        // `functionality.js` opens the tab that holds the heading
        page.dispatchEvent(new Event('hashchange'));
        restoreAfterHeading(300);
      }
    } else {
      open(href);
    }
  };

  window.addEventListener('beforeprint', () => {
    if (shownDocument) {
      // Paper is narrower than the window, so the page is measured at about the width of a portrait sheet
      frame.style.width = '700px';
      frame.style.height = `${shownDocument.documentElement.scrollHeight}px`;
      frame.style.removeProperty('width');
    }
  });
  window.addEventListener('afterprint', () => {
    frame?.style.removeProperty('height');
  });
}
