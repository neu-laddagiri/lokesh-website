/** What the page and the scene share. A store with methods: the scene reads it every frame, the page subscribes. */
export type LaptopSnapshot = {
  hover: number;
  selected: number;
  skill: string | null;
  version: number;
  /** Scroll through the opener, 0 to 1: the cards come out of the screen as it rises. */
  out: number;
};

export function createLaptopStore() {
  const s: LaptopSnapshot = { hover: -1, selected: -1, skill: null, version: 0, out: 0 };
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
