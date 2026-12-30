import ReactMarkdown, { type Components } from "react-markdown";

// The reply can be shaped by text planted in a document or an invoice, so it must not be able to
// send data out by itself. A browser requests an image as soon as it is shown, so images are never
// rendered: their address is printed as text. For a link, the address itself is what you click,
// so the words around it cannot hide where it goes.
const components: Components = {
  img: ({ src }) => (
    <span className="break-all text-muted-foreground">
      [Image not shown{typeof src === "string" && src ? `: ${src}` : ""}]
    </span>
  ),
  a: ({ href, children }) => {
    // <bdi> keeps text-direction characters in the label from reordering the address after it.
    const label = <bdi>{children}</bdi>;
    if (!href) return label;
    const link = (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="break-all underline"
      >
        {href}
      </a>
    );
    if (children === href) return link;
    return (
      <>
        {label} ({link})
      </>
    );
  },
};

/** The assistant's answer as Markdown, without images and with every link's full address shown. */
export function AssistantReply({ content }: { content: string }) {
  return <ReactMarkdown components={components}>{content}</ReactMarkdown>;
}
