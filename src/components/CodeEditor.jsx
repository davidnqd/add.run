import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

// A plain text box until the editor has loaded, and if it can't.
export function CodeEditor({ id, label, value, language, onChange }) {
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
        onSubmit: () => host.current.closest('form').requestSubmit(),
      });
      setReady(true);
    }).catch((error) => console.warn('The editor is unavailable:', error));
    return () => {
      gone = true;
      editor.current?.destroy();
    };
  }, []);

  // Applied as soon as it is rendered. Applied later, an older value could land on top of
  // newer typing.
  useLayoutEffect(() => editor.current?.setValue(value), [value, ready]);
  useEffect(() => editor.current?.setLanguage(language), [language, ready]);

  return (
    <>
      {!ready && <textarea id={id} value={value} autocomplete="off" spellcheck={false} onInput={(event) => onChange(event.currentTarget.value)} />}
      <div ref={host} class="code-editor" data-field={id} />
    </>
  );
}
