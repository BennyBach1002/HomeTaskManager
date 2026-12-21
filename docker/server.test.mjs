// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "./server.mjs";

const root = mkdtempSync(join(tmpdir(), "docker-server-"));
const dist = join(root, "dist");
let server;
let base;

beforeAll(async () => {
  const { mkdir } = await import("node:fs/promises");
  await mkdir(dist);
  writeFileSync(join(root, "secret.txt"), "secret");
  writeFileSync(join(dist, "index.html"), "app");
  writeFileSync(join(dist, "a.js"), "js");
  server = createServer(dist);
  await new Promise((done) => server.listen(0, done));
  base = `http://localhost:${server.address().port}`;
});

afterAll(() => {
  server.close();
  rmSync(root, { recursive: true, force: true });
});

const get = async (path) => (await fetch(base + path)).text();

test("serves files, and index.html for app routes", async () => {
  expect(await get("/a.js")).toBe("js");
  expect(await get("/tasks/123")).toBe("app");
});

test("never serves a file outside dist", async () => {
  expect(await get("/..%2fsecret.txt")).toBe("app");
  expect(await get("/..%5csecret.txt")).toBe("app");
});

test("unknown API paths are a JSON 404", async () => {
  const res = await fetch(`${base}/api/nope`);
  expect(res.status).toBe(404);
});
