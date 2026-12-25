import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Animated, PanResponder, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import coverArt from '../assets/portada.png';
import type { GameAction } from '../game/state';
import type { Round, RoundPhase } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { curtain, screenMotion, size, typeSize } from '../theme/tokens';
import { Action, layout } from '../ui/components';
import { Starlight, StatusBarShade } from '../ui/GameBackdrop';
import { GameIllustration } from '../ui/GameIllustration';
import { ArrowRightIcon, ChevronDownIcon } from '../ui/icons/UiIcons';
import { GamePiece } from '../ui/GamePiece';
import { Entrance } from '../ui/ScreenTransition';
import { color, radius, space } from '../ui/theme';
import { useReducedMotion } from '../ui/useReducedMotion';
import { AbsenceButton, QuitButton } from './RoundControls';

type RevealPhase = Extract<RoundPhase, { kind: 'reveal' }>;
type Props = { round: Round; phase: RevealPhase; dispatch: (action: GameAction) => void };
const secretInset = space.md;
const webTouch =
   Platform.OS === 'web' ? { touchAction: 'none', overflow: 'hidden' as const } : undefined;

/**
 * Shows each private card beneath the status bar before the debate.
 * @param props The active round and actions.
 * @param props.round The players and role assignments.
 * @param props.phase The current player and card state.
 * @param props.dispatch Receives reveal and handoff actions.
 * @returns The private handoff screen.
 */
export function RevealScreen({ round, phase, dispatch }: Props): ReactElement {
   const player = round.players[phase.index];
   const [dragging, setDragging] = useState(false);
   const next = round.players[phase.index + 1];
   const insets = useSafeAreaInsets();
   return (
      <View style={styles.screen}>
         <RoleCard
            key={player.id}
            dragging={dragging}
            setDragging={setDragging}
            round={round}
            phase={phase}
            dispatch={dispatch}
         />
         <StatusBarShade />
         <View style={[styles.bottomActions, { paddingBottom: insets.bottom + space.lg }]}>
            <Text face="sans600" style={styles.nextHint}>
               {dragging
                  ? 'Suelta para ocultar tu carta'
                  : !phase.seen
                    ? 'Mira tu carta sin que nadie más la vea'
                    : phase.visible
                      ? 'Tu carta se ocultará en unos segundos'
                      : next
                        ? `Pasa el celular a ${next.name}`
                        : 'Todos han visto su carta'}
            </Text>
            <Action
               disabled={!phase.seen || dragging || phase.visible}
               label={next ? 'Siguiente jugador' : 'Comenzar partida'}
               icon={ArrowRightIcon}
               trailing
               variant="primary"
               onPress={() => dispatch({ type: 'next-role', now: Date.now() })}
            />
         </View>
         <View
            style={[
               styles.topActions,
               layout.spread,
               {
                  top: insets.top + space.xs,
                  left: insets.left + space.sm,
                  right: insets.right + space.sm,
               },
            ]}
         >
            {!dragging && !phase.visible ? <AbsenceButton dispatch={dispatch} /> : <View />}
            <QuitButton dispatch={dispatch} bottom />
         </View>
      </View>
   );
}

/**
 * Slides the cover off a private role card after a deliberate vertical gesture.
 * @param props The secret data and visibility controls.
 * @param props.round The role assignments and word.
 * @param props.phase The current card holder and visibility.
 * @param props.dragging Whether the player is lifting the cover.
 * @param props.setDragging Updates the handoff controls during a gesture.
 * @param props.dispatch Receives a request to reveal or hide the current card.
 * @returns The swipeable card with keyboard and screen-reader activation.
 */
function RoleCard({
   round,
   phase,
   dispatch,
   dragging,
   setDragging,
}: Props & { dragging: boolean; setDragging: (active: boolean) => void }): ReactElement {
   const reduced = useReducedMotion();
   const [liftDistance, setLiftDistance] = useState(0);
   const [lift] = useState(() => new Animated.Value(0));
   const [secretHeight, setSecretHeight] = useState(0);
   const [wordEdge, setWordEdge] = useState(0);
   const { visible, index, seen } = phase;
   const player = round.players[index];
   const impostor = round.impostorIds.includes(player.id);
   const roleColor = impostor ? color.danger : color.accent;
   const insets = useSafeAreaInsets();
   const showsHint = impostor && round.impostorHint && !!round.hint;
   const wordSize = round.word.length <= 6 ? 56 : round.word.length <= 9 ? 46 : 36;
   const secretLabel = [
      impostor ? 'Impostor' : 'La palabra secreta es ' + round.word,
      showsHint ? `Pista: ${round.hint}` : '',
   ]
      .filter(Boolean)
      .join('. ');
   const actionLabel = visible ? 'Ocultar carta' : `Revelar la carta de ${player.name}`;
   /**
    * Toggles the current card through an accessible action. Takes no input.
    * @returns Nothing.
    */
   const onToggle = () => dispatch({ type: 'toggle-role' });

   useEffect(() => {
      if (reduced) {
         lift.setValue(visible ? -liftDistance : 0);
         return;
      }
      const animation = Animated.timing(lift, {
         toValue: visible ? -liftDistance : 0,
         duration: 230,
         useNativeDriver: false,
      });
      animation.start();
      return () => animation.stop();
   }, [lift, liftDistance, reduced, visible]);

   useEffect(() => {
      if (!visible) return;
      const timeout = setTimeout(() => dispatch({ type: 'toggle-role' }), 4000);
      return () => clearTimeout(timeout);
   }, [dispatch, visible]);

   useEffect(() => {
      if (!dragging || seen || !secretHeight || !wordEdge) return;
      const threshold = Math.min(liftDistance * 0.7, secretHeight - wordEdge + secretInset);
      /**
       * Records a reveal when the cover clears the word.
       * @param offset The vertical offset of the cover.
       * @returns Nothing.
       */
      function checkReveal(offset: number): void {
         if (-offset >= threshold) dispatch({ type: 'see-role' });
      }
      lift.stopAnimation(checkReveal);
      const listener = lift.addListener(({ value }) => checkReveal(value));
      return () => lift.removeListener(listener);
   }, [dispatch, dragging, lift, liftDistance, secretHeight, seen, wordEdge]);

   const { panHandlers } = useMemo(() => {
      /**
       * Conceals the secret after a gesture. Takes no input.
       * @returns Nothing.
       */
      const close = () => {
         setDragging(false);
         if (reduced) lift.setValue(0);
         else
            Animated.timing(lift, {
               toValue: 0,
               duration: screenMotion.tap,
               useNativeDriver: false,
            }).start();
      };
      return PanResponder.create({
         onMoveShouldSetPanResponder: (_, { dx, dy }) =>
            !visible && dy < -7 && Math.abs(dy) > Math.abs(dx),
         onPanResponderGrant: () => {
            setDragging(true);
            lift.stopAnimation();
         },
         onPanResponderMove: (_, { dy }) => {
            lift.setValue(-Math.max(0, Math.min(liftDistance, -dy)));
         },
         onPanResponderRelease: close,
         onPanResponderTerminate: close,
      });
   }, [lift, liftDistance, reduced, visible, setDragging]);

   return (
      <View
         {...panHandlers}
         style={[styles.scene, webTouch]}
         onLayout={({ nativeEvent }) => setLiftDistance(nativeEvent.layout.height)}
         accessible
         accessibilityRole="button"
         tabIndex={0}
         accessibilityLabel={visible ? `${secretLabel}. ${actionLabel}` : actionLabel}
         accessibilityHint={
            visible ? 'Activa para ocultarla' : 'Desliza hacia arriba y mantén para ver tu palabra'
         }
         accessibilityActions={[{ name: 'activate', label: actionLabel }]}
         onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === 'activate') onToggle();
         }}
         onAccessibilityTap={onToggle}
         onKeyDown={(event) => {
            const key = event.nativeEvent.key;
            if (key === 'Enter' || key === ' ' || key === (visible ? 'ArrowDown' : 'ArrowUp')) {
               event.preventDefault();
               if (!event.nativeEvent.repeat) onToggle();
            }
         }}
      >
         {dragging || visible ? (
            <View
               style={[styles.secret, visible && styles.centerSecret]}
               aria-hidden
               importantForAccessibility="no-hide-descendants"
               onLayout={({ nativeEvent }) => {
                  setSecretHeight(nativeEvent.layout.height);
               }}
            >
               <View style={styles.revealedIcon}>
                  <GamePiece name={impostor ? 'impostor' : 'player'} side={size.primaryButton} />
               </View>
               {impostor ? null : (
                  <Text style={[styles.secretIntro, { color: roleColor }]}>
                     La palabra secreta es
                  </Text>
               )}
               <Text
                  face="sans800"
                  adjustsFontSizeToFit
                  numberOfLines={2}
                  onLayout={({ nativeEvent: { layout } }) =>
                     setWordEdge(layout.y + layout.height * 0.3)
                  }
                  style={[
                     styles.word,
                     !seen && styles.unseenWord,
                     { fontSize: impostor ? 44 : wordSize, color: roleColor },
                  ]}
               >
                  {impostor ? 'Impostor' : round.word}
               </Text>
               {showsHint ? (
                  <Text
                     face="sans700"
                     style={[styles.hint, { color: roleColor }, !seen && styles.unseenWord]}
                  >
                     Pista: {round.hint}
                  </Text>
               ) : null}
            </View>
         ) : null}
         <Animated.View
            pointerEvents="none"
            aria-hidden
            style={[styles.cover, { transform: [{ translateY: lift }] }]}
         >
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
               <Defs>
                  <LinearGradient id="curtain-light" x2="0%" y2="100%">
                     <Stop offset="0%" stopColor={curtain.top} />
                     <Stop offset="52%" stopColor={curtain.middle} />
                     <Stop offset="100%" stopColor={curtain.base} />
                  </LinearGradient>
                  <RadialGradient id="curtain-glow" cx="50%" cy="58%" rx="48%" ry="40%">
                     <Stop offset="0%" stopColor={curtain.glow} stopOpacity={0.52} />
                     <Stop offset="100%" stopColor={curtain.glow} stopOpacity={0} />
                  </RadialGradient>
               </Defs>
               <Rect width="100%" height="100%" fill="url(#curtain-light)" />
               <Rect width="100%" height="100%" fill="url(#curtain-glow)" />
            </Svg>
            <Starlight />
            <Entrance
               variant="fade"
               style={[styles.owner, { paddingTop: insets.top + size.primaryButton }]}
            >
               <Text face="sans800" numberOfLines={1} adjustsFontSizeToFit style={styles.name}>
                  {player.name}
               </Text>
            </Entrance>
            <View style={styles.artStage}>
               <GameIllustration source={coverArt} style={styles.curtainArt} />
            </View>
            <Svg style={styles.curtainFade} width="100%" height="38%">
               <Defs>
                  <LinearGradient id="curtain-fade" x2="0%" y2="100%">
                     <Stop offset="0%" stopColor={curtain.base} stopOpacity={0} />
                     <Stop offset="26%" stopColor={curtain.base} stopOpacity={0.16} />
                     <Stop offset="63%" stopColor={curtain.base} stopOpacity={1} />
                     <Stop offset="100%" stopColor={curtain.base} />
                  </LinearGradient>
               </Defs>
               <Rect width="100%" height="100%" fill="url(#curtain-fade)" />
            </Svg>
            <View style={styles.swipe}>
               <View style={styles.up}>
                  <ChevronDownIcon size={size.iconLarge} color={color.accent} />
               </View>
               <Text face="sans700" style={styles.swipeText}>
                  {dragging ? 'Mantén para ver' : seen ? 'Volver a ver' : 'Desliza hacia arriba'}
               </Text>
            </View>
         </Animated.View>
      </View>
   );
}

const styles = StyleSheet.create({
   screen: { flex: 1, alignItems: 'center', backgroundColor: color.background },
   topActions: { position: 'absolute' },
   bottomActions: { width: '100%', maxWidth: size.sheet, gap: space.inset, padding: space.lg },
   owner: { width: '100%', paddingHorizontal: space.lg },
   name: { fontSize: typeSize.display, letterSpacing: -1.2, textAlign: 'center' },
   scene: {
      flex: 1,
      width: '100%',
      overflow: 'hidden',
      backgroundColor: color.background,
   },
   secret: {
      position: 'absolute',
      bottom: secretInset,
      paddingHorizontal: space.lg,
      gap: space.xs,
      width: '100%',
      maxWidth: 560,
      alignSelf: 'center',
   },
   centerSecret: { top: secretInset, justifyContent: 'center' },
   secretIntro: { textAlign: 'center', color: color.muted },
   word: { textAlign: 'center', letterSpacing: -1.5 },
   unseenWord: { opacity: 0 },
   hint: { textAlign: 'center', fontSize: 24 },
   swipeText: { marginTop: space.xs, color: color.text },
   cover: {
      ...StyleSheet.absoluteFill,
      backgroundColor: curtain.base,
      borderBottomLeftRadius: radius.panel,
      borderBottomRightRadius: radius.panel,
      overflow: 'hidden',
   },
   revealedIcon: { alignSelf: 'center' },
   nextHint: { textAlign: 'center', color: color.muted },
   artStage: {
      flex: 1,
      marginBottom: size.toolbar * 2,
      minHeight: 0,
      justifyContent: 'flex-end',
      alignItems: 'center',
   },
   curtainArt: {
      height: undefined,
      aspectRatio: 1,
      maxHeight: '100%',
      width: '100%',
      maxWidth: size.sheet,
   },
   curtainFade: { position: 'absolute', bottom: 0 },
   swipe: { position: 'absolute', bottom: space.md, left: 0, right: 0, alignItems: 'center' },
   up: { transform: [{ rotate: '180deg' }] },
});
