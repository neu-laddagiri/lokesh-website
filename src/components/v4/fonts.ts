import { Archivo, Geist_Mono } from "next/font/google";

/**
 * v4 type. Archivo is variable in width (62 to 125) and weight (100 to 900),
 * so headlines can squeeze, stretch, and react to the pointer without a
 * second family. Geist Mono carries labels, figures, and captions.
 */
export const display = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-v4-display",
  display: "swap",
});

export const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-v4-mono",
  display: "swap",
});
