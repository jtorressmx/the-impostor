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
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, IconAction, layout, Page } from '../ui/components';
import { ArrowLeftIcon, ArrowRightIcon, CheckIcon, PlusIcon } from '../ui/icons/UiIcons';
import { color, radius, space } from '../ui/theme';
import { PresentationControls, usePresentation } from '../ui/Presentation';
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
   const { rotated } = usePresentation();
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
         maxWidth={rotated ? 960 : 440}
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
            <PresentationControls />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.title}>
            Paquetes de palabras
         </Text>
         <Action label="Crear paquete" icon={PlusIcon} onPress={() => setCreating(true)} />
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
   const { rotated } = usePresentation();
   return (
      <Page
         maxWidth={rotated ? 960 : 440}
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
            <PresentationControls />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.title}>
            Elige los paquetes
         </Text>
         <Text style={layout.muted}>La palabra se sorteará entre los paquetes seleccionados.</Text>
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
 * Displays selectable word package cards.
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
   const packages = catalog.filter(({ id }) => packageIds.includes(id));
   const { rotated } = usePresentation();
   const regularPackages = packages.filter(({ id }) => id !== FAMILY_PACKAGE_ID);
   const familyPackage = packages.find(({ id }) => id === FAMILY_PACKAGE_ID);
   return (
      <>
         {familyPackage ? (
            <Pressable
               accessibilityRole="checkbox"
               accessibilityLabel="Familiar"
               accessibilityState={{ checked: selected.includes(FAMILY_PACKAGE_ID) }}
               aria-checked={selected.includes(FAMILY_PACKAGE_ID)}
               onPress={() => onChange(togglePackageSelection(selected, FAMILY_PACKAGE_ID))}
               style={[styles.familyCard, selected.includes(FAMILY_PACKAGE_ID) && styles.selected]}
            >
               <View style={layout.spread}>
                  <Text face="sans700" style={styles.familyTitle}>
                     Familiar
                  </Text>
                  {selected.includes(FAMILY_PACKAGE_ID) ? (
                     <CheckIcon size={size.icon} color={color.accent} />
                  ) : null}
               </View>
               <Text style={layout.muted}>
                  Palabras comunes para todas las edades. Se juega sin otros paquetes.
               </Text>
            </Pressable>
         ) : null}
         <Text accessibilityRole="header" aria-level={2} face="sans700" style={styles.sectionTitle}>
            Por temática
         </Text>
         <View style={layout.row}>
            <Action
               label="Todas las temáticas"
               variant="quiet"
               style={layout.fill}
               onPress={() =>
                  onChange(
                     (regularPackages.length ? regularPackages : packages).map(({ id }) => id)
                  )
               }
            />
            <Action
               label="Quitar selección"
               variant="quiet"
               style={layout.fill}
               onPress={() => onChange([])}
            />
         </View>
         <Text accessibilityLiveRegion="polite" style={layout.muted}>
            {selected.length === 0
               ? 'Elige al menos un paquete.'
               : `${selected.length} de ${packages.length} seleccionados`}
         </Text>
         <View style={styles.packages}>
            {regularPackages.map(({ id, name }) => {
               const checked = selected.includes(id);
               return (
                  <Pressable
                     key={id}
                     accessibilityRole="checkbox"
                     accessibilityLabel={name}
                     accessibilityState={{ checked }}
                     aria-checked={checked}
                     onPress={() => onChange(togglePackageSelection(selected, id))}
                     style={[
                        layout.row,
                        styles.package,
                        rotated && styles.horizontalPackage,
                        checked && styles.selected,
                     ]}
                  >
                     <View style={[layout.fill, styles.packageText]}>
                        <Text face="sans600">{name}</Text>
                     </View>
                     {checked ? <CheckIcon size={size.icon} color={color.accent} /> : null}
                  </Pressable>
               );
            })}
         </View>
      </>
   );
}

const styles = StyleSheet.create({
   publicHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
   horizontalPackage: { flexBasis: '30%' },
   familyCard: {
      padding: space.lg,
      gap: space.sm,
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.panel,
      backgroundColor: color.surface,
   },
   familyTitle: { fontSize: typeSize.section },
   sectionTitle: { fontSize: typeSize.section, marginTop: space.md },
   header: { minHeight: size.primaryButton, justifyContent: 'center', alignItems: 'flex-start' },
   title: { fontSize: typeSize.display },
   packages: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
   packageText: { gap: space.xs },
   package: {
      flexBasis: '47%',
      flexGrow: 1,
      minHeight: size.primaryButton,
      padding: space.md,
      borderWidth: 1,
      borderColor: color.border,
      borderRadius: radius.control,
      backgroundColor: color.card,
   },
   selected: { borderColor: color.accent },
});
