/**
 * His laptop's parts, in the order the home page builds it, with what each part's label says.
 *
 * Sources (every word on a label comes from one of these):
 * - The machine itself, read on 2026-12-22 from Windows (WMI, powercfg, nvidia-smi): ROG Zephyrus G14 GA403WW; AMD
 *   Ryzen AI 9 HX 370, 12 cores and 24 threads; NVIDIA GeForce RTX 5080 Laptop GPU with 16 GB; 32 GB of LPDDR5X at
 *   8000 MT/s in four 8 GB packages; a 2 TB WD PC SN740 SSD; MediaTek Wi-Fi 7 MT7925; a Samsung 14-inch OLED
 *   (ATNA40CU05) at 2880 x 1800 and 120 Hz; an FHD webcam with an IR camera; a 73 Wh battery.
 * - ASUS's G14 (2025) spec page: Slash Lighting on the lid, and the Platinum White finish.
 * Part names (top case, bottom cover, hinge) are plain words for what the part is.
 */

export type LaptopPart = {
  /** The model's object: `Part_<id>`, "Keyboard" for the keys, "Slash" for the lid's light strip. */
  id: string;
  label: string;
  detail?: string;
  /** Labels for things on this part (the chips on the board), at `Anchor_<anchor>`. */
  sub?: readonly { anchor: string; label: string; detail?: string }[];
  /** The part's own label sits at `Anchor_<anchor>` when given, else above the part's middle. */
  anchor?: string;
};

export const BUILD: readonly LaptopPart[] = [
  { id: "BottomCover", label: "Bottom cover", detail: "Platinum White" },
  { id: "Battery", label: "Battery", detail: "73 Wh", anchor: "Battery" },
  {
    id: "Board",
    label: "Mainboard",
    anchor: "Board",
    sub: [
      { anchor: "Cpu", label: "AMD Ryzen AI 9 HX 370", detail: "12 cores, 24 threads" },
      { anchor: "Gpu", label: "NVIDIA GeForce RTX 5080", detail: "Laptop GPU, 16 GB" },
      { anchor: "Ram", label: "32 GB LPDDR5X", detail: "8000 MT/s, four packages" },
    ],
  },
  { id: "Ssd", label: "2 TB SSD", detail: "WD PC SN740", anchor: "Ssd" },
  { id: "Wifi", label: "Wi-Fi 7 card", detail: "MediaTek MT7925", anchor: "Wifi" },
  { id: "Cooling", label: "Cooling", anchor: "Cooling" },
  { id: "FanL", label: "Fans", detail: "One each side", anchor: "Fans" },
  { id: "FanR", label: "" },
  { id: "Speakers", label: "Speakers", anchor: "Speakers" },
  { id: "TopCase", label: "Top case", detail: "Platinum White" },
  { id: "Keyboard", label: "Keyboard" },
  { id: "Touchpad", label: "Touchpad" },
  { id: "Hinge", label: "Hinge" },
  { id: "LidCover", label: "Lid" },
  { id: "Panel", label: "14-inch OLED", detail: "2880 x 1800, 120 Hz" },
  { id: "Bezel", label: "Bezel", detail: "FHD webcam with IR" },
  { id: "Slash", label: "Slash Lighting" },
];

/** Every label the home page shows, parts and the things on them, in build order. */
export type PartLabel = { key: string; part: string; anchor?: string; label: string; detail?: string; sub: boolean };

export const PART_LABELS: readonly PartLabel[] = BUILD.flatMap((p) => [
  ...(p.label ? [{ key: p.id, part: p.id, anchor: p.anchor, label: p.label, detail: p.detail, sub: false }] : []),
  ...(p.sub ?? []).map((s) => ({ key: `${p.id}.${s.anchor}`, part: p.id, anchor: s.anchor, label: s.label, detail: s.detail, sub: true })),
]);
