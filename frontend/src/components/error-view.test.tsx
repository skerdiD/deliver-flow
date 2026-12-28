import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ErrorView } from "./error-view";
afterEach(cleanup);
it("preserves the error screen and an accessible retry action", () => {
  const reset = vi.fn();
  render(<ErrorView reset={reset} />);
  expect(
    screen.getByRole("heading", { name: "Something went wrong." }),
  ).toBeDefined();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reset).toHaveBeenCalledOnce();
});
