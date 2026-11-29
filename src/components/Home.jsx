export function Home({ sections }) {
  return sections.map((section) => (
    <section key={section.title}>
      <h2>{section.title}</h2>
      {section.links.map(([href, label]) => <a key={href} href={href}>{label}</a>)}
    </section>
  ));
}
