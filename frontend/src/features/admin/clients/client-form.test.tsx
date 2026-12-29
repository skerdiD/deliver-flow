import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { ClientForm } from "./client-form";
import { createClientAction } from "./actions";
import { queryClient } from "@/lib/query-client";

afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.unstubAllGlobals();
});

function setup() {
  const router = createMemoryRouter(
    [
      {
        path: "/new",
        element: <ClientForm mode="create" submitAction={createClientAction} />,
      },
      { path: "/admin/clients", element: <p>Saved client list</p> },
    ],
    { initialEntries: ["/new"] },
  );
  const view = render(<RouterProvider router={router} />);
  return { router, ...view };
}

it("shows required field errors without issuing a request", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const { router, container } = setup();
  fireEvent.submit(container.querySelector("form")!);
  await waitFor(() =>
    expect(
      screen.getByLabelText("Client name").getAttribute("aria-invalid"),
    ).toBe("true"),
  );
  expect(fetch).not.toHaveBeenCalled();
  router.dispose();
});

it("retains input and re-enables the form after a real transport boundary failure", async () => {
  let resolve!: (response: Response) => void;
  const fetch = vi.fn(
    () =>
      new Promise<Response>((done) => {
        resolve = done;
      }),
  );
  vi.stubGlobal("fetch", fetch);
  const { router, container } = setup();
  fireEvent.change(screen.getByLabelText("Client name"), {
    target: { value: "Avery Cole" },
  });
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "avery@deliverflow.test" },
  });
  fireEvent.submit(container.querySelector("form")!);
  await waitFor(() =>
    expect(screen.getByLabelText("Client name").hasAttribute("disabled")).toBe(
      true,
    ),
  );
  resolve(
    new Response(
      JSON.stringify({
        error: {
          code: "OPERATION_FAILED",
          message: "We could not create the client. Please try again.",
        },
      }),
      { status: 500 },
    ),
  );
  await screen.findByText("We could not create the client. Please try again.");
  await waitFor(() =>
    expect(screen.getByLabelText("Client name").hasAttribute("disabled")).toBe(
      false,
    ),
  );
  expect((screen.getByLabelText("Client name") as HTMLInputElement).value).toBe(
    "Avery Cole",
  );
  expect(router.state.location.pathname).toBe("/new");
  expect(fetch).toHaveBeenCalledOnce();
  router.dispose();
});
