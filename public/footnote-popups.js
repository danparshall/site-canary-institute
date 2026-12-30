// Shows a footnote's text in a popup beside its number.
//   Mouse: hover shows the note; a click still jumps to the bottom of the page.
//   Keyboard: focusing the number shows the note; Escape closes it.
//   Touch: the first tap shows the note; a second tap jumps.
// Without JavaScript, footnotes are ordinary links.
//
// The same file is used on canaryinstitute.ai (Astro's footnote markup) and
// unsolicitedadvice.ai (kramdown's). Each site styles .footnote-popup itself.
(function () {
  var CLOSE_DELAY_MS = 250; // time to move the pointer from the number into the popup
  var GAP_PX = 12;
  var EDGE_PX = 10;

  var popup = null;
  var openRef = null;
  var closeTimer = null;

  function noteFor(ref) {
    return document.getElementById(decodeURIComponent(ref.hash.slice(1)));
  }

  function noteContent(note) {
    var copy = note.cloneNode(true);
    copy.querySelectorAll('[data-footnote-backref], .reversefootnote').forEach(function (link) {
      var parent = link.parentElement;
      link.remove();
      if (parent !== copy && !parent.textContent.trim() && !parent.children.length) parent.remove();
    });
    copy.querySelectorAll('[id]').forEach(function (el) {
      el.removeAttribute('id');
    });
    return copy.childNodes;
  }

  function place(ref) {
    // A reference that wraps across lines has several boxes; use the first.
    var anchor = ref.getClientRects()[0];
    var origin = popup.getBoundingClientRect(); // popup starts at left: 0, top: 0
    var pageWidth = document.documentElement.clientWidth;
    var roomBelow = window.innerHeight - anchor.bottom;

    var left = anchor.left + anchor.width / 2 - origin.width / 2;
    left = Math.max(EDGE_PX, Math.min(left, pageWidth - origin.width - EDGE_PX));

    var roomNeeded = origin.height + GAP_PX + EDGE_PX;
    var top;
    if (roomBelow >= roomNeeded) {
      top = anchor.bottom + GAP_PX;
    } else if (anchor.top >= roomNeeded) {
      top = anchor.top - origin.height - GAP_PX;
    } else {
      // Too tall for either side: cover the number rather than run off screen.
      top = roomBelow > anchor.top ? window.innerHeight - origin.height - EDGE_PX : EDGE_PX;
    }

    popup.style.left = left - origin.left + 'px';
    popup.style.top = top - origin.top + 'px';
  }

  function open(ref) {
    clearTimeout(closeTimer);
    if (openRef === ref) return;
    close();
    var note = noteFor(ref);
    if (!note) return;

    popup = document.createElement('div');
    popup.className = 'footnote-popup';
    popup.setAttribute('role', 'note');
    popup.setAttribute('aria-label', 'Footnote');
    popup.append.apply(popup, noteContent(note));
    popup.addEventListener('pointerenter', function () {
      clearTimeout(closeTimer);
    });
    popup.addEventListener('pointerleave', function (event) {
      if (event.pointerType !== 'touch') closeSoon();
    });
    (ref.closest('article') || document.body).append(popup);
    openRef = ref;
    place(ref);
  }

  function close() {
    clearTimeout(closeTimer);
    if (popup) popup.remove();
    popup = null;
    openRef = null;
  }

  function closeSoon() {
    clearTimeout(closeTimer);
    closeTimer = setTimeout(close, CLOSE_DELAY_MS);
  }

  document.querySelectorAll('a[data-footnote-ref], a.footnote').forEach(function (ref) {
    var pointerType = null;

    ref.addEventListener('pointerenter', function (event) {
      if (event.pointerType !== 'touch') open(ref);
    });
    ref.addEventListener('pointerleave', function (event) {
      if (event.pointerType !== 'touch') closeSoon();
    });
    ref.addEventListener('focus', function () {
      if (ref.matches(':focus-visible')) open(ref);
    });
    ref.addEventListener('blur', closeSoon);
    ref.addEventListener('pointerdown', function (event) {
      pointerType = event.pointerType;
    });
    ref.addEventListener('click', function (event) {
      if (pointerType === 'touch' && openRef !== ref) {
        event.preventDefault();
        open(ref);
      } else {
        close();
      }
      pointerType = null;
    });
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') close();
  });
  document.addEventListener('pointerdown', function (event) {
    if (popup && !popup.contains(event.target) && !openRef.contains(event.target)) close();
  });
  window.addEventListener('resize', close);
})();
