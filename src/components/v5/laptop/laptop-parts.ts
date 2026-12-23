/**
 * His laptop's parts, in the order the home page builds it, with what each part's label says.
 *
 * Sources (every word on a label comes from one of these):
 * - The machine itself, read on 2026-12-22 from Windows (WMI, powercfg, nvidia-smi): ROG Zephyrus G14 GA403WW; AMD
 *   Ryzen AI 9 HX 370, 12 cores and 24 threads; NVIDIA GeForce RTX 5080 Laptop GPU with 16 GB; 32 GB of LPDDR5X at
 *   8000 MT/s in four 8 GB packages; a 2 TB WD PC SN740 SSD; MediaTek Wi-Fi 7 MT7925; a Samsung 14-inch OLED
 *   (ATNA40CU05) at 2880 x 1800 and 120 Hz; an FHD webcam with an IR camera; a 73 Wh battery.
 * - ASUS's GA403 spec page, user manual and upgrade guide: the CNC aluminium chassis in Platinum White, the four-cell
 *   battery, the single-zone RGB keyboard backlight, the 11 bottom screws, Slash Lighting and its 68 dashes.
 * - Notebookcheck's GA403WW review: two fans with 84 + 42 blades, four heat pipes, liquid metal on the processor,
 *   the hinge's 135 degree limit, Slash Lighting's 28 white LEDs in 7 zones; ASUS's force-cancelling woofers and
 *   tweeters, and the keyboard's 1.7 mm travel.
 * Part names (top case, bottom cover, hinges) are plain words for what the part is.
 */

export type LaptopPart = {
  /** The model's object: `Part_<id>`, "Keyboard" for the keycaps, "Slash" for the lid's light strip. */
  id: string;
  label: string;
  detail?: string;
  /** Labels for things on this part (the chips on the board), at `Anchor_<anchor>`. */
  sub?: readonly { anchor: string; label: string; detail?: string }[];
  /** The part's own label sits at `Anchor_<anchor>` when given, else just above the part's middle. */
  anchor?: string;
};

/** In build order: the top case upside down and the inside into it, then the cover, then the outside. */
export const BUILD: readonly LaptopPart[] = [
  { id: "TopCase", label: "Top case", detail: "CNC aluminium, Platinum White" },
  { id: "KeyboardModule", label: "Keyboard module", detail: "Single-zone RGB, 1.7 mm travel" },
  { id: "Touchpad", label: "Touchpad", detail: "12.7 x 8 cm" },
  { id: "Tweeters", label: "Tweeters", detail: "Under the speaker grilles", anchor: "Tweeters" },
  {
    id: "Board",
    label: "Mainboard",
    anchor: "Board",
    sub: [
      { anchor: "Cpu", label: "AMD Ryzen AI 9 HX 370", detail: "12 cores, 24 threads" },
      { anchor: "Gpu", label: "NVIDIA GeForce RTX 5080", detail: "Laptop GPU, 16 GB" },
      { anchor: "Ram", label: "32 GB LPDDR5X", detail: "8000 MT/s, on the board's far side" },
    ],
  },
  { id: "Cooling", label: "Four heat pipes", detail: "Liquid metal on the processor", anchor: "Cooling" },
  { id: "FanL", label: "Two fans", detail: "84 + 42 blades each", anchor: "Fans" },
  { id: "FanR", label: "" },
  { id: "Wifi", label: "Wi-Fi 7 card", detail: "MediaTek MT7925", anchor: "Wifi" },
  { id: "Speakers", label: "Woofers", detail: "Force-cancelling, beside the battery", anchor: "Speakers" },
  { id: "Battery", label: "Battery", detail: "73 Wh, four cells", anchor: "Battery" },
  { id: "Ssd", label: "2 TB SSD", detail: "WD PC SN740", anchor: "Ssd" },
  { id: "BottomCover", label: "Bottom cover", detail: "11 screws" },
  { id: "Keyboard", label: "Keycaps", detail: "82 keys" },
  { id: "Hinge", label: "Hinge", detail: "Full-width barrel, opens to 135 degrees" },
  { id: "LidCover", label: "Lid", detail: "CNC aluminium" },
  { id: "Panel", label: "14-inch OLED", detail: "2880 x 1800, 120 Hz" },
  { id: "Bezel", label: "Bezel", detail: "FHD webcam with IR" },
  { id: "Slash", label: "Slash Lighting", detail: "68 windows, 7 zones of white light" },
];

/** Every label the home page shows, parts and the things on them, in build order. */
export type PartLabel = { key: string; part: string; anchor?: string; label: string; detail?: string; sub: boolean };

export const PART_LABELS: readonly PartLabel[] = BUILD.flatMap((p) => [
  ...(p.label ? [{ key: p.id, part: p.id, anchor: p.anchor, label: p.label, detail: p.detail, sub: false }] : []),
  ...(p.sub ?? []).map((s) => ({ key: `${p.id}.${s.anchor}`, part: p.id, anchor: s.anchor, label: s.label, detail: s.detail, sub: true })),
]);

/** Taken apart, the laptop lies upside down: the lid, its panel and bezel, the Slash, the keycaps and the hinge are
 * underneath, so their labels stay away. */
export const UNDER_WHEN_APART: ReadonlySet<string> = new Set(["Keyboard", "Hinge", "LidCover", "Panel", "Bezel", "Slash"]);

/** The labels seen while it is apart, numbered for the phone's legend (1, 2, 3 ... in build order). */
export const APART_LABELS: readonly PartLabel[] = PART_LABELS.filter((l) => !UNDER_WHEN_APART.has(l.part));
export const APART_NUMBER: ReadonlyMap<string, number> = new Map(APART_LABELS.map((l, i) => [l.key, i + 1]));
