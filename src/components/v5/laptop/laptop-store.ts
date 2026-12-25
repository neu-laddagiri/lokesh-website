/** What the page and the scene share. A store with methods: the scene reads it every frame, the page subscribes. */
export type LaptopSnapshot = {
  hover: number;
  selected: number;
  skill: string | null;
  version: number;
  /** Scroll through the opener, 0 to 1: the cards come out of the screen as it rises. */
  out: number;
  /** Taken apart: the top case lifts away from the inside, which lifts off the bottom cover. */
  apart: boolean;
  /** The filing cabinet's open drawer, or -1; the one whose button is being pointed at; and a project's card to bring up. */
  drawer: number;
  peek: number;
  card: number;
  /** The project being opened, or -1: the camera dives into its row on the screen, or into its card. */
  dive: number;
  diveFrom: "screen" | "card";
};

export function createLaptopStore() {
  const s: LaptopSnapshot = { hover: -1, selected: -1, skill: null, version: 0, out: 0, apart: false, drawer: -1, peek: -1, card: -1, dive: -1, diveFrom: "screen" };
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((f) => f());
  return {
    read: (): Readonly<LaptopSnapshot> => s,
    setHover(i: number) {
      s.hover = i;
    },
    select(i: number) {
      s.selected = i;
      s.version++;
      emit();
    },
    setOut(v: number) {
      if (Math.abs(v - s.out) < 1e-4) return;
      s.out = v;
      emit();
    },
    setApart(v: boolean) {
      s.apart = v;
      // The cabinet makes room for the parts.
      if (v) s.drawer = s.card = -1;
      emit();
    },
    setDrawer(i: number) {
      s.drawer = i;
      s.card = -1;
      if (i >= 0) s.apart = false;
      emit();
    },
    setPeek(i: number) {
      s.peek = i;
      emit();
    },
    setCard(i: number) {
      s.card = i;
      emit();
    },
    setDive(i: number, from: LaptopSnapshot["diveFrom"] = s.diveFrom) {
      s.dive = i;
      s.diveFrom = from;
      if (i < 0) s.card = -1;
      emit();
    },
    setSkill(k: string | null) {
      s.skill = k;
      s.version++;
      emit();
    },
    subscribe(f: () => void) {
      listeners.add(f);
      return () => {
        listeners.delete(f);
      };
    },
  };
}
export type LaptopStore = ReturnType<typeof createLaptopStore>;
