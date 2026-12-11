
(() => {
  const search = document.getElementById('search');
  const searchClear = document.getElementById('searchClear');
  const jumpTo = document.getElementById('jumpTo');
  const toolbar = document.querySelector('.toolbar');
  const entries = [...document.querySelectorAll('.entry')];
  const credits = document.getElementById('credits');
  const empty = document.getElementById('empty');
  const headings = [...document.querySelectorAll('.chapter,.region-heading')];
  const introNotes = [...document.querySelectorAll('.intro-note')];
  const normalize = value => value.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/ø/g, 'o').replace(/\s+/g, ' ').trim();
  const entryText = new Map(entries.map(el => [el, normalize(el.innerText + ' ' + (el.dataset.search || ''))]));
  const creditsText = normalize(credits.innerText + ' ' + (credits.dataset.search || ''));
  function matches(text, tokens, strictShort) {
    return tokens.every(token => {
      let index = text.indexOf(token);
      while (index !== -1) {
        const wordStart = index === 0 || !/[\p{L}\p{N}]/u.test(text[index - 1]);
        if (wordStart && (token.length >= 3 || !strictShort)) return true;
        const wordEnd = index + token.length === text.length || !/[\p{L}\p{N}]/u.test(text[index + token.length]);
        if (wordStart && wordEnd) return true;
        index = text.indexOf(token, index + 1);
      }
      return false;
    });
  }
  function visibleEntryBeforeNextHeading(el) {
    for (let node = el.nextElementSibling; node && !node.matches('.chapter,.region-heading'); node = node.nextElementSibling) {
      if (node.matches('.entry') && !node.hidden) return true;
    }
    return false;
  }
  function updateSearch(scrollToResults) {
    const tokens = normalize(search.value).split(' ').filter(Boolean);
    const active = tokens.length > 0;
    const strictShort = entries.some(el => matches(entryText.get(el), tokens, true));
    let count = 0;
    entries.forEach(el => {
      const match = matches(entryText.get(el), tokens, strictShort);
      el.hidden = !match;
      if (match) count++;
    });
    const creditMatch = matches(creditsText, tokens, strictShort);
    credits.hidden = !creditMatch;
    headings.forEach(heading => { heading.hidden = active && !visibleEntryBeforeNextHeading(heading); });
    introNotes.forEach(note => { note.hidden = active && !visibleEntryBeforeNextHeading(note); });
    empty.hidden = !active;
    empty.textContent = !active ? '' : count === 0
      ? creditMatch ? 'No entries match; matching credits are shown below.' : 'No entries match. Try fewer or shorter words.'
      : `${count} of ${entries.length} entries match`;
    searchClear.hidden = search.value.length === 0;
    updateReadingControls();
    if (scrollToResults && active) {
      const resultsTop = empty.getBoundingClientRect().top + window.scrollY;
      if (window.scrollY > resultsTop) empty.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
  }
  function clearSearch() {
    search.value = '';
    updateSearch(false);
  }
  function navigate(id) {
    if (location.hash === '#' + id) history.replaceState(null, '', location.pathname + location.search);
    location.hash = id;
  }
  function revealHiddenHashEntry() {
    const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target && target.matches('.entry') && target.hidden) {
      clearSearch();
      navigate(target.id);
    }
  }
  search.addEventListener('input', () => updateSearch(true));
  searchClear.addEventListener('click', () => {
    clearSearch();
    search.focus();
  });
  search.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (search.value) {
      e.preventDefault();
      clearSearch();
    } else {
      search.blur();
    }
  });
  jumpTo.addEventListener('change', () => {
    const id = jumpTo.value;
    if (!id) return;
    clearSearch();
    navigate(id);
    jumpTo.value = '';
  });
  window.addEventListener('hashchange', revealHiddenHashEntry);
  document.addEventListener('keydown', e => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const active = document.activeElement;
    if (active && (active.matches('input,textarea,select') || active.isContentEditable)) return;
    e.preventDefault();
    search.focus();
  });
  const entryControls = new Map();
  const backToTop = document.createElement('button');
  function makeButton(text, label) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.ui = '';
    button.textContent = text;
    button.setAttribute('aria-label', label);
    return button;
  }
  function visibleNeighbor(entry, direction) {
    const start = entries.indexOf(entry) + direction;
    for (let i = start; i >= 0 && i < entries.length; i += direction) {
      if (!entries[i].hidden) return entries[i];
    }
    return null;
  }
  function goToEntry(target) {
    if (!target) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ behavior: reduced ? 'instant' : 'smooth', block: 'start' });
    history.replaceState(null, '', '#' + target.id);
    target.querySelector('.entry-head h3').focus({ preventScroll: true });
  }
  function updateReadingControls() {
    entryControls.forEach((controls, entry) => {
      const previous = visibleNeighbor(entry, -1);
      const next = visibleNeighbor(entry, 1);
      controls.previous.hidden = !previous;
      controls.next.hidden = !next;
      controls.previous.setAttribute('aria-label', previous ? 'Previous entry: ' + previous.querySelector('.entry-head h3').textContent : 'Previous entry');
      controls.next.setAttribute('aria-label', next ? 'Next entry: ' + next.querySelector('.entry-head h3').textContent : 'Next entry');
    });
  }
  function clearPrintEntry() {
    delete document.body.dataset.printEntry;
    document.querySelectorAll('[data-print-target]').forEach(el => el.removeAttribute('data-print-target'));
  }
  function syncBackToTop() {
    backToTop.hidden = window.scrollY <= 800;
  }
  function initReadingControls() {
    entries.forEach(entry => {
      const title = entry.querySelector('.entry-head h3');
      title.tabIndex = -1;
      const row = document.createElement('div');
      row.className = 'entry-controls';
      row.dataset.ui = '';
      const previous = makeButton('← Previous', 'Previous entry');
      const next = makeButton('Next →', 'Next entry');
      const print = makeButton('Print entry', 'Print entry: ' + title.textContent);
      previous.addEventListener('click', () => goToEntry(visibleNeighbor(entry, -1)));
      next.addEventListener('click', () => goToEntry(visibleNeighbor(entry, 1)));
      print.addEventListener('click', () => {
        clearPrintEntry();
        document.body.dataset.printEntry = entry.id;
        entry.dataset.printTarget = '';
        try { window.print(); } catch { clearPrintEntry(); }
      });
      row.append(previous, next, print);
      entry.append(row);
      entryControls.set(entry, { previous, next, print });
    });
    backToTop.type = 'button';
    backToTop.className = 'back-to-top';
    backToTop.dataset.ui = '';
    backToTop.textContent = 'Top';
    backToTop.setAttribute('aria-label', 'Back to top');
    backToTop.addEventListener('click', () => {
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' });
      jumpTo.focus({ preventScroll: true });
    });
    document.body.append(backToTop);
    window.addEventListener('scroll', syncBackToTop, { passive: true });
    window.addEventListener('afterprint', clearPrintEntry);
    syncBackToTop();
  }
  initReadingControls();
  const syncToolbarHeight = () => {
    const height = toolbar.getBoundingClientRect().height;
    if (height) document.documentElement.style.setProperty('--toolbar-h', `${height}px`);
  };
  new ResizeObserver(syncToolbarHeight).observe(toolbar);
  syncToolbarHeight();
  updateSearch(false);
  revealHiddenHashEntry();

  const dialog = document.getElementById('imageViewer');
  const viewerImage = document.getElementById('viewerImage');
  const viewerFallback = document.getElementById('viewerFallback');
  const viewerCaption = document.getElementById('viewerCaption');
  const viewerStage = document.getElementById('viewerStage');
  const viewerPrevious = document.getElementById('viewerPrevious');
  const viewerNext = document.getElementById('viewerNext');
  const viewerCounter = document.getElementById('viewerCounter');
  const viewerActual = document.getElementById('viewerActual');
  const closeViewer = document.getElementById('closeViewer');
  let viewerGroup = [];
  let viewerIndex = 0;
  let actualSize = false;

  function fitViewer() {
    actualSize = false;
    viewerStage.classList.remove('is-actual');
    viewerStage.scrollTop = 0;
    viewerStage.scrollLeft = 0;
    viewerActual.setAttribute('aria-pressed', 'false');
    viewerActual.textContent = 'Actual size';
  }

  function centerActualImage() {
    if (!actualSize) return;
    viewerStage.scrollLeft = Math.max(0, (viewerStage.scrollWidth - viewerStage.clientWidth) / 2);
    viewerStage.scrollTop = Math.max(0, (viewerStage.scrollHeight - viewerStage.clientHeight) / 2);
  }

  function renderViewer() {
    const container = viewerGroup[viewerIndex];
    const img = container.querySelector('img');
    const caption = container.closest('figure').querySelector('.figure-caption');
    const failed = !img || img.naturalWidth === 0 || container.classList.contains('image-failed');
    fitViewer();
    viewerCaption.replaceChildren(...[...caption.childNodes].map(node => node.cloneNode(true)));
    viewerImage.hidden = failed;
    viewerFallback.hidden = !failed;
    viewerActual.hidden = failed;
    viewerPrevious.hidden = viewerIndex === 0;
    viewerNext.hidden = viewerIndex === viewerGroup.length - 1;
    viewerCounter.hidden = viewerGroup.length <= 1;
    viewerCounter.textContent = `${viewerIndex + 1} / ${viewerGroup.length}`;
    if (failed) {
      viewerImage.removeAttribute('src');
      viewerImage.alt = '';
    } else {
      viewerImage.src = img.currentSrc || img.src;
      viewerImage.alt = img.alt;
    }
  }

  function keepNavigationFocus(control) {
    if (!control.hidden) {
      control.focus();
    } else if (control === viewerNext && !viewerPrevious.hidden) {
      viewerPrevious.focus();
    } else if (control === viewerPrevious && !viewerNext.hidden) {
      viewerNext.focus();
    } else {
      closeViewer.focus();
    }
  }

  function navigateViewer(delta, control) {
    const nextIndex = viewerIndex + delta;
    if (nextIndex < 0 || nextIndex >= viewerGroup.length) return;
    viewerIndex = nextIndex;
    renderViewer();
    keepNavigationFocus(control);
  }

  function enlarge(container) {
    viewerGroup = [...container.closest('article.entry').querySelectorAll('.zoomable')];
    viewerIndex = viewerGroup.indexOf(container);
    renderViewer();
    dialog.showModal();
    closeViewer.focus();
  }

  viewerPrevious.addEventListener('click', () => navigateViewer(-1, viewerPrevious));
  viewerNext.addEventListener('click', () => navigateViewer(1, viewerNext));
  viewerActual.addEventListener('click', () => {
    actualSize = !actualSize;
    viewerStage.classList.toggle('is-actual', actualSize);
    viewerActual.setAttribute('aria-pressed', String(actualSize));
    viewerActual.textContent = actualSize ? 'Fit to screen' : 'Actual size';
    if (actualSize) {
      viewerStage.focus();
      requestAnimationFrame(centerActualImage);
    } else {
      viewerStage.scrollTop = 0;
      viewerStage.scrollLeft = 0;
      viewerActual.focus();
    }
  });
  viewerImage.addEventListener('load', () => requestAnimationFrame(centerActualImage));
  dialog.addEventListener('keydown', e => {
    if (actualSize) return;
    if (e.key === 'ArrowLeft' && viewerIndex > 0) {
      e.preventDefault();
      navigateViewer(-1, viewerPrevious);
    } else if (e.key === 'ArrowRight' && viewerIndex < viewerGroup.length - 1) {
      e.preventDefault();
      navigateViewer(1, viewerNext);
    }
  });
  dialog.addEventListener('close', () => {
    const container = viewerGroup[viewerIndex];
    if (!container) return;
    container.focus({ preventScroll: true });
    container.scrollIntoView({ block: 'center' });
  });
  document.querySelectorAll('.zoomable').forEach(el => {
    el.addEventListener('click', () => enlarge(el));
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); enlarge(el); }
    });
  });
  closeViewer.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
})();
