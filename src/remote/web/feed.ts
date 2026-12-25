import { subscribe } from './connection.js';

const viewers = new Set<MessagePort>();
let unsubscribe: (() => void) | null = null;
let latest: { frame: string | null; received: number } | null = null;

/**
 * Sends one public event to all tabs on this origin.
 * @param frame The latest host event or a disconnection notice.
 * @returns Nothing.
 */
function broadcast(frame: string | null): void {
   latest = { frame, received: Date.now() };
   for (const viewer of viewers) viewer.postMessage(latest);
}

self.addEventListener('connect', (event: Event) => {
   if (!(event instanceof MessageEvent)) return;
   const port = event.ports[0];
   viewers.add(port);
   unsubscribe ??= subscribe(broadcast);
   if (latest) port.postMessage(latest);
   port.onmessage = () => {
      viewers.delete(port);
      port.close();
      if (viewers.size) return;
      unsubscribe?.();
      unsubscribe = null;
      latest = null;
   };
});
