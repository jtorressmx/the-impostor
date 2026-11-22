import { useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { POINTS, standings } from '../game/rules';
import type { GameAction } from '../game/state';
import type { GameData, Standing } from '../game/types';
import { ThemeText as Text } from '../theme/fonts';
import { Action, ConfirmationSheet, Eyebrow, layout, Page, Panel, Sheet } from '../ui/components';
import type { IconComponent } from '../ui/icons/base';
import {
   ArrowLeftIcon,
   BulbIcon,
   ChevronDownIcon,
   CrownIcon,
   MaskIcon,
   ReplayIcon,
   TrashIcon,
   TrophyIcon,
   UsersIcon,
} from '../ui/icons/UiIcons';
import { color, radius } from '../ui/theme';

type Props = {
   data: GameData;
   dispatch: (action: GameAction) => void;
};
const places = [color.gold, color.silver, color.bronze];

/**
 * Displays the locally saved standings and data controls.
 * @param props The rankings and navigation controls.
 * @param props.data The saved settings and rankings.
 * @param props.dispatch Receives ranking and reset actions.
 * @returns The standings screen.
 */
export function RankingScreen({ data, dispatch }: Props): ReactElement {
   const [rulesOpen, setRulesOpen] = useState(false);
   const [confirmation, setConfirmation] = useState<'reset-ranking' | 'reset-data' | null>(null);
   const [playerId, setPlayerId] = useState<string | null>(null);
   const rows = standings(data);
   const clearingAll = confirmation === 'reset-data';
   const player = rows.find(({ id }) => id === playerId);
   return (
      <Page>
         <View style={[layout.spread, styles.header]}>
            <Action
               label="Volver"
               icon={ArrowLeftIcon}
               variant="quiet"
               onPress={() => dispatch({ type: 'ranking', open: false })}
            />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.title}>
            Clasificación
         </Text>
         {!rows.length ? (
            <View style={styles.empty}>
               <View style={styles.trophy}>
                  <TrophyIcon size={30} color={color.gold} />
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
                     <Eyebrow style={styles.stat}>PJ</Eyebrow>
                     <Eyebrow style={styles.stat}>IMP</Eyebrow>
                     <Eyebrow style={styles.stat}>V</Eyebrow>
                     <Eyebrow style={styles.points}>PTS</Eyebrow>
                  </View>
                  {rows.map((standing, index) => (
                     <Pressable
                        key={standing.id}
                        accessibilityRole="button"
                        accessibilityLabel={`${standing.name}, ${standing.points} puntos`}
                        onPress={() => setPlayerId(standing.id)}
                        style={[styles.row, index % 2 === 1 && styles.alternate]}
                     >
                        <View style={styles.place}>
                           <Text face="mono600" style={{ color: places[index] ?? color.muted }}>
                              {index + 1}
                           </Text>
                        </View>
                        <Text face="sans600" numberOfLines={1} style={layout.fill}>
                           {standing.name || 'Sin nombre'}
                        </Text>
                        <Text face="mono400" style={styles.stat}>
                           {standing.played}
                        </Text>
                        <Text face="mono400" style={styles.stat}>
                           {standing.impostor}
                        </Text>
                        <Text face="mono400" style={styles.stat}>
                           {standing.wins}
                        </Text>
                        <Text face="mono700" style={styles.points}>
                           {standing.points}
                        </Text>
                     </Pressable>
                  ))}
               </View>
            </>
         )}
         <Panel>
            <Pressable
               accessibilityRole="button"
               accessibilityState={{ expanded: rulesOpen }}
               aria-expanded={rulesOpen}
               onPress={() => setRulesOpen((open) => !open)}
               style={layout.spread}
            >
               <Text face="sans700" style={styles.emptyTitle}>
                  Cómo se puntúa
               </Text>
               <ChevronDownIcon size={18} color={color.muted} />
            </Pressable>
            {rulesOpen ? (
               <>
                  <ScoreRule
                     icon={UsersIcon}
                     label="Los civiles expulsan a todos los impostores"
                     points={`+${POINTS.civilWin} c/u`}
                  />
                  <ScoreRule
                     icon={MaskIcon}
                     label="Algún impostor sobrevive o igualan a los civiles"
                     points={`+${POINTS.impostorEscape} c/u`}
                     accent
                  />
                  <ScoreRule
                     icon={BulbIcon}
                     label="El impostor adivina la palabra durante el debate"
                     points={`+${POINTS.impostorGuess}`}
                     accent
                  />
               </>
            ) : null}
         </Panel>
         <Panel>
            <Text
               accessibilityRole="header"
               aria-level={2}
               face="sans700"
               style={styles.emptyTitle}
            >
               Datos guardados
            </Text>
            <Action
               label="Reiniciar clasificación"
               icon={ReplayIcon}
               disabled={!rows.length}
               onPress={() => setConfirmation('reset-ranking')}
            />
            <Action
               label="Borrar todos los datos"
               icon={TrashIcon}
               onPress={() => setConfirmation('reset-data')}
            />
         </Panel>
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
 * Displays the prototype's silver, gold and bronze podium.
 * @param props The leaders to place on the podium.
 * @param props.players Eligible players in ranking order.
 * @returns The three podium positions.
 */
function Podium({ players }: { players: Standing[] }): ReactElement {
   return (
      <View style={styles.podium}>
         {[1, 0, 2].map((index) => {
            const player = players[index];
            return (
               <View key={index} style={styles.podiumSlot}>
                  {player ? (
                     <>
                        {index === 0 ? <CrownIcon size={22} color={color.gold} /> : null}
                        <Text face="sans700" numberOfLines={1} style={styles.center}>
                           {player.name}
                        </Text>
                        <Text face="mono400" style={layout.muted}>
                           {player.points} pts
                        </Text>
                     </>
                  ) : null}
                  <View
                     style={[
                        styles.podiumStep,
                        {
                           height: [90, 63, 48][index],
                           backgroundColor: player ? places[index] : color.raised,
                        },
                     ]}
                  >
                     <Text
                        face="mono700"
                        style={[
                           styles.stepNumber,
                           { color: player ? color.background : color.muted },
                        ]}
                     >
                        {index + 1}
                     </Text>
                  </View>
               </View>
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
   title: { fontSize: 44, lineHeight: 44, letterSpacing: -1.5 },
   empty: {
      paddingVertical: 48,
      paddingHorizontal: 24,
      alignItems: 'center',
      borderRadius: 24,
      borderWidth: 1,
      borderColor: color.border,
      borderStyle: 'dashed',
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
   center: { textAlign: 'center' },
   podium: { flexDirection: 'row', alignItems: 'flex-end', gap: 6, marginTop: 18 },
   podiumSlot: { flex: 1, minWidth: 0, alignItems: 'center', gap: 5 },
   podiumStep: {
      alignSelf: 'stretch',
      alignItems: 'center',
      paddingTop: 8,
      borderTopLeftRadius: 16,
      borderTopRightRadius: 16,
   },
   stepNumber: { fontSize: 24 },
   standings: {
      borderRadius: 24,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: color.border,
      backgroundColor: color.surface,
   },
   row: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 14,
      paddingVertical: 12,
      gap: 6,
   },
   columnHeader: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: color.border },
   place: { width: 20 },
   stat: { width: 28, textAlign: 'right', fontSize: 12, color: color.muted },
   points: { width: 36, textAlign: 'right' },
   alternate: { backgroundColor: color.card },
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
