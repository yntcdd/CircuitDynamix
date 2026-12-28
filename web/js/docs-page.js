// Documentation page: the list of contents follows the reader, and the search box keeps only the sections that match.
{
  const sections = [...document.querySelectorAll('#text section')], links = new Map([...document.querySelectorAll('#toc a')].map(a => [a.hash.slice(1), a]));
  const fold = document.querySelector('#toc details'), small = matchMedia('(max-width: 900px)'), find = document.getElementById('find');
  const fit = () => { fold.open = !small.matches; };
  small.addEventListener('change', fit); fit();
  fold.addEventListener('click', e => { if (small.matches && e.target.closest('a')) fold.open = false; });

  let last;
  const follow = () => {
    const shown = sections.filter(s => !s.hidden), atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
    const now = atEnd ? shown.at(-1) : shown.filter(s => s.getBoundingClientRect().top < 140).at(-1) ?? shown[0];
    if (now?.id === last) return;
    last = now?.id;
    links.forEach((a, id) => id === now?.id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
    // keep the marked line in sight inside the list, without moving the page
    const box = document.getElementById('toc'), a = links.get(last);
    if (a && !small.matches) { const r = a.getBoundingClientRect(), b = box.getBoundingClientRect(); if (r.top < b.top + 40 || r.bottom > b.bottom - 40) box.scrollTop += r.top - b.top - b.height / 2; }
  };
  addEventListener('scroll', follow, { passive: true }); follow();

  const plain = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
  find.addEventListener('input', () => {
    const words = plain(find.value).split(/\s+/).filter(Boolean);
    for (const s of sections) { const text = plain(s.textContent); s.hidden = !words.every(w => text.includes(w)); links.get(s.id).hidden = s.hidden; }
    for (const g of document.querySelectorAll('#toc .grp')) g.hidden = !g.querySelector('a:not([hidden])');
    for (const p of document.querySelectorAll('#text .part')) { let n = p.nextElementSibling, any = false; while (n?.matches('section')) { any ||= !n.hidden; n = n.nextElementSibling; } p.hidden = !any; }
    document.getElementById('none').hidden = sections.some(s => !s.hidden);
    follow();
  });
}
