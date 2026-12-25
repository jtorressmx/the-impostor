import { useEffect, useState, type ReactElement } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';

import {
   FAMILY_PACKAGE_ID,
   getPackages,
   togglePackageSelection,
   type Category,
} from '../game/categories';
import type { GameAction } from '../game/state';
import type { GameData, Round } from '../game/types';
import { useDisplayDetail } from '../remote/RemoteView';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, IconAction, layout, Page } from '../ui/components';
import { GamePiece } from '../ui/GamePiece';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, PlusIcon } from '../ui/icons/UiIcons';
import { color, radius, space } from '../ui/theme';
import { QuitButton } from './RoundControls';
import { PackageEditorScreen } from './PackageEditorScreen';

/**
 * Selects the word packages available for future rounds.
 * @param props The saved selection and navigation actions.
 * @param props.data The current game configuration.
 * @param props.dispatch Receives the confirmed package selection.
 * @param props.onBack Returns to the setup screen.
 * @returns The package selection screen.
 */
export function PackageSelectionScreen({
   data,
   dispatch,
   onBack,
}: {
   data: GameData;
   dispatch: (action: GameAction) => void;
   onBack: () => void;
}): ReactElement {
   const [selected, setSelected] = useState(data.setup.packageIds);
   const [creating, setCreating] = useState(false);
   useEffect(() => {
      if (!creating) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
         setCreating(false);
         return true;
      });
      return () => subscription.remove();
   }, [creating]);
   const packages = getPackages(data.customPackages);
   if (creating)
      return (
         <PackageEditorScreen
            packages={packages}
            onBack={() => setCreating(false)}
            onSave={(pack) => {
               dispatch({ type: 'create-package', pack });
               setSelected((current) => togglePackageSelection(current, pack.id));
               setCreating(false);
            }}
         />
      );
   return (
      <Page
         footer={
            <Action
               label="Guardar paquetes"
               variant="primary"
               disabled={selected.length === 0}
               onPress={() => {
                  if (selected.length === 0) return;
                  dispatch({ type: 'setup', patch: { packageIds: selected } });
                  onBack();
               }}
            />
         }
      >
         <View style={[styles.header, styles.publicHeader]}>
            <IconAction icon={ArrowLeftIcon} label="Volver" onPress={onBack} />
            <IconAction
               icon={PlusIcon}
               label="Crear paquete"
               framed
               onPress={() => setCreating(true)}
            />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.title}>
            Paquetes de palabras
         </Text>
         <PackageChoices
            catalog={packages}
            packageIds={packages.map(({ id }) => id)}
            selected={selected}
            onChange={setSelected}
         />
      </Page>
   );
}

/**
 * Selects the packages used to draw the next secret word.
 * @param props The round configuration and game actions.
 * @param props.round The round with its available packages.
 * @param props.packages All built-in and custom packages.
 * @param props.dispatch Receives the selected packages and random draw input.
 * @returns The package selection shown before private roles or words.
 */
export function RoundPackagesScreen({
   round,
   packages,
   dispatch,
}: {
   round: Round;
   packages: readonly Category[];
   dispatch: (action: GameAction) => void;
}): ReactElement {
   const [selected, setSelected] = useState(round.packageIds);
   return (
      <Page
         footer={
            <Action
               label="Elegir palabra"
               icon={ArrowRightIcon}
               trailing
               variant="primary"
               disabled={selected.length === 0}
               onPress={() => {
                  if (selected.length === 0) return;
                  dispatch({
                     type: 'confirm-packages',
                     packageIds: selected,
                     seed: Math.floor(Math.random() * 2 ** 32),
                  });
               }}
            />
         }
      >
         <View style={[styles.header, styles.publicHeader]}>
            <QuitButton dispatch={dispatch} />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.title}>
            Elige los paquetes
         </Text>
         <PackageChoices
            catalog={packages}
            packageIds={packages.map(({ id }) => id)}
            selected={selected}
            onChange={setSelected}
         />
      </Page>
   );
}

/**
 * Displays package choices and shares the checked package names with spectators.
 * @param props The available packages and current selection.
 * @param props.packageIds The IDs of packages available for selection.
 * @param props.catalog The complete package catalog.
 * @param props.selected The currently selected package IDs.
 * @param props.onChange Receives the next set of selected package IDs.
 * @returns The package cards and selection controls.
 */
function PackageChoices({
   catalog,
   packageIds,
   selected,
   onChange,
}: {
   catalog: readonly Category[];
   packageIds: readonly string[];
   selected: readonly string[];
   onChange: (ids: string[]) => void;
}): ReactElement {
   useDisplayDetail({ kind: 'packages', value: selected });
   const packages = catalog.filter(({ id }) => packageIds.includes(id));
   const regularPackages = packages.filter(({ id }) => id !== FAMILY_PACKAGE_ID);
   const familyPackage = packages.find(({ id }) => id === FAMILY_PACKAGE_ID);
   return (
      <>
         {familyPackage ? (
            <PackageOption
               pack={familyPackage}
               description="Para todas las edades. Se juega por separado."
               checked={selected.includes(FAMILY_PACKAGE_ID)}
               onToggle={() => onChange(togglePackageSelection(selected, FAMILY_PACKAGE_ID))}
            />
         ) : null}
         <View style={styles.sectionHeader}>
            <Text
               accessibilityRole="header"
               aria-level={2}
               face="sans700"
               style={styles.sectionTitle}
            >
               Temáticas
            </Text>
            <View style={layout.row}>
               <Action
                  label="Todas"
                  variant="quiet"
                  onPress={() => onChange(regularPackages.map(({ id }) => id))}
               />
               <Action
                  label="Limpiar"
                  variant="quiet"
                  disabled={selected.length === 0}
                  onPress={() => onChange([])}
               />
            </View>
         </View>
         <Text accessibilityLiveRegion="polite" style={layout.muted}>
            {selected.length === 0
               ? 'Elige al menos un paquete'
               : selected.length === 1
                 ? '1 paquete seleccionado'
                 : `${selected.length} paquetes seleccionados`}
         </Text>
         <View style={styles.packages}>
            {regularPackages.map((pack) => (
               <PackageOption
                  key={pack.id}
                  pack={pack}
                  checked={selected.includes(pack.id)}
                  onToggle={() => onChange(togglePackageSelection(selected, pack.id))}
                  grid
               />
            ))}
         </View>
      </>
   );
}

/**
 * Displays a selectable package using the shared card treatment.
 * @param props The package content and selection action.
 * @param props.pack The package to select.
 * @param props.description Optional guidance for the family package.
 * @param props.checked Whether this package is selected.
 * @param props.onToggle Requests a selection change.
 * @param props.grid Whether the card occupies a grid column.
 * @returns An accessible package selection card.
 */
function PackageOption({
   pack,
   description,
   checked,
   onToggle,
   grid = false,
}: {
   pack: Category;
   description?: string;
   checked: boolean;
   onToggle: () => void;
   grid?: boolean;
}): ReactElement {
   return (
      <Pressable
         accessibilityRole="checkbox"
         accessibilityLabel={pack.name}
         accessibilityHint={description}
         accessibilityState={{ checked }}
         aria-checked={checked}
         onPress={onToggle}
         style={({ pressed }) => [
            styles.package,
            grid && styles.gridPackage,
            checked && styles.selected,
            pressed && layout.pressed,
         ]}
      >
         <GamePiece packageId={pack.id} side={size.primaryButton} />
         <View style={!grid && styles.familyCopy}>
            <Text face="sans700" style={grid ? styles.packageName : styles.familyTitle}>
               {pack.name}
            </Text>
            {description ? <Text style={styles.description}>{description}</Text> : null}
         </View>
         <View style={[styles.selectionMark, grid && styles.corner]}>
            {checked ? <CheckIcon size={size.icon} color={color.accent} /> : null}
         </View>
      </Pressable>
   );
}

const styles = StyleSheet.create({
   publicHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
   header: { minHeight: size.primaryButton },
   title: { fontSize: typeSize.title, letterSpacing: -1 },
   sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: space.md,
   },
   sectionTitle: { fontSize: typeSize.section },
   packages: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
   package: {
      minHeight: size.button * 2,
      flexDirection: 'row',
      alignItems: 'center',
      padding: space.md,
      justifyContent: 'center',
      gap: space.sm,
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.control,
      backgroundColor: color.card,
   },
   gridPackage: {
      flexDirection: 'column',
      justifyContent: 'flex-start',
      width: '48%',
      flexGrow: 1,
      flexBasis: '46%',
   },
   familyCopy: { flex: 1, gap: space.xs },
   packageName: { textAlign: 'center', fontSize: typeSize.action },
   familyTitle: { fontSize: typeSize.section },
   description: { color: color.muted, fontSize: typeSize.body },
   selectionMark: { width: size.icon, height: size.icon },
   selected: { borderColor: color.accent },
   corner: { position: 'absolute', top: space.sm, right: space.sm },
});
