// Writes every page of the site as real HTML after `vite build`, so search engines, link
// previews (LinkedIn, WhatsApp, Facebook) and visitors without JavaScript see the content,
// each page with its own title, description and canonical link. React takes the HTML over
// in the browser (src/main.tsx).
//
//   dist/index.html           home page
//   dist/<path>/index.html    every other page listed in public/sitemap.xml
//   dist/404.html             the not-found page, served by Vercel with a real 404 status
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";

const SITE = "https://www.radionyx.co.zw";
const root = resolve(fileURLToPath(import.meta.url), "..", "..");
const dist = join(root, "dist");
const ssrDir = join(root, "dist-ssr");
const { render } = await import(pathToFileURL(join(ssrDir, "entry-server.js")).href);

const template = readFileSync(join(dist, "index.html"), "utf8");
for (const mark of ["<!--head-->", "<!--app-html-->", "<!--/app-html-->"])
  if (!template.includes(mark)) throw new Error(`dist/index.html has no ${mark} placeholder`);

// the pages to write are the ones the sitemap lists
const paths = [...readFileSync(join(root, "public", "sitemap.xml"), "utf8").matchAll(/<loc>https?:\/\/[^/]+([^<]*)<\/loc>/g)]
  .map((m) => m[1].replace(/\/+$/, "") || "/");

// React puts the page's <title>, <meta> and <link> tags at the start of its output
// (<script> and <style> are not moved: React draws those in place and expects them there)
const HEAD_RUN = /^(?:<(?:title|meta|link)\b[^>]*>(?:[^<]*<\/title>)?)*/;

async function page(path) {
  const { html, notFound } = await render(path);
  const head = html.match(HEAD_RUN)[0];
  const body = html.slice(head.length);
  if (!body.includes("<main")) throw new Error(`${path} rendered no page content`);

  let tags = head
    .replace(/<meta charSet="utf-8"\/>|<meta name="viewport"[^>]*\/>/g, "") // already in index.html
    .replace(/></g, ">\n    <");
  if (!/<title>[^<]+<\/title>/.test(tags)) throw new Error(`${path} has no title`);
  if (!/name="description"/.test(tags)) throw new Error(`${path} has no description`);
  // pages that do not set these themselves get them from their address
  const url = SITE + (path === "/" ? "/" : path);
  if (!notFound && !/rel="canonical"/.test(tags)) tags += `\n    <link rel="canonical" href="${url}"/>`;
  if (!notFound && !/property="og:url"/.test(tags)) tags += `\n    <meta property="og:url" content="${url}"/>`;
  if (!/property="og:title"/.test(tags)) {
    const t = tags.match(/<title>([^<]*)<\/title>/)[1];
    tags += `\n    <meta property="og:title" content="${t}"/>`;
  }
  if (!/property="og:description"/.test(tags)) {
    const d = tags.match(/name="description" content="([^"]*)"/)[1];
    tags += `\n    <meta property="og:description" content="${d}"/>`;
  }
  if (!/property="og:image"/.test(tags)) tags += `\n    <meta property="og:image" content="${SITE}/og.jpg"/>`;
  if (!/name="twitter:card"/.test(tags)) tags += `\n    <meta name="twitter:card" content="summary_large_image"/>`;
  if (notFound && !/name="robots"/.test(tags)) tags += `\n    <meta name="robots" content="noindex"/>`;

  // tags only needed in the raw HTML (search engines, link previews) or written again by React
  // in the browser; main.tsx removes these copies before React takes over, so none are doubled
  tags = tags
    .replace(/<(title|meta)\b/g, "<$1 data-pre-head")
    .replace(/<link (?![^>]*rel="(?:stylesheet|preconnect)")/g, "<link data-pre-head ");

  const a = template.indexOf("<!--app-html-->"), b = template.indexOf("<!--/app-html-->") + "<!--/app-html-->".length;
  return (template.slice(0, a) + body + template.slice(b))
    .replace("<!--head-->", () => tags)
    .replace('<div id="root">', '<div id="root" data-pre>');
}

let n = 0;
for (const path of paths) {
  const file = path === "/" ? join(dist, "index.html") : join(dist, ...path.split("/").filter(Boolean), "index.html");
  mkdirSync(join(file, ".."), { recursive: true });
  writeFileSync(file, await page(path));
  n++;
}
writeFileSync(join(dist, "404.html"), await page("/this-page-does-not-exist"));
console.log(`prerender: wrote ${n} pages and 404.html`);

rmSync(ssrDir, { recursive: true, force: true });
