// A plain link: Ko-fi's widget script would run with access to what is typed into the tools.
// The same link as an icon, opening apart so that what was typed stays.
export const TipCup = () => (
  <a class="round cup" href="https://ko-fi.com/davidnqd" target="_blank" rel="noopener" aria-label="Tip Jar" title="Tip Jar">
    <img src="/assets/images/tip-cup.gif" alt="" width="48" height="48" />
  </a>
);

export const TipJar = () => <a class="tip" href="https://ko-fi.com/davidnqd">Tip Jar</a>;
