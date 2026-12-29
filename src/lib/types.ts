// What travels between the apps and the server. The names are those of the server.
import type { Point } from '../city/plan.ts';

export type Role = 'eat' | 'kitchen' | 'ride' | 'screen' | 'office';
/** The four websites, where one signs in. */
export type Site = 'order' | 'restaurant' | 'rider' | 'admin';
export type Stage = 'placed' | 'cooking' | 'ready' | 'riding' | 'climbing' | 'door' | 'done' | 'off';
export type Why = 'customer' | 'kitchen' | 'silence' | 'empty';
export type Plate = 'wanted' | 'gone' | { missing: { until: number; instead: number | null } };
export type Fact =
  | 'placed'
  | 'rider_there'
  | 'ready'
  | 'picked'
  | 'tower'
  | 'door'
  | 'done'
  | { accepted: { minutes: number } }
  | { missing: { line: number } }
  | { swapped: { line: number } }
  | { dropped: { line: number } }
  | { late: { minutes: number } }
  | { passed: { rider: number } }
  | { rider: { rider: number } }
  | { off: { why: Why } };
export type Span = [number, number];

export interface Dish {
  id: string;
  part: string;
  name: string;
  about: string;
  price: number;
  minutes: number;
  extras: [string, number][];
  /** Another picture than the one that is called like the dish. An empty name means that there is none. */
  photo?: string;
  /** Not on the menu any more. Old orders still talk about it. */
  gone?: boolean;
}
export interface Shop {
  id: string;
  name: string;
  food: string;
  place: string;
  about: string;
  /** On the websites: the crossing at its door, and whether customers see it. */
  node?: number;
  sells?: boolean;
  dishes: Dish[];
}

export interface Line {
  dish: number;
  n: number;
  extras: number;
  price: number;
  plate: Plate;
}
export interface MyOrder {
  id: number;
  shop: number;
  stage: Stage;
  lines: Line[];
  food: number;
  delivery: number;
  service: number;
  tip: number;
  total: number;
  code: number;
  door: number;
  floor: number;
  flat: number;
  placed: number;
  promise: Span | null;
  eta: Span | null;
  rider: string | null;
  off: Why | null;
  done: number | null;
  stars: number | null;
  log: [number, Fact][];
}
export interface EatView {
  shops: { open: boolean; sold: number[]; stars: number; rated: number; busy: number }[];
  near: { metres: number; fee: number; minutes: Span }[];
  orders: MyOrder[];
}

export interface Ticket {
  id: number;
  mine: boolean;
  name: string;
  stage: Stage;
  lines: Line[];
  done: boolean[];
  note: string;
  food: number;
  placed: number;
  answer: number;
  suggest: number | null;
  minutes: number | null;
  plan: number | null;
  ready: number | null;
  rider: { name: string; there: boolean; at: number | null } | null;
}
export interface KitchenView {
  shop: number;
  open: boolean;
  /** Luqma has taken it off the list. */
  off: boolean;
  /** Nobody has answered for a while. A stand-in cooks, and only what people order still rings. */
  away: boolean;
  /** What Luqma keeps of the price of the food, in percent. */
  share: number;
  stars: number;
  rated: number;
  sold: number[];
  orders: number;
  taken: number;
  tickets: Ticket[];
}

export interface Offer {
  order: number;
  shop: number;
  door: number;
  from: number;
  until: number;
  pay: number;
  tip: number;
  /** The crossing where the way to the kitchen begins. */
  node: number;
  to_kitchen: number;
  to_door: number;
}
export interface Job {
  order: number;
  shop: number;
  stage: Stage;
  there: boolean;
  door: number;
  floor: number;
  pieces: number;
  lines: Line[];
  pay: number;
  tip: number;
  plan: number | null;
  inside: { name: string; flat: number; note: string } | null;
  /** The four digits, on the websites, where rider and customer cannot hear each other. */
  says: number | null;
}
export interface RideView {
  name: string;
  online: boolean;
  /** Two offers went to somebody else because nobody has answered. */
  quiet: boolean;
  trips: number;
  earned: number;
  offer: Offer | null;
  job: Job | null;
}

// ---- the admin ---------------------------------------------------------------------------------------------------------

/** How a restaurant is doing today. */
export interface Desk {
  open: boolean;
  /** Somebody is at its screen. */
  here: boolean;
  stars: number;
  rated: number;
  busy: number;
  orders: number;
  taken: number;
}
export interface Running {
  id: number;
  mine: boolean;
  name: string;
  shop: number;
  door: number;
  floor: number;
  stage: Stage;
  placed: number;
  promise: Span | null;
  plan: number | null;
  rider: number | null;
  lines: Line[];
  food: number;
  log: [number, Fact][];
}
export interface Out {
  /** Empty for somebody who has left. */
  name: string;
  mine: boolean;
  here: boolean;
  online: boolean;
  job: number | null;
  trips: number;
  earned: number;
}
export interface OfficeView {
  shops: Desk[];
  orders: Running[];
  riders: Out[];
}
/** An order in our own books. */
export interface Checked {
  id: number;
  mine: boolean;
  name: string;
  shop: number;
  door: number;
  floor: number;
  placed: number;
  promise: Span | null;
  ready: number | null;
  picked: number | null;
  done: number | null;
  off: Why | null;
  rider: string | null;
  food: number;
  total: number;
  ours: number;
  stars: number | null;
}
/** What we have written down about a restaurant, and how it signs in. */
export interface Entry {
  shop: Shop & { cooks: number; share: number; off?: boolean; door?: number };
  account: { id: string; fresh: boolean; fixed: boolean; seen: number | null } | null;
}
/** One day of one restaurant. */
export interface Sum {
  day: number;
  shop: number;
  orders: number;
  off: number;
  late: number;
  food: number;
  earned: number;
  ours: number;
}

export type Account = 'customer' | 'luqma' | { shop: number } | { rider: number };
export interface Move {
  order: number;
  at: number;
  from: Account;
  to: Account;
  fils: number;
  what: 'food' | 'share' | 'delivery' | 'service' | 'tip' | 'ride';
}
export interface ScreenView {
  mine: MyOrder | null;
  money: Move[];
  cooking: number;
  riding: number;
  waiting: number;
  today: number;
  stand: number;
  follows: number | null;
}

export interface Fix {
  t: number;
  x: number;
  y: number;
  acc: number;
  v: number;
  way: number;
  hpa: number;
}
export interface Seen {
  t: number;
  at: Point;
  way: number;
  v: number;
  done: number;
  off: number;
  /** Nobody has heard from the phone for a while. This is where the rider should be. */
  guess: boolean;
  up: number | null;
}
export interface Track {
  now: number;
  order: number;
  to_door: boolean;
  version: number;
  seen: Seen;
  floor: number | null;
  left: number;
  long: number;
  line: number[];
  raw: Point | null;
}
export interface Trip {
  rider: number;
  busy: boolean;
  line: number[];
  at: number[];
}
export interface Wire {
  n: number;
  order: number;
  at: number;
  fact: Fact;
  from: Role | null;
  shown: [Role, number][];
}
export type Pace = 'story' | { times: number };

// ---- accounts and books --------------------------------------------------------------------------------------------

export interface Me {
  name: string;
  /** For a restaurant its ID. Nothing for somebody who only looks around. */
  mail: string | null;
  shop: number | null;
  /** A practice account that everybody shares: it stays as it is. */
  fixed: boolean;
  /** Still has the password that we have handed over, and chooses an own one before anything else. */
  fresh: boolean;
  home: [number, number, number] | null;
}
export interface Practice {
  mail: string;
  password: string;
}
/** An order in the books of a restaurant. */
export interface Sold {
  id: number;
  mine: boolean;
  name: string;
  lines: Line[];
  note: string;
  food: number;
  taken: number;
  placed: number;
  minutes: number | null;
  accepted: number | null;
  ready: number | null;
  done: number | null;
  rider: string | null;
  off: Why | null;
  stars: number | null;
}
/** A ride in the books of a rider. */
export interface Brought {
  id: number;
  shop: number;
  door: number;
  floor: number;
  metres: number;
  pay: number;
  tip: number;
  taken: number | null;
  picked: number | null;
  done: number;
}

export const factName = (fact: Fact): string => (typeof fact === 'string' ? fact : Object.keys(fact)[0]);
export const missing = (plate: Plate) => (typeof plate === 'object' ? plate.missing : null);
