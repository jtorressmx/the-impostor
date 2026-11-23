import { useEffect, useMemo, useState, type ReactElement } from 'react';
import {
   Animated,
   PanResponder,
   Platform,
   StyleSheet,
   useWindowDimensions,
   View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import coverArt from '../assets/portada.png';
import type { GameAction } from '../game/state';
import type { Round, RoundPhase } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { curtain } from '../theme/tokens';
import { Action } from '../ui/components';
import { Starlight } from '../ui/GameBackdrop';
import { GameIllustration } from '../ui/GameIllustration';
import { ArrowRightIcon, ChevronDownIcon, MaskIcon, UsersIcon } from '../ui/icons/UiIcons';
import { color, radius, space } from '../ui/theme';
import { useReducedMotion } from '../ui/useReducedMotion';
import { ScreenTransition } from '../ui/ScreenTransition';
import { QuitButton } from './RoundControls';

type RevealPhase = Extract<RoundPhase, { kind: 'reveal' }>;
type Props = { round: Round; phase: RevealPhase; dispatch: (action: GameAction) => void };
const secretInset = space.md;
const webTouch =
   Platform.OS === 'web' ? { touchAction: 'none', overflow: 'hidden' as const } : undefined;

/**
 * Gives each player a private card before the debate.
 * @param props The active round and actions.
 * @param props.round The players and role assignments.
 * @param props.phase The current player and card state.
 * @param props.dispatch Receives reveal and handoff actions.
 * @returns The private handoff screen.
 */
export function RevealScreen({ round, phase, dispatch }: Props): ReactElement {
   const player = round.players[phase.index];
   const next = round.players[phase.index + 1];
   const insets = useSafeAreaInsets();
   return (
      <ScreenTransition>
         <View style={styles.screen}>
            <RoleCard key={player.id} round={round} phase={phase} dispatch={dispatch} />
            <View
               pointerEvents="box-none"
               style={[styles.layer, { top: insets.top, left: insets.left, right: insets.right }]}
            >
               <View pointerEvents="box-none" style={styles.topActions}>
                  <QuitButton dispatch={dispatch} bottom />
               </View>
            </View>
            {
               <View
                  pointerEvents="box-none"
                  style={[
                     styles.layer,
                     { bottom: insets.bottom, left: insets.left, right: insets.right },
                  ]}
               >
                  <View pointerEvents="box-none" style={styles.bottomActions}>
                     {!phase.seen ? (
                        <Text face="sans600" style={styles.nextHint}>
                           Desliza hacia arriba para ver tu palabra
                        </Text>
                     ) : next ? (
                        <Text face="sans600" style={styles.nextHint}>
                           Pasar al siguiente jugador
                        </Text>
                     ) : null}
                     <Action
                        disabled={!phase.seen}
                        label={next ? 'Jugador siguiente' : 'Comenzar partida'}
                        icon={ArrowRightIcon}
                        trailing
                        variant={next ? 'light' : 'primary'}
                        style={styles.nextAction}
                        disabledStyle={styles.nextActionDisabled}
                        onPress={() => dispatch({ type: 'next-role', now: Date.now() })}
                     />
                  </View>
               </View>
            }
         </View>
      </ScreenTransition>
   );
}

/**
 * Slides the cover off a private role card after a deliberate vertical gesture.
 * @param props The secret data and visibility controls.
 * @param props.round The role assignments and word.
 * @param props.phase The current card holder and visibility.
 * @param props.dispatch Receives a request to reveal or hide the current card.
 * @returns The swipeable card with keyboard and screen-reader activation.
 */
function RoleCard({ round, phase, dispatch }: Props): ReactElement {
   const reduced = useReducedMotion();
   const insets = useSafeAreaInsets();
   const { height } = useWindowDimensions();
   const liftDistance = height * 0.75;
   const [lift] = useState(() => new Animated.Value(0));
   const [secretHeight, setSecretHeight] = useState(0);
   const [wordEdge, setWordEdge] = useState(0);
   const { visible, index, seen } = phase;
   const player = round.players[index];
   const impostor = round.impostorIds.includes(player.id);
   const roleColor = impostor ? color.accent : color.text;
   const RoleIcon = impostor ? MaskIcon : UsersIcon;
   const [prompt, setPrompt] = useState(false);
   const [arrival] = useState(() => new Animated.Value(index > 0 && !reduced ? 0 : 1));
   const showsHint = impostor && round.impostorHint && !!round.hint;
   const wordSize = round.word.length <= 6 ? 56 : round.word.length <= 9 ? 46 : 36;
   const secretLabel = [
      impostor ? 'Impostor' : 'La palabra secreta es ' + round.word,
      showsHint ? `Pista: ${round.hint}` : '',
   ]
      .filter(Boolean)
      .join('. ');
   const actionLabel = visible ? 'Ocultar carta' : `Revelar la carta de ${player.name}`;
   const onToggle = () => dispatch({ type: 'toggle-role' });

   useEffect(() => {
      const timeout = setTimeout(() => setPrompt(true), 4500);
      return () => clearTimeout(timeout);
   }, []);

   useEffect(() => {
      if (reduced) {
         arrival.setValue(1);
         return;
      }
      const animation = Animated.timing(arrival, {
         toValue: 1,
         duration: 260,
         useNativeDriver: Platform.OS !== 'web',
      });
      animation.start();
      return () => animation.stop();
   }, [arrival, reduced]);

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

   const { panHandlers } = useMemo(() => {
      const close = () => {
         if (reduced) lift.setValue(0);
         else Animated.timing(lift, { toValue: 0, duration: 160, useNativeDriver: false }).start();
      };
      return PanResponder.create({
         onMoveShouldSetPanResponder: (_, { dx, dy }) =>
            !visible && dy < -7 && Math.abs(dy) > Math.abs(dx),
         onPanResponderGrant: () => {
            lift.stopAnimation();
         },
         onPanResponderMove: (_, { dy }) => {
            const distance = Math.max(0, Math.min(liftDistance, -dy));
            lift.setValue(-distance);
            if (
               secretHeight > 0 &&
               wordEdge > 0 &&
               distance >= secretHeight - wordEdge + secretInset
            ) {
               dispatch({ type: 'see-role' });
            }
         },
         onPanResponderRelease: close,
         onPanResponderTerminate: close,
      });
   }, [dispatch, lift, liftDistance, reduced, secretHeight, visible, wordEdge]);

   return (
      <View
         {...panHandlers}
         style={[styles.scene, { height: liftDistance, flexBasis: liftDistance }, webTouch]}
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
         <View
            style={styles.secret}
            aria-hidden
            importantForAccessibility="no-hide-descendants"
            onLayout={({ nativeEvent }) => {
               setSecretHeight(nativeEvent.layout.height);
            }}
         >
            <View style={styles.revealedIcon}>
               <RoleIcon size={48} color={roleColor} />
            </View>
            {impostor ? null : (
               <Text style={[styles.secretIntro, { color: roleColor }]}>La palabra secreta es</Text>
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
            <View
               style={[
                  styles.owner,
                  {
                     paddingTop: insets.top + 64,
                     paddingLeft: insets.left + space.lg,
                     paddingRight: insets.right + space.lg,
                  },
               ]}
            >
               <Animated.View
                  style={{
                     opacity: arrival,
                     transform: [
                        {
                           translateX: arrival.interpolate({
                              inputRange: [0, 1],
                              outputRange: [24, 0],
                           }),
                        },
                     ],
                  }}
               >
                  <Text face="sans800" numberOfLines={1} style={styles.name}>
                     {player.name}
                  </Text>
               </Animated.View>
            </View>
            <View style={styles.artStage}>
               <GameIllustration source={coverArt} style={styles.curtainArt} />
            </View>
            <Svg style={styles.curtainFade} width="100%" height="38%">
               <Defs>
                  <LinearGradient id="curtain-fade" x2="0%" y2="100%">
                     <Stop offset="0%" stopColor={curtain.base} stopOpacity={0} />
                     <Stop offset="36%" stopColor={curtain.base} stopOpacity={0.16} />
                     <Stop offset="76%" stopColor={curtain.base} stopOpacity={0.88} />
                     <Stop offset="100%" stopColor={curtain.base} />
                  </LinearGradient>
               </Defs>
               <Rect width="100%" height="100%" fill="url(#curtain-fade)" />
            </Svg>
            <View style={[styles.swipe, { paddingBottom: insets.bottom + space.lg }]}>
               <View style={styles.up}>
                  <ChevronDownIcon size={22} color={color.text} />
               </View>
               {prompt && !seen ? (
                  <Text face="sans700" style={styles.swipeText}>
                     Desliza hacia arriba
                  </Text>
               ) : null}
            </View>
         </Animated.View>
      </View>
   );
}

const styles = StyleSheet.create({
   nextAction: { borderWidth: 0 },
   nextActionDisabled: { opacity: 0.68 },
   screen: { flex: 1, backgroundColor: color.background },
   layer: { position: 'absolute' },
   topActions: {
      alignSelf: 'center',
      alignItems: 'flex-end',
      width: '100%',
      maxWidth: 440,
      paddingHorizontal: space.lg,
      paddingTop: space.xs,
   },
   bottomActions: {
      gap: space.sm,
      alignSelf: 'center',
      width: '100%',
      maxWidth: 440,
      padding: space.lg,
   },
   owner: { gap: space.xs, width: '100%', maxWidth: 440, alignSelf: 'center' },
   name: { fontSize: 42, lineHeight: 45, letterSpacing: -1.2, textAlign: 'center' },
   scene: {
      flexShrink: 0,
      minHeight: 0,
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
   artStage: { flex: 1, minHeight: 0, justifyContent: 'flex-end' },
   curtainArt: { height: '100%', maxHeight: 480, width: '100%', maxWidth: 500 },
   curtainFade: { position: 'absolute', bottom: 0 },
   swipe: { position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' },
   up: { transform: [{ rotate: '180deg' }] },
});
