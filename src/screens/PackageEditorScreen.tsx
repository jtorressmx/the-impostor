import { useEffect, useState, type ReactElement } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';

import {
   MAX_PACKAGE_NAME,
   packageProblem,
   type Category,
   type WordEntry,
} from '../game/categories';
import { newId } from '../game/rules';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, ConfirmationSheet, Field, IconAction, layout, Page } from '../ui/components';
import { ArrowLeftIcon, PencilIcon, PlusIcon, TrashIcon, UndoIcon } from '../ui/icons/UiIcons';
import { color, space } from '../ui/theme';
import { PackageBulkSheet, PackageWordSheet } from './PackageWordSheet';

type DraftWord = WordEntry & { id: string };
type EntryMode = { kind: 'new' } | { kind: 'edit'; id: string } | { kind: 'bulk' } | null;

/**
 * Builds a package through a word collection and focused entry forms.
 * @param props The package catalog and editor actions.
 * @param props.packages Existing packages used to validate uniqueness.
 * @param props.onSave Receives the complete validated package.
 * @param props.onBack Leaves the editor without saving.
 * @returns The package builder with word editing and bulk entry.
 */
export function PackageEditorScreen({
   packages,
   onSave,
   onBack,
}: {
   packages: readonly Category[];
   onSave: (pack: Category) => void;
   onBack: () => void;
}): ReactElement {
   const [name, setName] = useState('');
   const [words, setWords] = useState<DraftWord[]>([]);
   const [mode, setMode] = useState<EntryMode>(null);
   const [error, setError] = useState<string | null>(null);
   const [discardOpen, setDiscardOpen] = useState(false);
   const [removed, setRemoved] = useState<{ entry: DraftWord; index: number } | null>(null);
   const editing = mode?.kind === 'edit' ? words.find(({ id }) => id === mode.id) : undefined;
   const nameProblem =
      name.trim() &&
      packages.some(
         (pack) => pack.name.trim().toLocaleLowerCase('es') === name.trim().toLocaleLowerCase('es')
      )
         ? 'Ya existe un paquete con ese nombre.'
         : null;
   const canSave = name.trim().length > 0 && !nameProblem && words.length > 0;
   useEffect(() => {
      if (mode || discardOpen) return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
         if (name.trim() || words.length) setDiscardOpen(true);
         else onBack();
         return true;
      });
      return () => subscription.remove();
   }, [discardOpen, mode, name, onBack, words.length]);

   /**
    * Requests confirmation before discarding the package draft.
    * @returns Nothing.
    */
   function leave(): void {
      if (name.trim() || words.length) setDiscardOpen(true);
      else onBack();
   }

   /**
    * Validates and submits the reviewed word collection.
    * @returns Nothing; validation errors remain in the builder.
    */
   function savePackage(): void {
      const pack: Category = {
         id: `custom-${newId()}`,
         name: name.trim(),
         words: words.map(({ word, hint }) => ({ word, hint })),
      };
      const problem = packageProblem(pack, packages);
      if (problem) {
         setError(problem);
         return;
      }
      onSave(pack);
   }

   return (
      <Page
         footer={
            <>
               {error ? (
                  <Text accessibilityRole="alert" style={layout.error}>
                     {error}
                  </Text>
               ) : null}
               <Action
                  label="Crear paquete"
                  variant="primary"
                  disabled={!canSave}
                  onPress={savePackage}
               />
            </>
         }
      >
         <View style={styles.header}>
            <IconAction icon={ArrowLeftIcon} label="Volver a paquetes" onPress={leave} />
         </View>
         <Text accessibilityRole="header" face="sans800" style={styles.title}>
            Tu paquete
         </Text>
         <Text style={layout.muted}>Elige las palabras que harán única la partida.</Text>
         <View style={styles.nameSection}>
            <Text face="sans600">Nombre del paquete</Text>
            <Field
               label="Nombre del paquete"
               value={name}
               onChange={(value) => {
                  setName(value);
                  setError(null);
               }}
               maxLength={MAX_PACKAGE_NAME}
               placeholder="Por ejemplo, entre amigos"
            />
            {nameProblem ? (
               <Text accessibilityRole="alert" style={layout.error}>
                  {nameProblem}
               </Text>
            ) : null}
         </View>
         <View style={layout.spread}>
            <Text accessibilityRole="header" aria-level={2} face="sans700" style={styles.section}>
               Palabras
            </Text>
            <Text accessibilityLiveRegion="polite" style={layout.muted}>
               {words.length} {words.length === 1 ? 'agregada' : 'agregadas'}
            </Text>
         </View>
         <Action label="Agregar palabra" icon={PlusIcon} onPress={() => setMode({ kind: 'new' })} />
         <Action
            label="Pegar varias palabras"
            variant="quiet"
            onPress={() => setMode({ kind: 'bulk' })}
         />
         {words.length === 0 ? (
            <View style={styles.empty}>
               <Text face="sans700" style={styles.emptyTitle}>
                  Empieza con una palabra
               </Text>
               <Text style={[layout.muted, styles.center]}>
                  Agrega su pista para el impostor. Puedes sumar más palabras antes de crear el
                  paquete.
               </Text>
            </View>
         ) : (
            <View>
               <View style={[layout.row, styles.columns]}>
                  <Text style={[layout.muted, layout.fill]}>Palabra y pista</Text>
                  <Text style={layout.muted}>Acciones</Text>
               </View>
               {words.map((entry) => (
                  <View key={entry.id} style={[layout.row, styles.wordRow]}>
                     <View style={[layout.fill, styles.wordText]}>
                        <Text face="sans700" style={styles.word}>
                           {entry.word}
                        </Text>
                        <Text style={layout.muted}>{entry.hint}</Text>
                     </View>
                     <IconAction
                        icon={PencilIcon}
                        label={`Editar ${entry.word}`}
                        onPress={() => setMode({ kind: 'edit', id: entry.id })}
                     />
                     <IconAction
                        icon={TrashIcon}
                        label={`Eliminar ${entry.word}`}
                        onPress={() => {
                           setRemoved({
                              entry,
                              index: words.findIndex(({ id }) => id === entry.id),
                           });
                           setWords((current) => current.filter(({ id }) => id !== entry.id));
                           setError(null);
                        }}
                     />
                  </View>
               ))}
            </View>
         )}
         {removed ? (
            <View style={styles.undo}>
               <Text accessibilityLiveRegion="polite" style={layout.muted}>
                  Se eliminó {removed.entry.word}.
               </Text>
               <Action
                  label="Deshacer"
                  icon={UndoIcon}
                  variant="quiet"
                  onPress={() => {
                     setWords((current) => [
                        ...current.slice(0, removed.index),
                        removed.entry,
                        ...current.slice(removed.index),
                     ]);
                     setRemoved(null);
                  }}
               />
            </View>
         ) : null}
         {mode?.kind === 'new' || mode?.kind === 'edit' ? (
            <PackageWordSheet
               entry={editing ?? null}
               existing={words.filter(({ id }) => id !== editing?.id)}
               onClose={() => setMode(null)}
               onSave={(entry, keepAdding) => {
                  setWords((current) =>
                     editing
                        ? current.map((item) =>
                             item.id === editing.id ? { ...entry, id: item.id } : item
                          )
                        : [...current, { ...entry, id: newId() }]
                  );
                  setError(null);
                  setRemoved(null);
                  if (!keepAdding) setMode(null);
               }}
            />
         ) : null}
         {mode?.kind === 'bulk' ? (
            <PackageBulkSheet
               existing={words}
               onClose={() => setMode(null)}
               onSave={(entries) => {
                  setWords((current) => [
                     ...current,
                     ...entries.map((entry) => ({ ...entry, id: newId() })),
                  ]);
                  setMode(null);
                  setError(null);
                  setRemoved(null);
               }}
            />
         ) : null}
         {discardOpen ? (
            <ConfirmationSheet
               title="¿Descartar paquete?"
               description="Se perderán el nombre y las palabras que has agregado."
               confirmLabel="Descartar paquete"
               onClose={() => setDiscardOpen(false)}
               onConfirm={onBack}
            />
         ) : null}
      </Page>
   );
}

const styles = StyleSheet.create({
   header: { minHeight: size.primaryButton, justifyContent: 'center', alignItems: 'flex-start' },
   title: { fontSize: typeSize.display },
   nameSection: { gap: space.sm, paddingVertical: space.md },
   section: { fontSize: typeSize.section },
   empty: { paddingVertical: space.xl, gap: space.sm, alignItems: 'center' },
   emptyTitle: { fontSize: typeSize.action },
   center: { textAlign: 'center' },
   columns: {
      paddingVertical: space.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: color.border,
   },
   wordRow: {
      paddingVertical: space.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: color.border,
   },
   wordText: { minWidth: 0, gap: space.xs },
   word: { fontSize: typeSize.action },
   undo: { gap: space.xs, alignItems: 'flex-start' },
});
