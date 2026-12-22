import * as THREE from "three";

/**
 * Plain stand-ins for the Blender kit's parts (same names, sizes and origins as tools/blender/v5/build_costco_kit.py),
 * for developing the site while the kit is modelled, and as a fallback if the kit fails to load.
 */
type Part = { geometry: THREE.BufferGeometry; role: string }[];

const box = (w: number, h: number, d: number, x = 0, y = h / 2, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const cyl = (r: number, h: number, seg = 16, y = h / 2) => new THREE.CylinderGeometry(r, r, h, seg).translate(0, y, 0);

export function standInKit(): Map<string, Part> {
  const k = new Map<string, Part>();
  const one = (name: string, geometry: THREE.BufferGeometry, role = "White") => k.set(`Proto_${name}`, [{ geometry, role }]);
  one("Column", box(0.35, 10.5, 0.35), "Graphite");
  one("Girder", box(14.5, 0.8, 0.3), "Graphite");
  one("Joist", box(12.5, 0.9, 0.12, 0, 0.45).rotateY(0), "Graphite");
  one("WallPanel", box(9, 10.8, 0.22), "Concrete");
  one("WallPanelDock", box(9, 10.8, 0.22), "Concrete");
  one("WallPanelEntry", box(9, 10.8, 0.22), "Glass");
  one("RoofStrip", box(14.5, 0.3, 12.5), "White");
  one("SolarPanel", box(2, 0.12, 1, 0, 0.35), "Solar");
  one("HVAC", box(4, 1.6, 2), "White");
  one("Canopy", box(24, 0.3, 8, 0, 4.5), "White");
  one("FoodTable", box(1.8, 0.75, 1.8), "White");
  one("LockerBank", box(6, 2.2, 0.8), "Accent");
  one("Checkout", box(6, 0.95, 1.2), "White");
  one("RackBay", box(2.8, 6, 1.2), "Graphite");
  one("Pallet", box(1.2, 1.4, 1), "White");
  one("Cooler", box(20, 4, 8), "White");
  one("Tank", cyl(2.25, 6, 24), "White");
  one("EVCharger", box(0.4, 1.6, 0.3), "Accent");
  one("Tree", new THREE.IcosahedronGeometry(2.6, 1).translate(0, 4.4, 0), "White");
  one("Car", box(1.8, 1.4, 4.6), "White");
  one("Truck", box(2.5, 4, 16), "White");
  one("Figure", cyl(0.25, 1.75, 8), "White");
  one("Stake", box(0.05, 0.9, 0.05), "Accent");
  one("StallStop", box(1.8, 0.12, 0.15), "Concrete");
  one("CraneMast", box(1.6, 30, 1.6), "Accent");
  one("CraneJib", box(57, 1.4, 1.2, 16.5, 0), "Accent");
  one("CraneHook", box(0.6, 1, 0.6, 0, -1), "Graphite");
  return k;
}
