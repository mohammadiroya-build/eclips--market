import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const script = dirname(fileURLToPath(import.meta.url));
const ownerMode = process.argv.includes("--owner-tools");
const root = resolve(script, ownerMode ? "../owner-tools" : "../out");
const mime = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".wasm": "application/wasm", ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2", ".ico": "image/x-icon", ".png": "image/png",
};
if (!(await stat(root).catch(() => null))?.isDirectory()) throw new Error("Run npm run build before starting the preview.");
const port = Number(process.env.PORT || (ownerMode ? 3001 : 3000));
createServer(async (req, res) => {
  try {
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405).end(); return; }
    const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    let file = resolve(root, "." + path);
    if (!file.startsWith(root + sep) && file !== root) { res.writeHead(403).end(); return; }
    let item = await stat(file).catch(() => null);
    if (item?.isDirectory()) {
      if (!path.endsWith("/")) { res.writeHead(308, { location: path + "/" }).end(); return; }
      file = resolve(file, "index.html");
      item = await stat(file).catch(() => null);
    }
    if (!item?.isFile()) { res.writeHead(404).end("Not found"); return; }
    res.writeHead(200, { "content-type": mime[extname(file)] ?? "application/octet-stream", "content-length": item.size, "x-content-type-options": "nosniff" });
    if (req.method === "HEAD") res.end(); else createReadStream(file).pipe(res);
  } catch { res.writeHead(400).end("Bad request"); }
}).listen(port, "127.0.0.1", () => console.log(`Eclips preview: http://127.0.0.1:${port}`));
