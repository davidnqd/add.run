import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import '@fontsource/caveat/latin-700.css';

// Where the arrow's tip sits in the drawing, so it can be lined up with its target.
const TIP_Y = 222;

// "Drop files here" chalked beside the calculator, pointing at `target`. Wide screens only, and
// only decoration: it takes no clicks, and screen readers skip it.
export function ChalkHint({ target }) {
  const hint = useRef(null);
  const [top, setTop] = useState(null);

  useLayoutEffect(() => {
    const place = () => {
      const box = hint.current?.parentElement?.querySelector(target);
      const main = hint.current?.parentElement;
      if (!box || !main) return;
      const middle = box.getBoundingClientRect().top + box.getBoundingClientRect().height / 2 - main.getBoundingClientRect().top;
      setTop(Math.round(middle - TIP_Y));
    };
    place();
    window.addEventListener('resize', place);
    const watch = new ResizeObserver(place);
    watch.observe(hint.current.parentElement);
    return () => {
      window.removeEventListener('resize', place);
      watch.disconnect();
    };
  }, [target]);

  return (
    <div class="chalk-hint" ref={hint} aria-hidden="true" style={top === null ? { visibility: 'hidden' } : { top: `${top}px` }}>
      <svg viewBox="0 0 220 260" width="220" height="260">
        <defs>
          {/* Rough, broken edges like chalk dragged across a board. */}
          <filter id="chalk-texture" x="-10%" y="-10%" width="120%" height="120%">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="7" result="grain" />
            <feDisplacementMap in="SourceGraphic" in2="grain" scale="3.5" result="rough" />
            <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" seed="3" result="speck" />
            <feColorMatrix in="speck" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.8 1.6" result="holes" />
            <feComposite in="rough" in2="holes" operator="in" />
          </filter>
        </defs>
        <g filter="url(#chalk-texture)" fill="none" stroke-linecap="round" stroke-linejoin="round">
          <text x="30" y="58" transform="rotate(-6 110 46)">Drop files</text>
          <text x="70" y="112" transform="rotate(-6 110 96)">here</text>
          <path d="M136 134 C 156 186, 112 210, 22 222" stroke-width="7" />
          <path d="M133 138 C 150 188, 108 208, 26 220" stroke-width="3" opacity="0.55" />
          <path d="M52 198 L 18 222 L 56 242" stroke-width="7" />
        </g>
      </svg>
    </div>
  );
}
