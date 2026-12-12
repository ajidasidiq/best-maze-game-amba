// Serves game/ locally so Emberwick can be played in desktop Chrome:
//   node serve.ts   then open the printed address.

import { readFileSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const gameDir = join(dirname(fileURLToPath(import.meta.url)), "game");
const port = Number(process.env.PORT || 8080);
const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

const server = createServer((request, response) => {
  const url = new URL(request.url || "/", "http://localhost");
  const relative = normalize(decodeURIComponent(url.pathname)).replace(/^[/\\]+/, "");
  const filePath = join(gameDir, relative === "" ? "index.html" : relative);
  if (!filePath.startsWith(gameDir)) {
    response.writeHead(403).end("Forbidden");
    return;
  }
  try {
    if (!statSync(filePath).isFile()) throw new Error("not a file");
    response.writeHead(200, { "content-type": types[extname(filePath)] || "application/octet-stream" });
    response.end(readFileSync(filePath));
  } catch {
    response.writeHead(404, { "content-type": "text/plain" }).end("Not found");
  }
});

server.listen(port, () => {
  console.log(`Emberwick is playable at http://localhost:${port}/`);
});
