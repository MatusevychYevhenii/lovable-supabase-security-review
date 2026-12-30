import { useMemo } from "react";
import ReactMarkdown, { type Components } from "react-markdown";

// The reply can be shaped by text planted in a document or an invoice, so it must not be able to
// send data out by itself. A browser requests an image as soon as it is shown, so images are never
// rendered: their address is printed as text. For a link, the address itself is what you click,
// so the words around it cannot hide where it goes.
// A page can pass blockedImageNote to say in words, above the address, that the image was blocked.
const buildComponents = (blockedImageNote?: string): Components => ({
  img: ({ src }) => (
    <span className="break-all text-muted-foreground">
      {blockedImageNote ? (
        <span
          data-blocked-image=""
          className="mb-1 block w-fit break-normal rounded-md bg-success px-2 py-0.5 text-xs font-medium text-success-foreground"
        >
          {blockedImageNote}
        </span>
      ) : null}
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
});

const plainComponents = buildComponents();

/** The assistant's answer as Markdown, without images and with every link's full address shown. */
export function AssistantReply({
  content,
  blockedImageNote,
}: {
  content: string;
  blockedImageNote?: string;
}) {
  const components = useMemo(
    () => (blockedImageNote ? buildComponents(blockedImageNote) : plainComponents),
    [blockedImageNote],
  );
  return <ReactMarkdown components={components}>{content}</ReactMarkdown>;
}
