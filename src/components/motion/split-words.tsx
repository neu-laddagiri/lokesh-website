import type { ElementType } from "react";

type SplitWordsProps = {
  text: string;
  as?: ElementType;
  className?: string;
  id?: string;
};

/**
 * A heading whose words rise out of a mask, one after another, the first time
 * it scrolls into view. Server-rendered: every word is in the HTML, and the
 * hidden state only applies once scripts have run (see globals.css).
 */
export function SplitWords({ text, as: Tag = "span", className, id }: SplitWordsProps) {
  const words = text.split(" ");
  return (
    <Tag className={className} id={id} data-split="">
      {words.map((word, i) => (
        <span key={`${word}-${i}`} className="split-word">
          <span style={{ "--i": i } as React.CSSProperties}>{word}</span>
          {i < words.length - 1 ? " " : null}
        </span>
      ))}
    </Tag>
  );
}
