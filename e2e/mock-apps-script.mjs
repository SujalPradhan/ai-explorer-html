import { createServer } from "node:http";
import { loadAppsScript } from "../test/support/apps-script-harness.js";

const cors = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json; charset=utf-8" };

/**
 * Runs the real apps-script/Code.gs behind an HTTP endpoint that behaves like a deployed web app:
 * no CORS preflight (OPTIONS is refused), and POST answers with a 302 to a result URL, as Apps Script does.
 */
export function startMockAppsScript({ now = Date.parse("2026-12-10T12:00:00+05:30") } = {}) {
  const env = loadAppsScript({ now });
  const results = new Map();
  const requests = [];
  const options = { staleStatus: false };
  const server = createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (req.method === "OPTIONS") {
      res.writeHead(405, cors).end("{}");
      return;
    }
    if (url.pathname === "/macros/echo") {
      res.writeHead(200, cors).end(results.get(url.searchParams.get("id")) ?? "{}");
      return;
    }
    if (url.pathname !== "/macros/s/e2e/exec") {
      res.writeHead(404, cors).end("{}");
      return;
    }
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      const body = Buffer.concat(chunks).toString("utf8");
      requests.push({ method: req.method, contentType: req.headers["content-type"], body });
      const output = req.method === "POST"
        ? env.api.doPost({ postData: { contents: body } })
        : env.api.doGet({ parameter: Object.fromEntries(url.searchParams) });
      const id = String(results.size + 1);
      results.set(id, options.staleStatus && body.includes('"action":"status"') ? '{"data":[]}' : output.getContent());
      res.writeHead(302, { ...cors, Location: `/macros/echo?id=${id}` }).end();
    });
  });
  return new Promise((done) =>
    server.listen(0, "127.0.0.1", () => {
      const port = server.address().port;
      done({ server, env, requests, options, url: `http://127.0.0.1:${port}/macros/s/e2e/exec` });
    })
  );
}
