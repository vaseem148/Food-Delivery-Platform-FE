// Names stand on sticks above their places. Where two would cover each other, the one whose place is further up in the
// picture gets a longer stick.
export interface Name {
  x: number;
  y: number;
  /** The name is on the left side of its stick. */
  left?: boolean;
  /** How long the stick is. */
  up: number;
}

/** `room` says how wide and how high a name is, with the air around it. */
export function apart<T extends Name>(names: T[], room: (name: T) => [number, number]): T[] {
  const set: { from: number; until: number; top: number; foot: number }[] = [];
  const sticks = new Map<T, number>();
  for (const name of names.toSorted((a, b) => b.y - a.y)) {
    const [long, high] = room(name);
    const from = name.left ? name.x - long : name.x;
    let foot = name.y - name.up;
    for (const other of set)
      if (from < other.until && other.from < from + long && foot > other.top && foot - high < other.foot) foot = other.top;
    set.push({ from, until: from + long, top: foot - high, foot });
    sticks.set(name, name.y - foot);
  }
  return names.map((name) => ({ ...name, up: sticks.get(name)! }));
}
