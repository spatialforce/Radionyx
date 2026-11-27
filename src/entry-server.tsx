import { renderToString } from "react-dom/server";
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { getRouter } from "./router";

/* Used only at build time (tools/prerender.mjs). Each page is written out as plain HTML so
   search engines, link previews and visitors without JavaScript see the real content and
   each page's own title and description. In the browser React takes over (main.tsx). */

export async function render(path: string) {
  const router = getRouter();
  router.update({ ...router.options, history: createMemoryHistory({ initialEntries: [path] }) });
  await router.load();
  const html = renderToString(<RouterProvider router={router} />);
  // an unknown address matches only the root layout, which then shows its not-found page
  const notFound = router.state.matches.every((m) => m.routeId === "__root__") || router.state.matches.some((m) => m.status === "notFound");
  return { html, notFound };
}
