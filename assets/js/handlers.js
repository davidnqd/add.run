// One entry per generator page, named by the page's `handler` front matter.
export const handlers = {
  uuid: () => crypto.randomUUID(),
};
