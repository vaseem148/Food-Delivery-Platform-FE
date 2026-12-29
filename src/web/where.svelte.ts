// The address of a page inside one of the websites: /restaurant/history/214 is "history" and "214".
const partsOf = (path: string) => path.split('/').slice(2).filter(Boolean);

export class Where {
  readonly base: string;
  parts = $state.raw<string[]>(partsOf(location.pathname));
  page = $derived(this.parts[0] ?? '');

  constructor(base: string) {
    this.base = base;
    addEventListener('popstate', () => (this.parts = partsOf(location.pathname)));
  }
  to = (...parts: (string | number)[]) => [this.base, ...parts].join('/');
  go(...parts: (string | number)[]) {
    const path = this.to(...parts);
    if (path !== location.pathname) history.pushState(null, '', path);
    this.parts = partsOf(path);
  }
  /** For links: a plain click stays on the page, and everything else is up to the browser. */
  follow = (event: MouseEvent & { currentTarget: HTMLAnchorElement }) => {
    if (!plain(event)) return;
    event.preventDefault();
    this.go(...partsOf(event.currentTarget.pathname));
  };
}

export const plain = (event: MouseEvent) => !event.button && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
