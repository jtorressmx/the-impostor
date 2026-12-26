import { requireOptionalNativeModule, type EventSubscription } from 'expo';
import {
   createContext,
   useCallback,
   useContext,
   useEffect,
   useEffectEvent,
   useState,
   type ReactElement,
   type ReactNode,
} from 'react';
import { Alert, AppState, Platform, StyleSheet } from 'react-native';

import type { GameState, Match } from '../game/types';
import { ThemeText } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, IconAction, layout, Sheet } from '../ui/components';
import { EyeIcon } from '../ui/icons/UiIcons';
import { color } from '../ui/theme';
import { publicScreen, type DisplayDetail } from './publicScreen';

interface DisplayServer {
   readonly port: number;
   addListener: (event: 'onDisconnected', listener: () => void) => EventSubscription;
   start: (initial: string) => Promise<string | null>;
   publish: (frame: string) => void;
   stop: () => void;
   setBackgroundPlay: (enabled: boolean) => boolean;
}

const server =
   Platform.OS === 'android' ? requireOptionalNativeModule<DisplayServer>('RemoteView') : null;
type Session = { url: string | null; busy: boolean; error: string | null };
const inactive: Session = { url: null, busy: false, error: null };
const SessionContext = createContext<(Session & { toggle: () => void }) | null>(null);
const DetailContext = createContext<((detail: DisplayDetail | null) => void) | null>(null);

/**
 * Publishes transient public information while its screen is mounted.
 * @param detail The current selection or countdown.
 * @param detail.kind The type of screen detail.
 * @param detail.value The visible selection or deadline.
 * @returns Nothing.
 */
export function useDisplayDetail(detail: DisplayDetail): void {
   const report = useContext(DetailContext);
   const publish = useEffectEvent(() => report?.(detail));
   useEffect(() => {
      if (!report) return;
      publish();
      return () => report(null);
   }, [detail.kind, detail.value, report]);
}

/**
 * Keeps a single optional display session across game screens.
 * @param props The local session and phone interface.
 * @param props.state The private session used to derive public frames.
 * @param props.children The interactive phone screens.
 * @returns The game with remote display controls.
 */
export function RemoteViewProvider({
   state,
   children,
}: {
   state: GameState;
   children: ReactNode;
}): ReactElement {
   const [session, setSession] = useState<Session>(inactive);
   const [detail, setDetail] = useState<{ owner: Match | null; info: DisplayDetail | null } | null>(
      null
   );
   const owner = state.match;
   const background = state.data.setup.backgroundPlay && !!owner && owner.phase.kind !== 'result';
   const paused = state.suspendedAt !== null;
   useEffect(() => {
      if (!server) return;
      if (!background) {
         server.setBackgroundPlay(false);
         return;
      }
      if (paused || AppState.currentState === 'background') return;
      if (!server.setBackgroundPlay(true)) {
         Alert.alert(
            'Segundo plano no disponible',
            'Comprueba las notificaciones de Impostor en Android. El guardado automático sigue activo.'
         );
      }
   }, [background, paused]);
   const report = useCallback((info: DisplayDetail | null) => setDetail({ owner, info }), [owner]);
   const visible = detail?.owner === owner ? detail.info : null;
   useEffect(() => {
      if (!server) return;
      const subscription = server.addListener('onDisconnected', () => {
         setSession({
            ...inactive,
            error: 'Cambió la conexión Wi-Fi. Activa la vista de nuevo y comprueba la dirección.',
         });
      });
      return () => {
         subscription.remove();
         server.stop();
      };
   }, []);
   useEffect(() => {
      if (session.url) server?.publish(JSON.stringify(publicScreen(state, visible)));
   }, [session.url, state, visible]);

   /**
    * Starts or stops the optional Wi-Fi display. Takes no input.
    * @returns A promise that settles after the phone updates its connection status.
    */
   async function toggle(): Promise<void> {
      if (!server || session.busy) return;
      if (session.url) {
         server.stop();
         setSession(inactive);
         return;
      }
      setSession({ ...inactive, busy: true });
      try {
         const url = await server.start(JSON.stringify(publicScreen(state, visible)));
         setSession(
            url
               ? { ...inactive, url }
               : {
                    ...inactive,
                    error: 'Conecta el celular a una red Wi-Fi privada e inténtalo de nuevo.',
                 }
         );
      } catch (error) {
         const portUnavailable =
            error instanceof Error &&
            'code' in error &&
            error.code === 'ERR_REMOTE_PORT_UNAVAILABLE';
         setSession({
            ...inactive,
            error: portUnavailable
               ? `El puerto ${server.port} no está disponible. Cierra la aplicación que lo usa e inténtalo de nuevo.`
               : 'No se pudo iniciar la vista remota. Vuelve a intentarlo.',
         });
      }
   }

   return (
      <SessionContext.Provider value={{ ...session, toggle }}>
         <DetailContext.Provider value={session.url ? report : null}>
            {children}
         </DetailContext.Provider>
      </SessionContext.Provider>
   );
}

/**
 * Shows the optional display controls in supported Android builds.
 * @param props The shortcut appearance.
 * @param props.large Whether to match the wide menu shortcuts.
 * @returns The home action and connection sheet, or nothing without native support.
 */
export function RemoteViewButton({ large }: { large?: boolean }): ReactElement | null {
   const session = useContext(SessionContext);
   const [open, setOpen] = useState(false);
   if (!server || !session) return null;
   const { url, error, busy, toggle } = session;
   return (
      <>
         <IconAction
            label={url ? 'Vista remota en vivo' : 'Vista remota'}
            icon={EyeIcon}
            ink={url ? color.success : color.text}
            framed
            large={large}
            onPress={() => setOpen(true)}
         />
         {open ? (
            <Sheet title="Vista remota" onClose={() => setOpen(false)}>
               <ThemeText style={layout.muted}>
                  {url
                     ? 'Abre la misma dirección en todas las pantallas conectadas a tu red Wi-Fi.'
                     : 'Muestra la partida en una laptop o televisión. Usa una red Wi-Fi de confianza. Solo este celular controla el juego.'}
               </ThemeText>
               {url ? (
                  <>
                     <ThemeText selectable face="mono600" style={styles.address}>
                        {url}
                     </ThemeText>
                     <ThemeText style={layout.muted}>
                        Cualquiera en esa red con la dirección puede ver nombres y votaciones. Al
                        salir de la app, la partida queda en pausa.
                     </ThemeText>
                  </>
               ) : null}
               {error ? (
                  <ThemeText accessibilityRole="alert" style={layout.error}>
                     {error}
                  </ThemeText>
               ) : null}
               <Action
                  variant="primary"
                  disabled={busy}
                  label={
                     busy ? 'Conectando…' : url ? 'Desactivar vista remota' : 'Activar vista remota'
                  }
                  onPress={toggle}
               />
            </Sheet>
         ) : null}
      </>
   );
}

const styles = StyleSheet.create({
   address: { fontSize: typeSize.action, color: color.accent, lineHeight: size.chip },
});
