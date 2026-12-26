"use client";

import { Component, type ComponentType, type ReactNode } from "react";
import { sceneFailed } from "./hooks";

/*
 * A scene can fail on its own: its model never arrives, or its code is gone because a new version of the site went
 * out while the page was open. Without a guard that error climbs to the page and takes the words with it. No three.js
 * here: the page's own bundle uses this.
 */

class Guard extends Component<{ onFail: () => void; instead: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    return this.state.failed ? this.props.instead : this.props.children;
  }
}

/**
 * A lazily loaded part that may fail without taking the page along. When it does, it draws `Instead` or nothing, and
 * `useWebGL(ThatPart)` turns false, so the chapter around it shows what it shows without WebGL.
 */
export function guarded<P extends object>(Part: ComponentType<P>, Instead?: ComponentType): ComponentType<P> {
  function Guarded(props: P) {
    return (
      <Guard onFail={() => sceneFailed(Guarded)} instead={Instead ? <Instead /> : null}>
        <Part {...props} />
      </Guard>
    );
  }
  return Guarded;
}
