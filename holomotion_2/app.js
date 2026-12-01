
const clips = [
  ['g1-retrieve-drink', 'Retrieving a drink', '0:19', 'gallery'],
  ['g1-carry-laundry', 'Carrying the laundry', '0:15', 'gallery'],
  ['g1-hand-over-laundry', 'Handing over the laundry', '0:14', 'gallery'],
  ['boxing_01', 'Boxing', '0:22', 'gallery-sparse'],
  ['lajitong_01', 'Waste disposal', '0:10', 'gallery-sparse'],
  ['rally_50_70', 'Table tennis', '0:20', 'gallery-sparse']
];
const player = document.querySelector('#demos #viewer video');
for (const [file, title, duration, group] of clips) {
  const tile = document.createElement('button');
  tile.className = 'tile';
  tile.type = 'button';
  tile.setAttribute('aria-pressed', String(file === 'rally_50_70'));
  tile.innerHTML = '<img alt=""><strong></strong><small></small>';
  tile.querySelector('img').src = 'assets/' + file + '.jpg?v=bgblur-20261130-1';
  tile.querySelector('strong').textContent = title;
  tile.querySelector('small').textContent = duration;
  tile.addEventListener('click', () => {
    for (const item of document.querySelectorAll('#demos .tile')) item.setAttribute('aria-pressed', String(item === tile));
    player.poster = 'assets/' + file + '.jpg?v=bgblur-20261130-1';
    player.src = 'assets/' + file + '.mp4?v=bgblur-20261130-1';
    player.setAttribute('aria-label', title);
    player.play().catch(() => {});
    if (player.getBoundingClientRect().top < 0) player.scrollIntoView({block:'center'});
  });
  document.getElementById(group).append(tile);
}

for (const controls of document.querySelectorAll('.rail-controls')) {
  const rail = document.getElementById(controls.dataset.for);
  const [previous, next] = controls.querySelectorAll('button');
  function updateControls() {
    const limit = rail.scrollWidth - rail.clientWidth;
    controls.hidden = limit <= 2;
    previous.disabled = rail.scrollLeft < 2;
    next.disabled = rail.scrollLeft >= limit - 2;
  }
  function advance(direction) {
    const stride = rail.children[1].getBoundingClientRect().left -
      rail.children[0].getBoundingClientRect().left;
    const count = Math.max(1, Math.floor(rail.clientWidth / stride));
    rail.scrollBy({left: direction * stride * count,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }
  previous.addEventListener('click', () => advance(-1));
  next.addEventListener('click', () => advance(1));
  rail.addEventListener('scroll', updateControls, {passive: true});
  new ResizeObserver(updateControls).observe(rail);
  updateControls();

  // Touch and trackpads use native scrolling. Add grab-and-drag for a mouse.
  let origin = null;
  let dragged = false;
  rail.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    dragged = false;
    if (rail.scrollWidth > rail.clientWidth) origin = {x: e.clientX, left: rail.scrollLeft};
  });
  rail.addEventListener('pointermove', e => {
    if (!origin || e.buttons !== 1) { origin = null; return; }
    const dx = e.clientX - origin.x;
    if (!dragged && Math.abs(dx) < 5) return;
    if (!dragged) {
      rail.setPointerCapture(e.pointerId);
      rail.classList.add('is-dragging');
      dragged = true;
    }
    rail.scrollLeft = origin.left - dx;
  });
  function endDrag() {
    origin = null;
    rail.classList.remove('is-dragging');
  }
  rail.addEventListener('pointerup', endDrag);
  rail.addEventListener('pointercancel', endDrag);
  rail.addEventListener('click', e => {
    if (dragged && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
      dragged = false;
    }
  }, true);
}




(() => {
  const tabs = [...document.querySelectorAll('[data-schedule]')];
  function activate(mode, moveFocus = false) {
    for (const tab of tabs) {
      const selected = tab.dataset.schedule === mode;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
      if (selected && moveFocus) tab.focus();
    }
    document.getElementById('global-error-value').textContent = mode === 'fixed' ? '6.12' : '6.28';
    document.getElementById('arrival-rate-value').textContent = mode === 'fixed' ? '99.65%' : '99.64%';
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => activate(tab.dataset.schedule));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const mode = event.key === 'Home' ? 'fixed' : event.key === 'End' ? 'mixed' :
        tab.dataset.schedule === 'fixed' ? 'mixed' : 'fixed';
      activate(mode, true);
    });
  }
})();


