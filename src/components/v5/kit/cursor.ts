/**
 * Shows a cursor over a scene. It goes on the stage, never on the canvas: events are read on the stage and the canvas
 * lets the pointer through, so a cursor set on the canvas is never seen. Links and buttons on the stage keep their own.
 */
export function setCursor(stage: HTMLElement | null, cursor: string) {
  if (stage && stage.style.cursor !== cursor) stage.style.cursor = cursor;
}
