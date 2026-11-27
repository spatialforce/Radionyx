
import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { Analytics } from "@vercel/analytics/react";
import { getRouter } from "./router";
import "./styles.css";

const router = getRouter();

const root = document.getElementById("root")!;
const app = (
  <React.StrictMode>
    <RouterProvider router={router} />
    <Analytics />
  </React.StrictMode>
);

// Built pages already hold the page as HTML (tools/prerender.mjs): take it over in place.
// In npm run dev the page only has the loading screen, so draw it from scratch.
router.load().then(() => {
  if (root.hasAttribute("data-pre")) {
    // match the server tree (no Suspense wrapper) and let React own the head tags it writes
    (router as unknown as { ssr: object }).ssr = { manifest: undefined };
    document.head.querySelectorAll("[data-pre-head]").forEach((el) => el.remove());
    ReactDOM.hydrateRoot(root, app);
  }
  else ReactDOM.createRoot(root).render(app);
});
