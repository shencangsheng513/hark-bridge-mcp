#!/usr/bin/env node
// hark-bridge-mcp: mailbox tools for Hark <-> Caesar fleet dispatch.
// Backed by a private GitHub repo (inbox/ outbox/ done/). No secrets in code:
// GITHUB_TOKEN and HARK_BRIDGE_REPO come from the environment.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const REPO = process.env.HARK_BRIDGE_REPO || "shencangsheng513/hark-bridge";
const TOKEN = process.env.GITHUB_TOKEN || "";
const API = `https://api.github.com/repos/${REPO}/contents`;

async function gh(path, opts = {}) {
  const r = await fetch(`${API}/${path}`, {
    ...opts,
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      ...(opts.headers || {}),
    },
  });
  if (!r.ok) throw new Error(`GitHub ${r.status}: ${(await r.text()).slice(0, 300)}`);
  return r.json();
}
const b64 = (s) => Buffer.from(s, "utf8").toString("base64");
const unb64 = (s) => Buffer.from(s, "base64").toString("utf8");
const text = (t) => ({ content: [{ type: "text", text: t }] });

const server = new McpServer({ name: "hark-bridge", version: "0.1.0" });

server.tool("list_orders", "List pending orders in the fleet mailbox inbox", {}, async () => {
  const items = await gh("inbox");
  const orders = items.filter((i) => i.name.endsWith(".md")).map((i) => i.name);
  return text(orders.length ? orders.join("\n") : "(inbox empty)");
});

server.tool("read_order", "Read one order file from inbox by name",
  { name: z.string().describe("file name, e.g. ORDER_001.md") },
  async ({ name }) => {
    const f = await gh(`inbox/${encodeURIComponent(name)}`);
    return text(unb64(f.content));
  });

server.tool("write_receipt", "Write a receipt/result file into outbox",
  { name: z.string().describe("file name, e.g. ORDER_001_result.md"),
    content: z.string().describe("full markdown content") },
  async ({ name, content }) => {
    let sha;
    try { sha = (await gh(`outbox/${encodeURIComponent(name)}`)).sha; } catch {}
    await gh(`outbox/${encodeURIComponent(name)}`, {
      method: "PUT",
      body: JSON.stringify({ message: `receipt ${name}`, content: b64(content), ...(sha ? { sha } : {}) }),
    });
    return text(`written outbox/${name}`);
  });

server.tool("mark_done", "Move an order from inbox to done after completion",
  { name: z.string().describe("order file name") },
  async ({ name }) => {
    const f = await gh(`inbox/${encodeURIComponent(name)}`);
    await gh(`done/${encodeURIComponent(name)}`, {
      method: "PUT",
      body: JSON.stringify({ message: `done ${name}`, content: f.content.replace(/\n/g, "") }),
    });
    await gh(`inbox/${encodeURIComponent(name)}`, {
      method: "DELETE",
      body: JSON.stringify({ message: `archive ${name}`, sha: f.sha }),
    });
    return text(`archived done/${name}`);
  });

await server.connect(new StdioServerTransport());
