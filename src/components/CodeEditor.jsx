import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

// The editor owns its text: it reports typing, and the app writes into it only when
// `revision` changes (restore, use as input, format, clear). There is no two-way sync.
export function CodeEditor({ id, label, value, revision, language, onChange }) {
  const host = useRef(null);
  const editor = useRef(null);
  const latest = useRef({});
  const [ready, setReady] = useState(false);
  latest.current = { value, language, onChange };

  useEffect(() => {
    let gone = false;
    import('../editor.js').then(({ createEditor }) => {
      if (gone) return;
      editor.current = createEditor(host.current, {
        value: latest.current.value,
        language: latest.current.language,
        label,
        onChange: (text) => latest.current.onChange(text),
        onSubmit: () => host.current.closest('main').querySelector('form').requestSubmit(),
      });
      host.current.controls = editor.current;
      setReady(true);
    }).catch((error) => console.warn('The editor is unavailable:', error));
    return () => {
      gone = true;
      editor.current?.destroy();
    };
  }, []);

  useLayoutEffect(() => editor.current?.setValue(latest.current.value), [revision]);
  useEffect(() => editor.current?.setLanguage(language), [language, ready]);

  return (
    <>
      {!ready && <textarea id={id} value={value} autocomplete="off" spellcheck={false} onInput={(event) => onChange(event.currentTarget.value)} />}
      <div ref={host} class="code-editor" data-field={id} />
    </>
  );
}
