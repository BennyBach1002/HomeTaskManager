// @vitest-environment node
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createScanServer } from "./scan-server.mjs";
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

test("the scan server serves only scanning, and the app does not serve it", async () => {
  const scanner = createScanServer();
  await new Promise((done) => scanner.listen(0, done));
  const scanBase = `http://localhost:${scanner.address().port}`;
  const post = async (url) => (await fetch(url, { method: "POST", body: "{}" })).status;

  expect(await post(`${base}/api/ScanDocument`)).toBe(404);
  expect(await post(`${scanBase}/api/ChatBot`)).toBe(404);
  expect((await fetch(`${scanBase}/a.js`)).status).toBe(404);
  expect(await post(`${scanBase}/api/ScanDocument`)).not.toBe(404);
  scanner.close();
});

test("the chat service serves only chat, and the app does not serve it", async () => {
  const chatter = createServer(dist, "chat");
  await new Promise((done) => chatter.listen(0, done));
  const chatBase = `http://localhost:${chatter.address().port}`;
  const post = async (url) => (await fetch(url, { method: "POST", body: "{}" })).status;

  expect(await post(`${base}/api/ChatBot`)).toBe(404);
  expect(await post(`${chatBase}/api/ScanDocument`)).toBe(404);
  expect(await post(`${chatBase}/api/ChatBot`)).not.toBe(404);
  chatter.close();
});
