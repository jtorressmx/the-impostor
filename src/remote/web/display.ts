import { palette, radius, space } from '../../theme/tokens.js';
import { subscribe } from './connection.js';
import { projection } from './projection.js';
import type { PublicPlayer, PublicScreen } from './types.js';

type Update = { now: number; view: PublicScreen };
const labels: Record<PublicPlayer['status'], string> = {
   playing: '',
   selected: 'En la mira',
   out: 'Expulsado',
   absent: 'Ausente',
   ready: 'Listo',
   waiting: 'En espera',
   turn: 'Tu turno',
   safe: 'A salvo',
   impostor: 'Impostor',
   civil: 'Civil',
};

/**
 * Reads a required part of the display.
 * @param id The unique element identifier.
 * @returns The matching HTML element.
 */
function element(id: string): HTMLElement {
   const item = document.getElementById(id);
   if (!item) throw new Error('Missing display element');
   return item;
}

/**
 * Creates a text-only element for game data.
 * @param tag The element type.
 * @param text The public text.
 * @returns The populated element.
 */
function line(tag: string, text: string): HTMLElement {
   const item = document.createElement(tag);
   item.textContent = text;
   return item;
}

/**
 * Checks an incoming JSON object.
 * @param value The decoded value.
 * @returns Whether the value has accessible named fields.
 */
function record(value: unknown): value is Record<string, unknown> {
   return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Validates the public event before using it in the browser.
 * @param data A decoded server event.
 * @returns Whether the event is a complete display update.
 */
function valid(data: unknown): data is Update {
   if (!record(data) || typeof data.now !== 'number' || !record(data.view)) return false;
   const v = data.view;
   return (
      typeof v.phase === 'string' &&
      [
         'lobby',
         'packages',
         'ranking',
         'reveal',
         'absence',
         'paused',
         'ready',
         'countdown',
         'expulsion',
         'debate',
         'vote',
         'poll',
         'podium',
         'result',
      ].includes(v.phase) &&
      typeof v.round === 'string' &&
      typeof v.title === 'string' &&
      typeof v.subtitle === 'string' &&
      (v.artwork === null ||
         v.artwork === 'portada' ||
         v.artwork === 'turno' ||
         v.artwork === 'civiles_ganan' ||
         v.artwork === 'impostores_ganan') &&
      (v.until === null || typeof v.until === 'number') &&
      Array.isArray(v.packages) &&
      v.packages.every((name: unknown) => typeof name === 'string') &&
      Array.isArray(v.players) &&
      v.players.every(
         (p: unknown) =>
            record(p) &&
            typeof p.name === 'string' &&
            (p.detail === undefined || typeof p.detail === 'string') &&
            typeof p.status === 'string' &&
            Object.hasOwn(labels, p.status)
      ) &&
      Array.isArray(v.standings) &&
      v.standings.every(
         (p: unknown) => record(p) && typeof p.name === 'string' && typeof p.points === 'number'
      ) &&
      Array.isArray(v.settings) &&
      v.settings.every(
         (p: unknown) => record(p) && typeof p.label === 'string' && typeof p.value === 'string'
      )
   );
}

const clock = element('clock');
const stage = element('stage');
const screen = element('screen');
const loading = element('loading');
const progress = element('progress');
let deadline: number | null = null;
let lastFrame = '';
let countdown = false;
const signal = element('signal');
if (!(signal instanceof HTMLVideoElement)) throw new Error('Missing live signal');
const setLive = projection(element('fullscreen'), signal, element('notice'));

/**
 * Updates the clock using elapsed browser time since the last host event. Takes no input.
 * @returns Nothing.
 */
function tick(): void {
   if (deadline === null) return;
   const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
   const value = countdown
      ? String(seconds || 1)
      : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
   if (clock.textContent === value) return;
   clock.textContent = value;
   clock.classList.toggle('urgent', !countdown && seconds <= 10);
   if (countdown && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      clock.animate(
         [
            { opacity: 0, transform: 'scale(.65)' },
            { opacity: 1, transform: 'scale(1.04)', offset: 0.72 },
            { transform: 'scale(1)' },
         ],
         { duration: 430, easing: 'ease-out' }
      );
   }
}

/**
 * Displays the public roster and the podium or full ranking.
 * @param view The verified public screen.
 * @returns Nothing.
 */
function roster(view: PublicScreen): void {
   const players = element('players');
   const ranking = element('ranking');
   const poll = element('poll-heading');
   poll.hidden = view.phase !== 'poll' || !view.players.length;
   poll.textContent = 'Más votados';
   const table = view.phase === 'ranking';
   players.hidden = table || !view.players.length;
   const large = view.players.length > 8;
   players.classList.toggle('many', large);
   stage.classList.toggle('with-podium', large && view.standings.length > 0);
   players.replaceChildren();
   for (const player of view.players) {
      const tile = document.createElement('div');
      tile.className = player.status;
      tile.append(line('strong', player.name));
      const label = labels[player.status];
      if (label)
         tile.append(
            line(
               'span',
               view.phase === 'podium' && player.status !== 'safe' ? 'Expulsión · ' + label : label
            )
         );
      if (player.detail) tile.append(line('span', player.detail));
      players.append(tile);
   }
   if (view.phase === 'podium') {
      const latest = players.lastElementChild;
      if (latest && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
         latest.animate(
            [
               { opacity: 0, transform: 'translateY(24px)' },
               { opacity: 1, transform: 'translateY(0)' },
            ],
            { duration: 400, easing: 'ease-out' }
         );
      }
      while (players.childElementCount < 3) {
         const tile = line('div', '?');
         tile.className = 'unknown';
         players.append(tile);
      }
      players.children[0].classList.add('left-step');
      players.children[1].classList.add('right-step');
      players.lastElementChild?.classList.add('center-step');
   }
   const rows = view.standings;
   ranking.hidden = !table && !rows.length;
   ranking.replaceChildren();
   if (table && !rows.length) ranking.append(line('p', 'Aún no hay partidas registradas'));
   rows.forEach(({ name, points }, index) => {
      const row = document.createElement('div');
      row.append(
         line('span', String(index + 1) + 'º'),
         line('strong', name),
         line('b', points + (points === 1 ? ' punto' : ' puntos'))
      );
      ranking.append(row);
   });
   element('group').hidden = players.hidden && ranking.hidden && poll.hidden;
}

/**
 * Shows the configured rules and enabled packages.
 * @param view The verified public screen.
 * @returns Nothing.
 */
function settings(view: PublicScreen): void {
   const enabled = view.settings.length > 0 && view.phase !== 'ranking';
   element('config').hidden = !enabled;
   if (!enabled) return;
   const rules = element('settings');
   rules.replaceChildren();
   for (const { label, value } of view.settings) {
      const rule = document.createElement('div');
      rule.append(line('dt', label), line('dd', value));
      rules.append(rule);
   }
   const packs = element('packages');
   packs.replaceChildren(
      line('strong', 'Paquetes '),
      view.packages.join(' · ') || 'Ninguno seleccionado'
   );
}

/**
 * Applies one public screen without replaying its entrance on heartbeats.
 * @param update The host timestamp and public view.
 * @param update.now The host time at transmission.
 * @param update.view The public content and clock deadline.
 * @returns Nothing.
 */
function render({ now, view }: Update): void {
   const frame = JSON.stringify(view);
   loading.hidden = true;
   screen.hidden = false;
   setLive(true);
   deadline = view.until === null ? null : performance.now() + (view.until - now);
   countdown = view.phase === 'ready' || view.phase === 'countdown';
   clock.hidden = deadline === null;
   tick();
   if (lastFrame === frame) return;
   lastFrame = frame;
   const changed = screen.dataset.phase !== view.phase;
   screen.dataset.phase = view.phase;
   element('round').textContent = view.round;
   element('title').textContent = view.title;
   element('subtitle').textContent = view.subtitle;
   const art = element('art');
   art.hidden = !view.artwork;
   if (view.artwork && art.getAttribute('src') !== view.artwork + '.webp')
      art.setAttribute('src', view.artwork + '.webp');
   settings(view);
   roster(view);
   if (changed && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      stage.animate(
         [
            { opacity: 0.55, transform: 'translateY(16px)' },
            { opacity: 1, transform: 'translateY(0)' },
         ],
         { duration: 350, easing: 'ease-out' }
      );
   }
}

/**
 * Replaces a stale screen while the phone is unavailable. Takes no input.
 * @returns Nothing.
 */
function disconnected(): void {
   setLive(false);
   deadline = null;
   screen.hidden = true;
   loading.hidden = false;
   progress.hidden = true;
   element('message').textContent =
      'Sin conexión. Comprueba que la vista siga activa en el celular.';
}

/**
 * Validates a public event and compensates for the age of a shared snapshot.
 * @param frame The host JSON or a notice of disconnection.
 * @param age The time in milliseconds since the worker received the event.
 * @returns Nothing.
 */
function receive(frame: string | null, age = 0): void {
   if (frame === null) return disconnected();
   let data: unknown;
   try {
      data = JSON.parse(frame);
   } catch {
      return disconnected();
   }
   if (!valid(data)) return disconnected();
   render({ now: data.now + Math.max(0, age), view: data.view });
}

let unsubscribe: (() => void) | null = null;

/**
 * Shares a single connection across compatible tabs. Takes no input.
 * @returns Nothing.
 */
function connect(): void {
   if (unsubscribe) return;
   try {
      const worker = new SharedWorker('remote/web/feed.js', { type: 'module' });
      /**
       * Detaches this tab without interrupting the other viewers. Takes no input.
       * @returns Nothing.
       */
      function close(): void {
         worker.port.postMessage('close');
         worker.port.close();
      }
      worker.port.onmessage = (event: MessageEvent<unknown>) => {
         const data = event.data;
         if (
            record(data) &&
            typeof data.received === 'number' &&
            (data.frame === null || typeof data.frame === 'string')
         ) {
            receive(data.frame, Date.now() - data.received);
         }
      };
      worker.onerror = (error) => {
         error.preventDefault();
         if (unsubscribe !== close) return;
         close();
         unsubscribe = subscribe(receive);
      };
      unsubscribe = close;
   } catch {
      unsubscribe = subscribe(receive);
   }
}

window.addEventListener('pagehide', () => {
   unsubscribe?.();
   unsubscribe = null;
});
window.addEventListener('pageshow', (event) => {
   if (event.persisted) connect();
});

/**
 * Loads the phone's illustrations and typefaces before joining the live screen. Takes no input.
 * @returns A promise that resolves after the initial load or a retry notice.
 */
async function start(): Promise<void> {
   let loaded = 0;
   const resources: Promise<unknown>[] = [
      'ciudad',
      'portada',
      'turno',
      'impostor',
      'civiles_ganan',
      'impostores_ganan',
   ].map((name) => {
      const image = new Image();
      image.src = name + '.webp';
      return image.decode();
   });
   resources.push(
      document.fonts.load('800 1em Bricolage'),
      document.fonts.load('500 1em Bricolage'),
      document.fonts.load('700 1em JetBrains')
   );
   try {
      await Promise.all(
         resources.map(async (resource) => {
            await resource;
            loaded++;
            progress.setAttribute('value', String(loaded));
         })
      );
   } catch {
      element('message').textContent = 'Esperando los recursos del celular…';
      window.setTimeout(start, 3500);
      return;
   }
   element('message').textContent = 'Conectando con la partida…';
   connect();
}
const theme = document.documentElement.style;
for (const [key, value] of Object.entries(palette)) theme.setProperty('--' + key, value);
for (const [key, value] of Object.entries(space)) theme.setProperty('--space-' + key, value + 'px');
for (const [key, value] of Object.entries(radius))
   theme.setProperty('--radius-' + key, value + 'px');
window.setInterval(tick, 100);
void start();
