'use strict';

function toggleToc () {
  $('#viewport').toggleClass('collapsed-toc');
}

function play () {
  const audio = document.getElementById('audio');
  audio.play();
}

function copyLink (event, page) {
  let copyText;
  if (typeof event === 'string') {
    copyText = event;
    const tooltip = bootstrap.Tooltip.getOrCreateInstance(page);
    tooltip.setContent({ '.tooltip-inner': 'COPIED!' });
    tooltip.show();
  } else {
    copyText = `https://arkime.com/${page}#${event.parentNode.id}`;
  }
  // create an input to copy from
  const input = document.createElement('input');
  document.body.appendChild(input);
  input.value = copyText;
  input.select();
  document.execCommand('copy', false);
  input.remove();
}

function setupLinks () {
  // get the name of the page
  const page = window.location.pathname.split('/').pop().split('.')[0];
  const headings = document.querySelectorAll('h1, h2, h3');
  headings.forEach((heading) => {
    const span = document.createElement('span');
    span.classList.add('fa', 'fa-link', 'small', 'copy-link', 'cursor-copy', 'ml-2');
    span.setAttribute('onclick', "copyLink(this, '" + page + "')");
    heading.appendChild(span);
  });
}

function setupCodeCopy () {
  const blocks = document.querySelectorAll('pre');
  blocks.forEach((pre) => {
    if (pre.querySelector('.code-copy-btn')) { return; }
    pre.classList.add('code-copy-wrap');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'code-copy-btn';
    btn.setAttribute('aria-label', 'Copy');
    btn.title = 'Copy';
    btn.innerHTML = '<span class="fa fa-clipboard"></span>';
    btn.addEventListener('click', () => {
      const code = pre.querySelector('code') || pre;
      const text = code.innerText;
      const done = () => {
        const old = btn.innerHTML;
        btn.innerHTML = '<span class="fa fa-check"></span>';
        setTimeout(() => { btn.innerHTML = old; }, 1200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => {
          // fallback
          const ta = document.createElement('textarea');
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
          done();
        });
      } else {
        const ta = document.createElement('textarea');
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        done();
      }
    });
    pre.appendChild(btn);
  });
}

// Make tables with the table-sortable class sort by a column when its header is clicked.
// yes/?/no, number and date columns sort by value, the rest as text; empty cells stay last.
function setupSortableTables () {
  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
  const yesNo = new Map([['yes', 2], ['?', 1], ['no', 0]]);
  const numRe = /^[-+]?(\d{1,3}(,\d{3})+|\d*)(\.\d+)?%?$/;
  const dateRe = /^(\d{4}-\d{1,2}(-\d{1,2})?([ T][\d:.]+Z?)?|[a-z]{3,9}\.?( \d{1,2},?)? \d{4}|\d{1,2} [a-z]{3,9}\.? \d{4})$/i;

  function columnKind (vals) {
    vals = vals.filter((v) => v !== '');
    if (!vals.length) { return 'text'; }
    if (vals.every((v) => yesNo.has(v.toLowerCase()))) { return 'yesno'; }
    if (vals.every((v) => /\d/.test(v) && numRe.test(v))) { return 'number'; }
    if (vals.every((v) => dateRe.test(v) && !isNaN(Date.parse(v)))) { return 'date'; }
    return 'text';
  }

  function sortKey (kind, v) {
    if (v === '') { return null; }
    if (kind === 'yesno') { return yesNo.get(v.toLowerCase()); }
    if (kind === 'number') { return parseFloat(v.replace(/,/g, '')); }
    if (kind === 'date') { return Date.parse(v); }
    return v;
  }

  document.querySelectorAll('table.table-sortable').forEach((table) => {
    if (!table.tHead || !table.tHead.rows.length || table.tBodies.length !== 1) { return; }
    if (table.querySelector('.sort-btn')) { return; }
    const body = table.tBodies[0];
    const rows = Array.from(body.rows);
    const ths = Array.from(table.tHead.rows[0].cells);

    const cols = ths.map((th, c) => {
      const vals = rows.map((row) => {
        const cell = row.cells[c];
        return cell ? (cell.dataset.sort ?? cell.textContent).trim() : '';
      });
      const kind = columnKind(vals);
      return { kind, keys: vals.map((v) => sortKey(kind, v)) };
    });

    // Compare rows a and b on column c, null when either is empty
    function compare (c, a, b) {
      const { kind, keys } = cols[c];
      if (keys[a] === null || keys[b] === null) { return null; }
      return kind === 'text' ? collator.compare(keys[a], keys[b]) : keys[a] - keys[b];
    }

    let sortCol = -1;
    let sortDir = 0;

    function showSort () {
      ths.forEach((th, c) => {
        const icon = th.querySelector('.sort-icon');
        if (!icon) { return; }
        icon.classList.remove('fa-sort', 'fa-sort-asc', 'fa-sort-desc');
        if (c === sortCol) {
          th.setAttribute('aria-sort', sortDir > 0 ? 'ascending' : 'descending');
          icon.classList.add(sortDir > 0 ? 'fa-sort-asc' : 'fa-sort-desc');
        } else {
          th.removeAttribute('aria-sort');
          icon.classList.add('fa-sort');
        }
      });
    }

    function sortBy (c, dir) {
      const order = rows.map((row, i) => i).sort((a, b) => {
        const cmp = compare(c, a, b);
        if (cmp === null) {
          const aEmpty = cols[c].keys[a] === null;
          const bEmpty = cols[c].keys[b] === null;
          if (aEmpty !== bEmpty) { return aEmpty ? 1 : -1; }
          return a - b;
        }
        // Ties keep the original row order in both directions
        return cmp * dir || a - b;
      });
      order.forEach((i) => body.appendChild(rows[i]));
      sortCol = c;
      sortDir = dir;
      showSort();
    }

    // Show the column the table already comes sorted by, if any
    sortCol = cols.findIndex((col, c) => rows.every((row, i) => i === 0 || compare(c, i - 1, i) < 0));
    sortDir = 1;

    ths.forEach((th, c) => {
      if (!th.textContent.trim()) { return; }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sort-btn';
      while (th.firstChild) { btn.appendChild(th.firstChild); }
      const icon = document.createElement('span');
      icon.className = 'fa sort-icon';
      icon.setAttribute('aria-hidden', 'true');
      btn.appendChild(icon);
      th.appendChild(btn);
      // Text sorts A-Z first, yes/no, numbers and dates biggest or newest first
      btn.addEventListener('click', () => {
        sortBy(c, c === sortCol ? -sortDir : (cols[c].kind === 'text' ? 1 : -1));
      });
    });
    showSort();
  });
}

/* Marks the section being read in the wiki TOC, so a long page's nav shows where
   you are instead of sitting inert. No-op on pages without a .wiki-toc. */
function setupTocHighlight () {
  // the wiki pages build a nested list, settings and the faq a flat nav-pills
  const toc = document.querySelector('.wiki-toc, .left-nav .nav-pills-nested');
  const scroller = document.querySelector('.full-height-container');
  if (!toc || !scroller) { return; }

  const sections = Array.from(toc.querySelectorAll('a[href^="#"]')).map(function (link) {
    const href = link.getAttribute('href').slice(1);
    let id = href;
    try { id = decodeURIComponent(href); } catch (err) { /* keep the raw href */ }
    return { link: link, heading: document.getElementById(id) };
  }).filter(function (section) { return section.heading; });

  if (!sections.length) { return; }

  let active;
  let queued = false;

  function mark (link) {
    if (link === active) { return; }
    if (active) { active.classList.remove('toc-active'); }
    active = link;
    active.classList.add('toc-active');
  }

  function update () {
    queued = false;

    // The last sections can be too short to ever reach the line below, so the
    // bottom of the page means the last one however far up its heading sits.
    if (scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2) {
      for (let i = sections.length - 1; i >= 0; i--) {
        if (sections[i].link.offsetParent !== null) { mark(sections[i].link); return; }
      }
      return;
    }

    // a heading counts as current once it reaches the top of the reading pane
    const line = scroller.getBoundingClientRect().top + 80;
    let current;
    for (let i = 0; i < sections.length; i++) {
      // the settings filter hides the links it has filtered out
      if (sections[i].link.offsetParent === null) { continue; }
      if (sections[i].heading.getBoundingClientRect().top > line) { break; }
      current = sections[i];
    }
    // before the first heading reaches the line, the first section is the one
    if (!current) {
      current = sections.find(function (section) { return section.link.offsetParent !== null; });
    }
    if (current) { mark(current.link); }
  }

  // answer the click at once, rather than leaving it to where the scroll lands
  sections.forEach(function (section) {
    section.link.addEventListener('click', function () { mark(section.link); });
  });

  scroller.addEventListener('scroll', function () {
    if (queued) { return; }
    queued = true;
    window.requestAnimationFrame(update);
  }, { passive: true });

  update();
}
