import { palette } from '../../theme/tokens.js';

/**
 * Keeps a visible, connected presentation awake and releases resources on exit.
 * @param control The browser's full-screen toggle.
 * @param signal The on-air indicator used for local HTTP playback.
 * @param notice The presentation status message.
 * @returns A listener for changes in the connection to the phone.
 */
export function projection(
   control: HTMLElement,
   signal: HTMLVideoElement,
   notice: HTMLElement
): (live: boolean) => void {
   let connected = false;
   let active = false;
   let lock: WakeLockSentinel | null = null;
   let video: MediaStream | null = null;
   let refresh = 0;
   let generation = 0;

   /**
    * Reports an unavailable browser feature.
    * @param message The user-facing guidance.
    * @returns Nothing.
    */
   function warn(message: string): void {
      notice.textContent = message;
      notice.hidden = false;
   }

   /**
    * Releases playback when the display is hidden or disconnected. Takes no input.
    * @returns Nothing.
    */
   function stopSignal(): void {
      window.clearInterval(refresh);
      video?.getTracks().forEach((track) => track.stop());
      video = null;
      signal.pause();
      signal.srcObject = null;
   }

   /**
    * Plays the live indicator locally on browsers without a screen wake lock.
    * @param session The current presentation generation.
    * @returns A promise resolved after playback starts or a warning is shown.
    */
   async function playSignal(session: number): Promise<void> {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 12;
      const context = canvas.getContext('2d');
      try {
         if (!context || !canvas.captureStream) throw new Error('Playback unavailable');
         context.fillStyle = palette.mint;
         video = canvas.captureStream(1);
         signal.srcObject = video;
         context.fillRect(0, 0, canvas.width, canvas.height);
         refresh = window.setInterval(
            () => context.fillRect(0, 0, canvas.width, canvas.height),
            1000
         );
         await signal.play();
      } catch {
         if (session !== generation) return;
         stopSignal();
         warn(
            'Para evitar el reposo, mantén la pantalla encendida desde los ajustes del dispositivo.'
         );
      }
   }

   /**
    * Requests a wake lock only for the current presentation.
    * @param session The presentation generation that requested the lock.
    * @returns A promise resolved once the display policy has been applied.
    */
   async function keepAwake(session: number): Promise<void> {
      if (!navigator.wakeLock) return playSignal(session);
      try {
         const request = await navigator.wakeLock.request('screen');
         if (session !== generation) {
            await request.release();
            return;
         }
         lock = request;
         request.addEventListener(
            'release',
            () => {
               if (session !== generation) return;
               lock = null;
               if (!document.hidden) void playSignal(session);
            },
            { once: true }
         );
      } catch {
         if (session === generation) await playSignal(session);
      }
   }

   /**
    * Synchronizes presentation mode with the visible tab. Takes no input.
    * @returns Nothing.
    */
   function update(): void {
      const full = Boolean(document.fullscreenElement);
      control.textContent = full ? 'Salir' : 'Pantalla completa';
      control.setAttribute('aria-label', full ? 'Salir de pantalla completa' : 'Pantalla completa');
      const visible = full && connected && !document.hidden;
      if (active === visible) return;
      active = visible;
      generation++;
      notice.hidden = true;
      if (active) {
         void keepAwake(generation);
      } else {
         stopSignal();
         void lock?.release();
         lock = null;
      }
   }

   control.addEventListener('click', async () => {
      notice.hidden = true;
      try {
         if (document.fullscreenElement) await document.exitFullscreen();
         else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      } catch {
         warn('Usa la opción de pantalla completa de tu navegador o pulsa F11 en la computadora.');
      }
   });
   document.addEventListener('fullscreenchange', update);
   document.addEventListener('visibilitychange', update);
   window.addEventListener('pagehide', () => {
      connected = false;
      update();
   });
   return (live) => {
      connected = live;
      update();
   };
}
