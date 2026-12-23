// The page works without any of this. It adds the bus tour behind the header,
// and opens the browser game in an overlay.
const $ = (sel) => document.querySelector(sel);

const canvas = $('#world'), startButton = $('#start'), player = $('#player');
const articles = [...document.querySelectorAll('[data-stop]')];

let tour = null, loading = null;

/** What pops up in the tour when you reach a stop: a short version of the same article. */
function card(article, number) {
  const box = document.createElement('div');
  const title = document.createElement('h2'), num = document.createElement('b');
  num.textContent = number;
  title.append(num, article.dataset.name);
  box.append(title);
  for (const el of article.querySelectorAll('[data-card]')) box.append(el.cloneNode(true));
  const foot = document.createElement('div');
  foot.className = 'card-foot';
  foot.innerHTML = '<button type="button" class="link" data-next>Next stop</button><button type="button" class="link" data-close>Close</button>';
  box.append(foot);
  return box;
}

const canRun3d = () => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
};

function load() {
  loading ??= import('./tour/index.js')
    .then(({ createTour }) => createTour(canvas, articles.map((a, i) => ({ id: a.dataset.stop, name: a.dataset.name, card: () => card(a, i + 1) }))))
    .then((t) => { tour = t; document.body.classList.add('world-ready'); return t; });
  return loading;
}

async function start() {
  startButton.disabled = true;
  startButton.textContent = 'Starting the bus…';
  try {
    await load();
    if (location.hash !== '#tour') history.pushState(null, '', '#tour');
    enter();
  } catch (err) {
    console.error(err);
    $('#start-problem').hidden = false; // the page below still has everything
  }
  startButton.disabled = false;
  startButton.textContent = 'Take the bus';
}

function enter() {
  document.body.classList.add('touring');
  scrollTo(0, 0);
  for (const el of document.querySelectorAll('body > :not(.stage, dialog, script)')) el.inert = true;
  tour.start();
  canvas.focus({ preventScroll: true });
}

function leave() {
  if (!document.body.classList.contains('touring')) return;
  document.body.classList.remove('touring');
  for (const el of document.querySelectorAll('[inert]')) el.inert = false;
  tour.stop();
  startButton.focus({ preventScroll: true });
}

if (canRun3d()) {
  startButton.hidden = false;
  startButton.addEventListener('click', start);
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
