import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { POINTS, seriesComplete, standings } from '../game/rules';
import type { GameAction } from '../game/state';
import type { GameData, Standing } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { size } from '../theme/tokens';
import { Action, ConfirmationSheet, Eyebrow, layout, Page, Panel, Sheet } from '../ui/components';
import { GamePiece } from '../ui/GamePiece';
import type { IconComponent } from '../ui/icons/base';
import {
   ArrowLeftIcon,
   BulbIcon,
   ChevronDownIcon,
   CrownIcon,
   MaskIcon,
   ReplayIcon,
   TrashIcon,
   UsersIcon,
} from '../ui/icons/UiIcons';
import { PresentationControls, usePresentation } from '../ui/Presentation';
import { Entrance } from '../ui/ScreenTransition';
import { color, radius } from '../ui/theme';

type Props = {
   data: GameData;
   dispatch: (action: GameAction) => void;
   allowRotation?: boolean;
};
const places = [color.gold, color.silver, color.bronze];

/**
 * Displays the locally saved standings and data controls.
 * @param props The rankings and navigation controls.
 * @param props.data The saved settings and rankings.
 * @param props.dispatch Receives ranking and reset actions.
 * @param props.allowRotation Whether these standings belong to the active result flow.
 * @returns The standings screen.
 */
export function RankingScreen({ data, dispatch, allowRotation = false }: Props): ReactElement {
   const { rotated } = usePresentation();
   const [rulesOpen, setRulesOpen] = useState(false);
   const [confirmation, setConfirmation] = useState<'reset-ranking' | 'reset-data' | null>(null);
   const [playerId, setPlayerId] = useState<string | null>(null);
   const rows = standings(data);
   const clearingAll = confirmation === 'reset-data';
   const player = rows.find(({ id }) => id === playerId);
   return (
      <Page maxWidth={rotated ? 960 : 560}>
         <View style={[layout.spread, styles.header]}>
            <Action
               label="Volver"
               icon={ArrowLeftIcon}
               variant="quiet"
               onPress={() => dispatch({ type: 'ranking', open: false })}
            />
            {allowRotation ? <PresentationControls /> : null}
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.title}>
            {seriesComplete(data) ? 'Resultados finales' : 'Clasificación'}
         </Text>
         {!rows.length ? (
            <View style={styles.empty}>
               <View style={styles.trophy}>
                  <GamePiece name="trophy" side={size.primaryButton} />
               </View>
               <Text face="sans700" style={styles.emptyTitle}>
                  Aún no hay partidas registradas
               </Text>
            </View>
         ) : (
            <>
               <Podium players={rows} />
               <View style={styles.standings}>
                  <View style={[styles.row, styles.columnHeader]}>
                     <Eyebrow style={styles.place}>#</Eyebrow>
                     <Eyebrow style={layout.fill}>Jugador</Eyebrow>
                     <Eyebrow>Puntos</Eyebrow>
                  </View>
                  {rows.map((standing, index) => (
                     <Pressable
                        key={standing.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${standing.name}, ${standing.points} ${standing.points === 1 ? 'punto' : 'puntos'}`}
                        onPress={() => setPlayerId(standing.id)}
                        style={({ pressed }) => [
                           styles.row,
                           styles.rowDivider,
                           pressed && layout.pressed,
                        ]}
                     >
                        <View style={styles.place}>
                           <Text face="mono600" style={{ color: places[index] ?? color.muted }}>
                              {index + 1}
                           </Text>
                        </View>
                        <GamePiece name="player" />
                        <View style={[layout.fill, styles.playerName]}>
                           <Text
                              face="sans700"
                              numberOfLines={1}
                              style={[styles.rowName, { color: places[index] ?? color.text }]}
                           >
                              {standing.name || 'Sin nombre'}
                           </Text>
                           <Text style={styles.rowDetail}>
                              {standing.played} {standing.played === 1 ? 'partida' : 'partidas'} ·{' '}
                              {standing.wins} {standing.wins === 1 ? 'victoria' : 'victorias'}
                           </Text>
                        </View>
                        <Text face="mono700" style={styles.points}>
                           {standing.points}
                        </Text>
                     </Pressable>
                  ))}
               </View>
            </>
         )}
         <View style={styles.secondarySection}>
            <Pressable
               accessibilityRole="button"
               accessibilityState={{ expanded: rulesOpen }}
               aria-expanded={rulesOpen}
               onPress={() => setRulesOpen((open) => !open)}
               style={({ pressed }) => [styles.rulesHeading, pressed && layout.pressed]}
            >
               <Text face="sans600" style={styles.secondaryTitle}>
                  Cómo se puntúa
               </Text>
               <ChevronDownIcon size={18} color={color.muted} />
            </Pressable>
            {rulesOpen ? (
               <>
                  <ScoreRule
                     icon={UsersIcon}
                     label="Los civiles expulsan a todos los impostores o un impostor dice la palabra sin anunciar su acierto"
                     points={`+${POINTS.civilWin} c/u`}
                  />
                  <ScoreRule
                     icon={MaskIcon}
                     label="Un civil dice la palabra o los impostores sobreviven a la votación final, superan a los civiles o quedan uno contra uno"
                     points={`+${POINTS.impostorEscape} c/u`}
                     accent
                  />
                  <ScoreRule
                     icon={BulbIcon}
                     label="Con «Adivinar palabra» activado, el impostor anuncia su acierto o adivina al ser expulsado"
                     points={`+${POINTS.impostorGuess}`}
                     accent
                  />
               </>
            ) : null}
         </View>
         <View style={styles.dataSection}>
            <Text accessibilityRole="header" aria-level={2} face="sans700" style={styles.dataTitle}>
               Datos guardados
            </Text>
            <Action
               label="Reiniciar clasificación"
               variant="quiet"
               icon={ReplayIcon}
               disabled={!rows.length}
               onPress={() => setConfirmation('reset-ranking')}
            />
            <Action
               label="Borrar todos los datos"
               variant="quiet"
               icon={TrashIcon}
               onPress={() => setConfirmation('reset-data')}
            />
         </View>
         {confirmation ? (
            <ConfirmationSheet
               title={clearingAll ? '¿Borrar todos los datos?' : '¿Reiniciar la clasificación?'}
               description={
                  clearingAll
                     ? 'Se borrarán las estadísticas y se restaurarán los jugadores y ajustes iniciales.'
                     : 'Se borrarán los puntos y las estadísticas. Se conservarán los jugadores y los ajustes.'
               }
               confirmLabel={clearingAll ? 'Borrar datos' : 'Confirmar reinicio'}
               onClose={() => setConfirmation(null)}
               onConfirm={() => {
                  dispatch({ type: confirmation });
                  setConfirmation(null);
               }}
            />
         ) : null}
         {player ? (
            <PlayerDetails
               key={player.id}
               player={player}
               position={rows.indexOf(player) + 1}
               onClose={() => setPlayerId(null)}
            />
         ) : null}
      </Page>
   );
}

/**
 * Displays the leaders above stepped podium platforms.
 * @param props The leaders to place on the podium.
 * @param props.players Eligible players in ranking order.
 * @returns The three podium positions.
 */
function Podium({ players }: { players: Standing[] }): ReactElement {
   return (
      <View style={styles.podium}>
         {[1, 0, 2].map((index) => {
            const player = players[index];
            if (!player) return null;
            return (
               <Entrance key={player.id} order={3 - index} style={styles.podiumSlot}>
                  <View
                     style={[
                        styles.podiumMedal,
                        index === 0 && styles.winnerMedal,
                        { borderColor: places[index], backgroundColor: places[index] + '14' },
                     ]}
                  >
                     {index === 0 ? (
                        <CrownIcon size={28} color={color.gold} />
                     ) : (
                        <Text face="mono700" style={[styles.medalNumber, { color: places[index] }]}>
                           {index + 1}
                        </Text>
                     )}
                  </View>
                  <Text
                     face="sans700"
                     numberOfLines={2}
                     style={[styles.podiumName, { color: places[index] }]}
                  >
                     {player.name}
                  </Text>
                  <View
                     style={[
                        styles.podiumStep,
                        {
                           minHeight: [156, 124, 104][index],
                           borderColor: places[index] + '66',
                           borderTopColor: places[index],
                           backgroundColor: places[index] + '14',
                        },
                     ]}
                  >
                     <Text
                        face="sans800"
                        style={[
                           styles.podiumPoints,
                           index === 0 && styles.leaderPoints,
                           { color: places[index] },
                        ]}
                     >
                        {player.points}
                     </Text>
                     <Text style={styles.rowDetail}>
                        {player.points === 1 ? 'punto' : 'puntos'}
                     </Text>
                     <Text face="sans600" style={[styles.stepNumber, { color: places[index] }]}>
                        {index + 1}º
                     </Text>
                  </View>
               </Entrance>
            );
         })}
      </View>
   );
}

/**
 * Shows a player's saved statistics.
 * @param props The player and their ranking position.
 * @param props.player The selected standing.
 * @param props.position The ranking position.
 * @param props.onClose Dismisses the sheet.
 * @returns The player's detail sheet.
 */
function PlayerDetails({
   player,
   position,
   onClose,
}: {
   player: Standing;
   position: number;
   onClose: () => void;
}): ReactElement {
   const winRate = player.played ? Math.round((player.wins * 100) / player.played) : 0;
   const metrics = [
      ['Partidas', player.played],
      ['Impostor', player.impostor],
      ['Victorias', player.wins],
      ['Adivinadas', player.guesses],
      ['% victorias', `${winRate}%`],
   ];
   return (
      <Sheet title={player.name || 'Sin nombre'} onClose={onClose}>
         <Panel>
            <Eyebrow>Puesto {position}</Eyebrow>
            <Text face="sans800" style={styles.playerPoints}>
               {player.points} pts
            </Text>
            <View style={layout.wrap}>
               {metrics.map(([label, value]) => (
                  <View key={label} style={styles.metric}>
                     <Eyebrow style={styles.legend}>{label}</Eyebrow>
                     <Text face="sans700" style={styles.emptyTitle}>
                        {value}
                     </Text>
                  </View>
               ))}
            </View>
         </Panel>
      </Sheet>
   );
}

/**
 * Displays one scoring rule.
 * @param props The rule and its reward.
 * @param props.icon The rule's matching glyph.
 * @param props.label Explains when the points are awarded.
 * @param props.points The awarded points.
 * @param props.accent Whether to use the impostor color.
 * @returns The scoring rule row.
 */
function ScoreRule({
   icon: Icon,
   label,
   points,
   accent,
}: {
   icon: IconComponent;
   label: string;
   points: string;
   accent?: boolean;
}): ReactElement {
   const tone = accent ? color.danger : color.success;
   return (
      <View style={layout.row}>
         <View
            style={[
               styles.ruleIcon,
               { backgroundColor: accent ? color.dangerBadge : color.successBadge },
            ]}
         >
            <Icon size={18} color={tone} />
         </View>
         <Text style={layout.fill}>{label}</Text>
         <Text face="mono600">{points}</Text>
      </View>
   );
}

const styles = StyleSheet.create({
   playerPoints: { fontSize: 26, letterSpacing: -0.6 },
   header: { height: 64 },
   title: { fontSize: 38, lineHeight: 44, letterSpacing: -1.3 },
   empty: {
      paddingVertical: 48,
      paddingHorizontal: 24,
      alignItems: 'center',
      gap: 8,
   },
   trophy: {
      width: 64,
      height: 64,
      borderRadius: radius.control,
      backgroundColor: color.card,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 12,
   },
   emptyTitle: { fontSize: 20 },
   podiumName: { textAlign: 'center', fontSize: 18, lineHeight: 23, minHeight: 46, width: '100%' },
   podiumMedal: {
      width: 44,
      height: 44,
      borderRadius: 22,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 6,
   },
   winnerMedal: { width: 60, height: 60, borderRadius: 30 },
   medalNumber: { fontSize: 20 },
   podiumPoints: { fontSize: 36, lineHeight: 44, letterSpacing: -1 },
   leaderPoints: { fontSize: 48, lineHeight: 56 },
   podium: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 8,
      marginTop: 24,
      marginBottom: 20,
   },
   podiumSlot: { flex: 1, minWidth: 0, alignItems: 'center', gap: 5 },
   podiumStep: {
      alignItems: 'center',
      paddingTop: 12,
      paddingBottom: 10,
      paddingHorizontal: 4,
      alignSelf: 'stretch',
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
      borderWidth: 1,
      borderTopWidth: 3,
   },
   stepNumber: { fontSize: 14, marginTop: 'auto', paddingTop: 8 },
   standings: { marginBottom: 12 },
   row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 16,
      gap: 12,
   },
   columnHeader: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
   place: { width: 28 },
   playerName: { gap: 4, minWidth: 0 },
   rowName: { fontSize: 19 },
   rowDetail: { fontSize: 13, color: color.muted },
   rowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
   points: { minWidth: 44, textAlign: 'right', fontSize: 26 },
   secondarySection: { borderTopWidth: 1, borderTopColor: color.border, gap: 16 },
   rulesHeading: {
      minHeight: 56,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
   },
   secondaryTitle: { fontSize: 17 },
   dataSection: { marginTop: 12, gap: 8, alignItems: 'flex-start' },
   dataTitle: { fontSize: 14, color: color.muted, marginBottom: 4 },
   legend: { fontSize: 10, lineHeight: 16, letterSpacing: 1.1 },
   metric: { minWidth: 85, padding: 6 },
   ruleIcon: {
      width: 36,
      height: 36,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
   },
});
