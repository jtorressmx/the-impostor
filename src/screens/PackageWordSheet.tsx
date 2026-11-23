import { useRef, useState, type ReactElement } from 'react';
import { StyleSheet, type TextInputInstance, View } from 'react-native';

import { MAX_HINT, MAX_WORD, parseWordList, wordProblem, type WordEntry } from '../game/categories';
import { ThemeText as Text } from '../theme/fonts';
import { size, typeSize } from '../theme/tokens';
import { Action, Field, layout, Sheet } from '../ui/components';
import { color, space } from '../ui/theme';

/**
 * Adds or edits one word and its hint in a focused form.
 * @param props The entry state and sheet actions.
 * @param props.entry The pair being edited, or null for a new word.
 * @param props.existing Other entries used to reject duplicates.
 * @param props.onSave Receives a validated word and whether to keep adding.
 * @param props.onClose Closes the entry form.
 * @returns The word entry sheet.
 */
export function PackageWordSheet({
   entry,
   existing,
   onSave,
   onClose,
}: {
   entry: WordEntry | null;
   existing: readonly WordEntry[];
   onSave: (word: WordEntry, keepAdding: boolean) => void;
   onClose: () => void;
}): ReactElement {
   const [word, setWord] = useState(entry?.word ?? '');
   const [hint, setHint] = useState(entry?.hint ?? '');
   const [error, setError] = useState<string | null>(null);
   const [added, setAdded] = useState(0);
   const wordRef = useRef<TextInputInstance>(null);
   const hintRef = useRef<TextInputInstance>(null);

   /**
    * Validates the pair and optionally starts the next entry.
    * @param keepAdding Whether to clear and refocus the form after saving.
    * @returns Nothing; failures remain beside the entry fields.
    */
   function save(keepAdding: boolean): void {
      const problem = wordProblem({ word, hint }, existing);
      if (problem) {
         setError(problem);
         return;
      }
      onSave({ word: word.trim(), hint: hint.trim() }, keepAdding);
      if (keepAdding) {
         setWord('');
         setHint('');
         setError(null);
         setAdded((value) => value + 1);
         wordRef.current?.focus();
      }
   }

   return (
      <Sheet title={entry ? 'Editar palabra' : 'Agregar palabra'} onClose={onClose}>
         {added > 0 ? (
            <Text accessibilityLiveRegion="polite" style={layout.muted}>
               {added} {added === 1 ? 'palabra agregada' : 'palabras agregadas'}
            </Text>
         ) : null}
         <Text face="sans600">Palabra secreta</Text>
         <Field
            inputRef={wordRef}
            label="Palabra secreta"
            value={word}
            maxLength={MAX_WORD}
            placeholder="Café"
            onChange={(value) => {
               setWord(value);
               setError(null);
            }}
            onSubmit={() => hintRef.current?.focus()}
         />
         <Text face="sans600">Pista para el impostor</Text>
         <Field
            inputRef={hintRef}
            label="Pista para el impostor"
            value={hint}
            maxLength={MAX_HINT}
            placeholder="Bebida"
            onChange={(value) => {
               setHint(value);
               setError(null);
            }}
            onSubmit={() => save(entry === null)}
         />
         {error ? (
            <Text accessibilityRole="alert" style={layout.error}>
               {error}
            </Text>
         ) : null}
         <Action
            label={entry ? 'Guardar cambios' : 'Agregar palabra'}
            variant="primary"
            onPress={() => save(false)}
         />
         {!entry ? (
            <Action label="Agregar y escribir otra" variant="quiet" onPress={() => save(true)} />
         ) : null}
      </Sheet>
   );
}

/**
 * Reviews and adds a pasted collection of word and hint pairs.
 * @param props The collection and sheet actions.
 * @param props.existing Entries already in the package.
 * @param props.onSave Receives all validated pairs as one addition.
 * @param props.onClose Dismisses the import without changes.
 * @returns The bulk entry sheet with a preview and line validation.
 */
export function PackageBulkSheet({
   existing,
   onSave,
   onClose,
}: {
   existing: readonly WordEntry[];
   onSave: (words: WordEntry[]) => void;
   onClose: () => void;
}): ReactElement {
   const [text, setText] = useState('');
   const parsed = parseWordList(text, existing);
   return (
      <Sheet title="Pegar varias palabras" onClose={onClose}>
         <Text face="sans600">Palabra, pista</Text>
         <Field
            label="Palabras y pistas"
            value={text}
            onChange={setText}
            maxLength={50000}
            multiline
            placeholder={'Ejemplo, Así\nSiguiente, Así'}
            style={styles.bulkInput}
         />
         {text.trim() && parsed.error ? (
            <Text accessibilityRole="alert" style={layout.error}>
               {parsed.error}
            </Text>
         ) : null}
         {parsed.words ? (
            <>
               <Text face="sans600">
                  {parsed.words.length}{' '}
                  {parsed.words.length === 1 ? 'palabra lista' : 'palabras listas'} para agregar
               </Text>
               {parsed.words.slice(0, 3).map((entry) => (
                  <View key={entry.word} style={styles.preview}>
                     <Text face="sans600">{entry.word}</Text>
                     <Text style={layout.muted}>{entry.hint}</Text>
                  </View>
               ))}
            </>
         ) : null}
         <Action
            label={
               parsed.words
                  ? `Agregar ${parsed.words.length} ${parsed.words.length === 1 ? 'palabra' : 'palabras'}`
                  : 'Agregar palabras'
            }
            variant="primary"
            disabled={!parsed.words}
            onPress={() => {
               if (parsed.words) onSave(parsed.words);
            }}
         />
      </Sheet>
   );
}

const styles = StyleSheet.create({
   bulkInput: { minHeight: size.primaryButton * 3, fontSize: typeSize.body },
   preview: {
      paddingVertical: space.sm,
      gap: space.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: color.border,
   },
});
