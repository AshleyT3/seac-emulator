/** Shows the built page at http://localhost:8000. Only this computer can reach it. */

import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const PORT = Number(process.env.PORT ?? 8000);

const TYPES: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".txt": "text/plain; charset=utf-8",
    ".gif": "image/gif",
    ".jpg": "image/jpeg",
    ".png": "image/png",
    ".pdf": "application/pdf",
    ".woff2": "font/woff2",
};

const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url ?? "/", "http://localhost");
    const file = normalize(pathname === "/" ? "/index.html" : pathname);

    try {
        const content = await readFile(join("dist", file));
        const type = TYPES[extname(file)] ?? "application/octet-stream";

        response.writeHead(200, { "content-type": type, "cache-control": "no-store" });
        response.end(content);
    } catch {
        response.writeHead(404).end("Not found");
    }
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`eSEAC is at http://localhost:${PORT}. Press Ctrl+C to stop.`);
});
