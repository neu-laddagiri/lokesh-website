import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { printTexture } from "@/components/v4/desk/kit/materials";
import {
  atlasCanvas,
  baseCanvas,
  cardCanvas,
  coinCanvas,
  dialCanvas,
  paintAtlas,
  paintBase,
  paintCard,
  paintCoin,
  paintDial,
  type Fonts,
} from "./paint";
import { glTFPrint, useLease } from "./parts";

/** Every print on the model: canvases made at full size from the start, painted again once the fonts are in. */
export type Prints = ReturnType<typeof makePrints>;

function makePrints(gl: THREE.WebGLRenderer, narrow: boolean) {
  // About 40 px a centimetre on the base on wide screens, 24 on phones.
  const ppc = narrow ? 24 : 40;
  const base = paintBase(baseCanvas(ppc), null, ppc);
  const dial = paintDial(dialCanvas(), null);
  const card = paintCard(cardCanvas(), null);
  const coin = paintCoin(coinCanvas(), null);
  const atlas = paintAtlas(atlasCanvas(), null);
  return {
    ppc,
    canvases: { base, dial, card, coin, atlas },
    base: glTFPrint(base, gl),
    dial: glTFPrint(dial, gl),
    card: glTFPrint(card, gl),
    coin: glTFPrint(coin, gl),
    // The atlas maps onto planes three builds, so it keeps three's own flipY.
    atlas: printTexture(atlas, gl),
  };
}

function repaint(p: Prints, f: Fonts) {
  paintBase(p.canvases.base, f, p.ppc);
  paintDial(p.canvases.dial, f);
  paintCard(p.canvases.card, f);
  paintCoin(p.canvases.coin, f);
  paintAtlas(p.canvases.atlas, f);
  for (const t of [p.base, p.dial, p.card, p.coin, p.atlas]) t.needsUpdate = true;
}

export function usePrints(fonts: Fonts | null, narrow: boolean) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const prints = useMemo(() => makePrints(gl, narrow), [gl, narrow]);
  useLease(prints);
  useEffect(() => {
    if (!fonts) return;
    repaint(prints, fonts);
    invalidate();
  }, [fonts, prints, invalidate]);
  return prints;
}

/** The materials, by the kit's role names (and a few the site adds). Coins and blocks make their own. */
export type Mats = ReturnType<typeof makeMats>;

function makeMats(p: Prints) {
  return {
    BasePrint: new THREE.MeshStandardMaterial({ map: p.base, roughness: 0.74 }),
    Ply: new THREE.MeshStandardMaterial({ color: "#dfc597", roughness: 0.78 }),
    PlyDark: new THREE.MeshStandardMaterial({ color: "#bf9c6a", roughness: 0.8 }),
    Graphite: new THREE.MeshStandardMaterial({ color: "#41454c", roughness: 0.5, metalness: 0.05 }),
    // Satin steel: part metal, so vertical faces (which reflect the studio's dark horizon) keep their grey.
    Steel: new THREE.MeshPhysicalMaterial({ color: "#c9cdd1", metalness: 0.6, roughness: 0.34 }),
    PanSteel: new THREE.MeshPhysicalMaterial({ color: "#d7dadd", metalness: 0.5, roughness: 0.3, clearcoat: 0.3, clearcoatRoughness: 0.2 }),
    DialPrint: new THREE.MeshStandardMaterial({ map: p.dial, roughness: 0.5 }),
    Accent: new THREE.MeshPhysicalMaterial({ color: "#ffd21f", roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    Birch: new THREE.MeshStandardMaterial({ color: "#e4cfa2", roughness: 0.66 }),
    Card: new THREE.MeshStandardMaterial({ color: "#ece7da", roughness: 0.83 }),
    CardPrint: new THREE.MeshStandardMaterial({ map: p.card, roughness: 0.8 }),
  };
}

export function useMats(prints: Prints) {
  const mats = useMemo(() => makeMats(prints), [prints]);
  useLease(mats);
  return mats;
}

export const matFor = (mats: Mats, role: string): THREE.Material => (mats as Record<string, THREE.Material>)[role] ?? mats.Steel;
