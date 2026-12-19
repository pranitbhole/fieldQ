import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";

const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".json": "application/json",
  ".css": "text/css",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8"
};
const server = createServer(async (req, res) => {
  const path = req.url.split("?")[0];
  const file = path === "/" ? "index.html" : path.slice(1);
  const type = types[extname(file)];
  if (!type || !/^[a-z0-9_-][a-z0-9_.-]*$/i.test(file)) {
    return res.writeHead(404).end();
  }
  try {
    const data = await readFile(new URL("./dist/" + file, import.meta.url));
    res.writeHead(200, {"Content-Type": type, "Content-Length": data.length});
    res.end(data);
  } catch {
    res.writeHead(404).end();
  }
});
server.listen(Number(process.env.PORT || 4173), "127.0.0.1", () => {
  console.log("fieldQ running at http://127.0.0.1:" + server.address().port);
});
