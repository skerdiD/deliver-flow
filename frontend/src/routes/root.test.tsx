import { afterEach, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { RootLayout, NotFound } from "./root";
import { useAppNavigation } from "@/lib/navigation";

afterEach(cleanup);

it("retains generated not-found metadata and divider styling", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  const router = createMemoryRouter(
    [
      {
        Component: RootLayout,
        children: [
          { path: "*", Component: NotFound, handle: { notFound: true } },
        ],
      },
    ],
    { initialEntries: ["/missing-page"] },
  );
  render(<RouterProvider router={router} />);
  await screen.findByRole("heading", { name: /^404$/ });
  expect(document.title).toBe("DeliverFlow");
  expect(
    document.querySelector('meta[name="robots"]')?.getAttribute("content"),
  ).toBe("noindex");
  expect(
    getComputedStyle(screen.getByRole("heading", { name: /^404$/ }))
      .borderRightColor,
  ).toBe("rgba(0, 0, 0, 0.3)");
  router.dispose();
});

it("preserves dashboard scroll for range changes, resets for pages and restores history", async () => {
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
  function Dashboard() {
    const navigation = useAppNavigation();
    return (
      <div className="dashboard-theme">
        <main>
          <button
            onClick={() =>
              navigation.replace("/analytics?range=3m", { scroll: false })
            }
          >
            Change range
          </button>
          <button onClick={() => navigation.push("/settings")}>Settings</button>
          <Outlet />
        </main>
      </div>
    );
  }
  const router = createMemoryRouter(
    [
      {
        Component: RootLayout,
        children: [
          {
            Component: Dashboard,
            children: [
              { path: "analytics", element: <p>Analytics</p> },
              { path: "settings", element: <p>Workspace</p> },
            ],
          },
        ],
      },
    ],
    { initialEntries: ["/analytics?range=6m"] },
  );
  const { container } = render(<RouterProvider router={router} />);
  const main = container.querySelector("main")!;
  main.scrollTop = 480;
  fireEvent.click(screen.getByText("Change range"));
  await waitFor(() => expect(router.state.location.search).toBe("?range=3m"));
  expect(main.scrollTop).toBe(480);
  fireEvent.click(screen.getByText("Settings", { selector: "button" }));
  await screen.findByText("Workspace");
  expect(main.scrollTop).toBe(0);
  await router.navigate(-1);
  await screen.findByText("Analytics");
  expect(main.scrollTop).toBe(480);
  router.dispose();
});
