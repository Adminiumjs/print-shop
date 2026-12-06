/** A legal text's small Markdown (legal-kit's `parse`), drawn as text nodes: the legal pages and "How your contract is made". */
import type { Block, Inline } from "@adminiumjs/legal-kit";

/** A line of a text: its words, and its links to web, e-mail and phone addresses (legal-kit keeps no other). */
export function Words({ parts }: { parts: readonly Inline[] }) {
  return parts.map((part, i) =>
    part.kind === "link" ? (
      <a key={i} href={part.href} rel="noopener noreferrer" target={part.href.startsWith("http") ? "_blank" : undefined}>
        {part.text}
      </a>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}

/** One part's blocks, as text nodes: a heading inside a part is an `h3`, the part's own is drawn by the page. */
export function Blocks({ blocks }: { blocks: readonly Block[] }) {
  return blocks.map((block, i) => {
    if (block.kind === "heading") return <h3 key={i}>{block.text}</h3>;
    if (block.kind === "para") {
      return (
        <p key={i}>
          <Words parts={block.text} />
        </p>
      );
    }
    const items = block.items.map((item, j) => (
      <li key={j}>
        <Words parts={item} />
      </li>
    ));
    return block.ordered ? <ol key={i}>{items}</ol> : <ul key={i}>{items}</ul>;
  });
}
