// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { mountActionMenu } from "../lib/action-menu";
import { defaultActions, takeSelectionAction } from "../lib/actions";
const mountSelectionMenuPreferences = (preferences: { showNative: boolean; showFeedback: boolean; feedbackFirst: boolean }) => {
  const actions = defaultActions.slice(0, 2).map((action) => ({ ...action,
    placement: (action.kind === "native" ? preferences.showNative : preferences.showFeedback) ? "inline" as const : "hidden" as const,
  }));
  return mountActionMenu(preferences.feedbackFirst ? actions.reverse() : actions);
};

let dispose: (() => void) | undefined;
afterEach(() => {
  dispose?.();
  dispose = undefined;
  document.body.innerHTML = "";
});

function menu() {
  const wrapper = document.createElement("div");
  wrapper.setAttribute("data-radix-popper-content-wrapper", "");
  wrapper.innerHTML = `<div data-state="open"><div data-action="native"><button class="select-none">Add to chat</button></div><div data-action="feedback"><span aria-hidden="true"></span><button class="select-none">Feedback</button></div></div>`;
  document.body.append(wrapper);
  return {
    root: wrapper.firstElementChild as HTMLElement,
    native: wrapper.querySelector<HTMLElement>('[data-action="native"]')!,
    feedback: wrapper.querySelector<HTMLElement>('[data-action="feedback"]')!,
  };
}

const actionRow = (root: HTMLElement, id: string) => root.querySelector<HTMLElement>(`[data-action-id="${id}"]`);

describe("selection menu preferences", () => {
  it.each([
    [true, true], [false, true], [true, false], [false, false],
  ])("shows native=%s and feedback=%s without hiding other actions", (showNative, showFeedback) => {
    const elements = menu();
    dispose = mountSelectionMenuPreferences({ showNative, showFeedback, feedbackFirst: false });
    expect(elements.native.style.display).toBe("none");
    expect(elements.feedback.style.display).toBe("none");
    expect(actionRow(elements.root, "native") !== null).toBe(showNative);
    expect(actionRow(elements.root, "quote") !== null).toBe(showFeedback);
    expect(elements.root.style.display).toBe(showNative || showFeedback ? "" : "none");
  });

  it("puts Feedback first and restores styles when disabled", () => {
    const elements = menu();
    dispose = mountSelectionMenuPreferences({ showNative: true, showFeedback: true, feedbackFirst: true });
    expect(actionRow(elements.root, "quote")!.style.order).toBe("0");
    expect(actionRow(elements.root, "native")!.style.order).toBe("1");
    dispose();
    expect(actionRow(elements.root, "quote")).toBeNull();
    expect(elements.native.style.display).toBe("");
    expect(elements.feedback.style.display).toBe("");
  });

  it("applies preferences to newly opened menus", async () => {
    dispose = mountSelectionMenuPreferences({ showNative: false, showFeedback: true, feedbackFirst: false });
    const elements = menu();
    await new Promise<void>((resolve) => queueMicrotask(resolve));
    expect(actionRow(elements.root, "native")).toBeNull();
    expect(actionRow(elements.root, "quote")!.querySelector("span")).toBeNull();
  });

  it("leaves other popovers and message action bars unchanged", () => {
    document.body.innerHTML = '<div data-radix-popper-content-wrapper><div data-state="open"><button>Feedback</button></div></div><div><button class="select-none">Feedback</button></div>';
    dispose = mountSelectionMenuPreferences({ showNative: false, showFeedback: false, feedbackFirst: true });
    expect(document.querySelectorAll('[style*="none"]')).toHaveLength(0);
  });
});

it("passes clicks on the plugin's Add to chat button to BB's hidden button", () => {
  const elements = menu();
  let clicked = 0;
  elements.native.querySelector("button")!.addEventListener("click", () => { clicked += 1; });
  dispose = mountActionMenu(defaultActions);
  actionRow(elements.root, "native")!.querySelector("button")!.click();
  expect(clicked).toBe(1);
});

it("shows each action's icon before its name", () => {
  const elements = menu();
  const iconFor = (action: { id: string }) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.dataset.icon = action.id;
    return svg;
  };
  dispose = mountActionMenu(defaultActions.map((action) => action.id === "agree" ? { ...action, placement: "inline" as const } : action), iconFor);
  const agree = actionRow(elements.root, "agree")!.querySelector("button")!;
  expect(agree.textContent).toBe("Agree");
  expect(agree.firstElementChild!.getAttribute("data-icon")).toBe("agree");
  const quote = actionRow(elements.root, "quote")!.querySelector("button")!;
  expect(quote.textContent).toBe("Quote");
  expect(quote.querySelector("svg")).not.toBeNull();
  const panelItem = Array.from(elements.root.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find((button) => button.textContent === "Do in a new bb thread")!;
  expect(panelItem.querySelector("svg")!.dataset.icon).toBe("new-thread");
});

it("adds custom actions and proxies overflow choices through the captured Feedback action", () => {
  const elements = menu();
  let selected: string | undefined;
  elements.feedback.querySelector("button")!.addEventListener("click", () => { selected = takeSelectionAction()?.id; });
  dispose = mountActionMenu(defaultActions.map((action) => ({ ...action, placement: action.id === "agree" ? "inline" : action.placement })));
  const agree = Array.from(elements.root.querySelectorAll("button")).find((button) => button.textContent === "Agree")!;
  agree.click();
  expect(selected).toBe("agree");
  const more = elements.root.querySelector<HTMLButtonElement>('[aria-label="More actions"]')!;
  const panel = elements.root.querySelector<HTMLElement>('[role="menu"]')!;
  more.getBoundingClientRect = () => ({ right: 600, top: 100, bottom: 120 }) as DOMRect;
  panel.getBoundingClientRect = () => ({ width: 200, height: 100 }) as DOMRect;
  more.click();
  expect(panel.style.inset).toBe("auto");
  expect(panel.style.left).toBe("400px");
  expect(panel.style.top).toBe("126px");
  expect(panel.hidden).toBe(false);
  const child = Array.from(panel.querySelectorAll("button")).find((button) => button.textContent === "Do in a new bb thread")!;
  child.click();
  expect(selected).toBe("new-thread");
  expect(panel.hidden).toBe(true);
  dispose();
  expect(elements.root.querySelector('[aria-label="More actions"]')).toBeNull();
  expect(elements.root.children).toHaveLength(2);
  expect(elements.feedback.style.display).toBe("");
});


it("has no leading divider when the native action is hidden and More is available", () => {
  const elements = menu();
  dispose = mountActionMenu(defaultActions.map((action) => ({ ...action, placement: action.id === "native" ? "hidden" : action.id === "agree" ? "inline" : action.placement })));
  const visibleSeparators = (row: HTMLElement) => Array.from(row.querySelectorAll<HTMLElement>(':scope > span[aria-hidden="true"]')).filter((separator) => separator.style.display !== "none");
  expect(visibleSeparators(actionRow(elements.root, "quote")!)).toHaveLength(0);
  const agreeRow = Array.from(elements.root.children).find((row) => row.querySelector(":scope > button")?.textContent === "Agree") as HTMLElement;
  expect(visibleSeparators(agreeRow)).toHaveLength(1);
  const moreRow = elements.root.querySelector('[aria-label="More actions"]')!.parentElement!;
  expect(visibleSeparators(moreRow)).toHaveLength(1);
  expect(elements.root.querySelector('[role="menu"] > span')).toBeNull();
});

it("keeps the toolbar in place while the More panel is open", () => {
  const elements = menu();
  dispose = mountActionMenu(defaultActions);
  const wrapper = elements.root.parentElement!;
  const more = elements.root.querySelector<HTMLButtonElement>('[aria-label="More actions"]')!;
  let left = 10;
  let top = 700;
  wrapper.getBoundingClientRect = () => ({ left, top }) as DOMRect;
  const frames: FrameRequestCallback[] = [];
  const requestFrame = window.requestAnimationFrame;
  window.requestAnimationFrame = (callback) => frames.push(callback);
  try {
    more.click();
    left = 150;
    top = 680;
    frames.shift()!(0);
    expect(elements.root.style.translate).toBe("-140px 20px");
    more.click();
    expect(elements.root.style.translate).toBe("");
  } finally {
    window.requestAnimationFrame = requestFrame;
  }
});
