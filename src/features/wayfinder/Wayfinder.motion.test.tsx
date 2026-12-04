import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Wayfinder } from "./Wayfinder";
import { phoneStageSettings } from "@/features/phone-stage";
import { QUIET_SELECTORS } from "@/features/surface";

/*
 * Full motion. Framer reads the reduced-motion preference once per test
 * file, so these live apart from the static tests in Wayfinder.test.tsx.
 */
function media(stacked: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: stacked && query.includes("max-width"),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }));
}

const figure = () =>
  screen.getByRole("img", { name: /^Wayfinder's architecture/ });

describe("Wayfinder, in motion", () => {
  afterEach(() => {
    act(() => phoneStageSettings.set({ phoneStage: "compact" }));
  });

  it("pins the figure flush under the top bar", () => {
    media(false);
    render(<Wayfinder />);
    const stage = screen.getByTestId("wayfinder-stage");
    expect(stage).toHaveClass("sticky");
    expect(stage).toHaveAttribute("data-bar-flush");
    expect(document.querySelector(QUIET_SELECTORS[0])).toBe(figure());
  });

  it("follows the scroll, and scrolls the story to a card picked by its number, with the demo last", async () => {
    media(false);
    const user = userEvent.setup();
    const scrolled = vi.spyOn(window, "scrollTo");
    render(<Wayfinder />);
    const badges = screen.getAllByRole("button", {
      name: /^Show (the board taken apart|the live demo|part \d+,)/,
    });
    expect(badges[0]).toHaveAccessibleName("Show the board taken apart");
    expect(badges.at(-1)).toHaveAccessibleName("Show the live demo");

    await user.click(
      screen.getByRole("button", { name: "Show part 3, Supervisor agent" }),
    );
    expect(scrolled).toHaveBeenCalled();
  });

  it("pins the figure alone on the compact phone stage, with Try it on it jumping to the demo", async () => {
    media(true);
    const user = userEvent.setup();
    render(<Wayfinder />);
    expect(
      screen.queryByRole("button", { name: /^Wayfinder part/ }),
    ).toBeNull();
    // Each card still opens with its number and name, as the picker did.
    expect(
      screen.getByRole("button", { name: "Show part 3, Supervisor agent" })
        .nextElementSibling,
    ).toHaveTextContent("Supervisor agent");
    const stage = figure().closest("[data-compact]");
    if (!(stage instanceof HTMLElement)) throw new Error("no compact stage");
    const tryIt = within(stage).getByRole("button", { name: "Try it" });
    expect(tryIt).toHaveAttribute("aria-pressed", "false");
    const broughtUp = vi.spyOn(Element.prototype, "scrollIntoView");

    await user.click(tryIt);
    // In motion the story scrolls to the demo itself: no jump to the chat.
    expect(broughtUp).not.toHaveBeenCalled();
    expect(tryIt).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: "Show the live demo" }),
    ).toHaveAttribute("aria-current", "step");
    expect(screen.getByText("Live demo")).toBeInTheDocument();
  });
});
