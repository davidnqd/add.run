// CodeMirror for the Data calculator. It lives in a shadow root, where its styles are
// constructed stylesheets rather than <style> tags, which the Content Security Policy blocks.
import { basicSetup } from 'codemirror';
import { Annotation, Compartment, EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { json } from '@codemirror/lang-json';
import { yaml } from '@codemirror/lang-yaml';
import { tags } from '@lezer/highlight';

const LANGUAGES = { json, yaml };
// Marks text put in by the app, which must not be reported back to it as typing.
const fromApp = Annotation.define();

// Colours come from the page's variables, so the editor follows light and dark.
const theme = EditorView.theme({
  '&': { color: 'var(--text)', backgroundColor: 'var(--field)', border: '1px solid var(--border)', borderRadius: '0.5rem', fontSize: '1rem' },
  '&.cm-focused': { outline: '2px solid var(--focus)', outlineOffset: '1px' },
  '.cm-scroller': { fontFamily: 'ui-monospace, Menlo, Consolas, monospace', minHeight: '10rem', maxHeight: '24rem' },
  '.cm-content': { caretColor: 'var(--text)' },
  '.cm-cursor': { borderLeftColor: 'var(--text)' },
  '.cm-gutters': { color: 'var(--muted)', backgroundColor: 'var(--button)', border: 'none', borderRadius: '0.5rem 0 0 0.5rem' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: 'transparent' },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection': { backgroundColor: 'var(--selected) !important' },
  '.cm-foldPlaceholder': { backgroundColor: 'var(--button)', color: 'var(--muted)', border: 'none' },
});

const highlight = HighlightStyle.define([
  { tag: [tags.propertyName, tags.definition(tags.propertyName)], color: 'var(--syntax-key)' },
  { tag: [tags.string, tags.content], color: 'var(--syntax-string)' },
  { tag: [tags.number, tags.bool, tags.null], color: 'var(--syntax-number)' },
  { tag: tags.comment, color: 'var(--muted)', fontStyle: 'italic' },
]);

export function createEditor(host, { value, language, label, onChange, onSubmit }) {
  const root = host.shadowRoot ?? host.attachShadow({ mode: 'open', delegatesFocus: true });
  const syntax = new Compartment();
  const view = new EditorView({
    root,
    parent: root,
    state: EditorState.create({
      doc: value,
      extensions: [
        // Ahead of the defaults, which would otherwise add a line.
        Prec.highest(keymap.of([{ key: 'Mod-Enter', run: () => (onSubmit(), true) }])),
        basicSetup,
        syntax.of(LANGUAGES[language]()),
        syntaxHighlighting(highlight),
        theme,
        EditorView.contentAttributes.of({ 'aria-label': label, autocapitalize: 'off', spellcheck: 'false' }),
        EditorView.updateListener.of((update) => {
          const typed = update.docChanged && !update.transactions.some((t) => t.annotation(fromApp));
          if (typed) onChange(update.state.doc.toString());
        }),
      ],
    }),
  });
  host.view = view;
  return {
    // Changes made elsewhere, such as restoring from history.
    setValue(next) {
      if (next === view.state.doc.toString()) return;
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: next }, annotations: fromApp.of(true) });
    },
    setLanguage(next) {
      view.dispatch({ effects: syntax.reconfigure(LANGUAGES[next]()) });
    },
    destroy: () => view.destroy(),
  };
}
