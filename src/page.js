// The page works without any of this. It adds the bus tour behind the header,
// and opens the browser game in an overlay.
const $ = (sel) => document.querySelector(sel);

const canvas = $('#world'), startButton = $('#start'), player = $('#player');
const articles = [...document.querySelectorAll('[data-stop]')];
const nameOf = (article) => article.querySelector('h2 span').textContent;

let tour = null, loading = null;

/** What pops up in the tour when you reach a stop: the same panel as on the page, minus the extras. */
function card(article) {
  const parts = document.createDocumentFragment(), title = article.querySelector('h2').cloneNode(true);
  title.insertAdjacentHTML('beforeend', '<button type="button" data-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>');
  parts.append(title);
  for (const el of article.querySelectorAll('[data-card]')) parts.append(el.cloneNode(true));
  return parts;
}

const canRun3d = () => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
};

function load() {
  loading ??= import('./tour/index.js')
    .then(({ createTour }) => createTour(canvas, articles.map((a) => ({ id: a.dataset.stop, name: nameOf(a), card: () => card(a) }))))
    .then((t) => { tour = t; document.body.classList.add('world-ready'); return t; });
  return loading;
}

async function start(id) {
  startButton.disabled = true;
  startButton.textContent = 'Starting…';
  try {
    await load();
    if (location.hash !== '#tour') history.pushState(null, '', '#tour');
    enter(id);
  } catch (err) {
    console.error(err);
    $('#start-problem').hidden = false; // the page below still has everything
    scrollTo(0, 0);
  }
  startButton.disabled = false;
  startButton.textContent = 'Take the bus';
}

let cameFrom = 0;
function enter(id) {
  cameFrom = scrollY;
  document.body.classList.add('touring');
  for (const el of document.querySelectorAll('body > :not(.stage, dialog, script)')) el.inert = true;
  tour.start(id);
  canvas.focus({ preventScroll: true });
}

function leave() {
  if (!document.body.classList.contains('touring')) return;
  document.body.classList.remove('touring');
  for (const el of document.querySelectorAll('[inert]')) el.inert = false;
  tour.stop();
  scrollTo({ top: cameFrom, behavior: 'instant' });
}

if (canRun3d()) {
  startButton.hidden = false;
  document.body.classList.add('can-drive');
  startButton.addEventListener('click', () => start());
  for (const b of document.querySelectorAll('[data-drive]')) b.addEventListener('click', () => start(b.dataset.drive));
  // The back button leaves the tour, as people on phones will expect.
  addEventListener('popstate', () => { if (location.hash === '#tour') start(); else leave(); });
  $('#leave').addEventListener('click', () => { history.replaceState(null, '', location.pathname); leave(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !player.open && document.body.classList.contains('touring')) $('#leave').click(); });

  if (location.hash === '#tour') start();
  else if (!navigator.connection?.saveData) {
    const soon = window.requestIdleCallback ?? ((fn) => setTimeout(fn, 300));
    const begin = () => soon(() => load().catch(console.error));
    if (document.readyState === 'complete') begin(); else addEventListener('load', begin);
  }
}

// ---- Playing the Unity build ----
document.addEventListener('click', (e) => {
  const button = e.target.closest('[data-play]');
  if (!button) return;
  const frame = document.createElement('iframe');
  frame.src = button.dataset.play;
  frame.title = 'Lights, Camera, Fight!';
  frame.allow = 'autoplay; fullscreen; gamepad';
  player.querySelector('.screen').replaceChildren(frame);
  player.showModal();
  frame.focus();
  tour?.pause(true);
});
player.addEventListener('close', () => {
  player.querySelector('.screen').replaceChildren(); // unloads the game
  tour?.pause(false);
});
