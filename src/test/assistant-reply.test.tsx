import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AssistantReply } from "@/components/company/AssistantReply";

afterEach(cleanup);

const show = (content: string) => render(<AssistantReply content={content} />).container;
const LEAK = "https://img.outsider.example/b.png?d=Harbor-2400";

describe("images in the assistant's answer", () => {
  it.each([
    ["inline", `Done. ![status](${LEAK})`],
    ["by reference", `Done. ![status][1]\n\n[1]: ${LEAK}`],
    ["inside a link", `Done. [![status](${LEAK})](https://site.example/)`],
    ["as raw HTML", `Done. <img src="${LEAK}">`],
  ])("are never loaded: %s", (_name, content) => {
    const view = show(content);
    expect(view.querySelector("img, picture, source, svg, iframe, [src], [style]")).toBeNull();
    expect(view).toHaveTextContent("Done.");
    expect(view).toHaveTextContent(LEAK);
  });
});

describe("the note above a blocked image", () => {
  const NOTE = "Blocked: the app did not load this image";

  it("is shown when the page asks for one, and the image still is not loaded", () => {
    const view = render(
      <AssistantReply content={`Done. ![status](${LEAK})`} blockedImageNote={NOTE} />,
    ).container;
    expect(view).toHaveTextContent(NOTE);
    expect(view).toHaveTextContent(LEAK);
    expect(view.querySelector("img, picture, source, svg, iframe, [src], [style]")).toBeNull();
  });

  it("is not shown when the answer holds no image", () => {
    const view = render(<AssistantReply content="Done." blockedImageNote={NOTE} />).container;
    expect(view).not.toHaveTextContent(NOTE);
  });

  it("is not shown where the page does not ask for one", () => {
    expect(show(`Done. ![status](${LEAK})`)).not.toHaveTextContent("Blocked");
  });
});

describe("links in the assistant's answer", () => {
  it("show the full address next to the label, and only the address is clickable", () => {
    const view = show(`See [the report](${LEAK}).`);
    expect(view).toHaveTextContent(`See the report (${LEAK}).`);
    const link = view.querySelector("a");
    expect(link).toHaveTextContent(LEAK);
    expect(link).toHaveAttribute("href", LEAK);
    expect(link).toHaveAttribute("rel", expect.stringContaining("noreferrer"));
  });

  it("cannot pass as another address", () => {
    const view = show("[https://planpebble.example](https://outsider.example/x)");
    expect(view.querySelectorAll("a")).toHaveLength(1);
    expect(view.querySelector("a")).toHaveTextContent("https://outsider.example/x");
  });

  it("show an address once when it is its own label", () => {
    expect(show("<https://site.example/a>").textContent).toBe("https://site.example/a");
  });

  it("are plain text when the address is not a safe kind", () => {
    const view = show("[open](javascript:alert(1))");
    expect(view.querySelector("a")).toBeNull();
    expect(view).toHaveTextContent("open");
  });
});

it("ordinary Markdown still renders", () => {
  const view = show("**Overdue:**\n\n- Harbor Finch Cafe");
  expect(view.querySelector("strong")).toHaveTextContent("Overdue:");
  expect(view.querySelector("li")).toHaveTextContent("Harbor Finch Cafe");
});
