import { ViewTransition } from "react";

/**
 * Every route change runs inside a transition, so this boundary animates the
 * page swap. Links tagged "nav-forward" or "nav-back" slide, a project
 * opened on the laptop's screen comes out of it ("zoom-in"); everything else
 * crossfades. The header sits outside (in the root layout) and stays put.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", "zoom-in": "zoom-in", default: "page-fade" }}
      exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", "zoom-in": "zoom-in", default: "page-fade" }}
      default="none"
    >
      {children}
    </ViewTransition>
  );
}
