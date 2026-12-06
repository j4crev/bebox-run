(() => {
  // ---------------------------------------------------------------------------
  // 0. Light / Dark theme switcher
  // ---------------------------------------------------------------------------
  const themeBtn = document.getElementById("theme-toggle");
  function syncThemeButton() {
    if (!themeBtn) return;
    const isLight = document.documentElement.dataset.theme === "light";
    themeBtn.title = isLight ? "Switch to dark mode" : "Switch to light mode";
    themeBtn.setAttribute("aria-label", themeBtn.title);
  }
  syncThemeButton();
  themeBtn?.addEventListener("click", () => {
    const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem("bebox-theme", next);
    } catch {
      // ignore storage errors
    }
    syncThemeButton();
  });

  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  // Lightweight syntax highlighter for TOML / TS / Rust / Go / Python / Shell snippets.
  function highlightCode(src) {
    return src
      .split("\n")
      .map((line) => {
        const escaped = esc(line);
        if (/^\s*(#|\/\/)/.test(line)) {
          return `<span class="tok-comment">${escaped}</span>`;
        }
        if (/^\s*\[/.test(line)) {
          return `<span class="tok-section">${escaped}</span>`;
        }
        return escaped
          .replace(/"([^"]*)"/g, '<span class="tok-str">"$1"</span>')
          .replace(
            /\b(export|function|const|let|return|if|async|await|pub|fn|def|package|import|func|from|SELECT|FROM|WHERE|ORDER BY|LIMIT|INSERT INTO|VALUES|MATCH|BM25|CREATE TABLE|CREATE FULLTEXT INDEX)\b/g,
            '<span class="tok-kw">$1</span>',
          )
          .replace(/^(\s*)([a-zA-Z0-9_.-]+)(\s*=)/g, '$1<span class="tok-key">$2</span>$3');
      })
      .join("\n");
  }

  const ICON_COPY = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5.25" y="5.25" width="8.5" height="8.5" rx="1.5"/><path d="M10.75 5.25V3.75a1.5 1.5 0 0 0-1.5-1.5h-5.5a1.5 1.5 0 0 0-1.5 1.5v5.5a1.5 1.5 0 0 0 1.5 1.5h1.5"/></svg>`;
  const ICON_CHECK = `<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.25 8.5 6.5 11.75 13 4.75"/></svg>`;

  // ---------------------------------------------------------------------------
  // 1. Install command switcher & copy button
  // ---------------------------------------------------------------------------
  const INSTALL_CMDS = {
    curl: "curl -fsSL https://bebox.run/install.sh | sh",
    cargo: "cargo install --git https://github.com/j4crev/bebox bebox",
  };
  const installCmdEl = document.getElementById("install-cmd");
  const copyInstallBtn = document.getElementById("copy-install-btn");

  document.querySelectorAll(".install-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".install-tab").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      installCmdEl.textContent = INSTALL_CMDS[btn.dataset.install] || INSTALL_CMDS.curl;
    });
  });

  let copyInstallTimer = null;
  copyInstallBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(installCmdEl.textContent);
      copyInstallBtn.classList.add("copied");
      copyInstallBtn.innerHTML = ICON_CHECK;
      copyInstallBtn.title = "Copied!";
      clearTimeout(copyInstallTimer);
      copyInstallTimer = setTimeout(() => {
        copyInstallBtn.classList.remove("copied");
        copyInstallBtn.innerHTML = ICON_COPY;
        copyInstallBtn.title = "Copy install command";
      }, 1500);
    } catch {
      copyInstallBtn.title = "Copy failed";
    }
  });

  // ---------------------------------------------------------------------------
  // 2. Hero code tabs
  // ---------------------------------------------------------------------------
  const HERO_SNIPPETS = {
    toml: `[app]
name = "wallet"
version = 1

[server]
listen = "0.0.0.0:443"

[tls]
enabled = true
domains = ["api.example.com"]
acme_email = "ops@example.com"
http3 = true

[state]
dir = "data/state"
preset = "ledger"

[sql]
dir = "data/sql"
schema = "schema.sql"

[[stream]]
path = "/events/accounts"
state_table = "accounts"

[[route]]
path = "/accounts/{id}"
method = "GET"
params = { id = { type = "integer", min = 1 } }
cache = { ttl = "60s" } # auto-evicted on dimedb commit!
handler = "handlers/wallet.ts#getAccount"`,

    handler: `// Zero Node or Bun needed — runs in-process on QuickJS-NG + oxc
export function getAccount(req, ctx) {
  const id = Number(req.params.id);
  const row = ctx.state.get("accounts", id);
  if (!row) return { status: 404, json: { error: "not found" } };
  return { status: 200, json: { id, ...row } };
}

export function checkout(req, ctx) {
  const { account, orderId, productId, amount } = req.body;
  // Atomic Single-Cluster commit across BOTH dimedb AND rodedb!
  const res = ctx.multiCommit(
    "Debit",
    ctx.requestId,
    { account, amount },
    "INSERT INTO orders (id, account_id, product_id, total_cents) VALUES ($1, $2, $3, $4)",
    [orderId, account, productId, amount]
  );
  return { status: 201, json: res };
}`,

    cli: `$ bebox check
OK: wallet v1 — 6 routes, 1 stream, state=1 tables / 4 commands, sql=2 tables

$ bebox dev
INFO bebox dev live reload enabled (Cartridge hot-swap on save)
INFO bebox listening app="wallet" listen=127.0.0.1:8080 routes=6 streams=1

$ bebox sim --seed 42 --req "GET /accounts/1001"
bebox sim booted wallet (seed=42, start_ms=1700000000042)
  GET /accounts/1001 -> 200 {"id":1001,"balance":500}

$ bebox build --target native --dist
Compiled standalone binary -> dist/wallet (zero runtime dependencies)`,
  };

  const heroCodeEl = document.getElementById("hero-code-content");
  function renderHeroTab(key) {
    heroCodeEl.innerHTML = highlightCode(HERO_SNIPPETS[key] || HERO_SNIPPETS.toml);
  }
  renderHeroTab("toml");

  document.querySelectorAll(".code-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".code-tab").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      renderHeroTab(btn.dataset.heroTab);
    });
  });

  // ---------------------------------------------------------------------------
  // 3. Polyglot language switcher
  // ---------------------------------------------------------------------------
  const POLYGLOT_LANGS = {
    ts: {
      title: "TypeScript / JavaScript — Built-In QuickJS-NG + oxc",
      desc: "Zero Node or Bun install required. bebox transpiles TypeScript natively with oxc and runs warm pre-evaluated QuickJS-NG isolates in-process at 90.4k req/s.",
      metrics: ["90.4k req/s", "39.4 µs p50", "Hot-Swappable"],
      code: `// handlers/orders.ts — zero Node/Bun runtime required
export function createOrder(req, ctx) {
  const { id, customer, total_cents } = req.body;
  // Atomic SQL + background job outbox: commits or rolls back together
  const job = ctx.sql.tx((tx) => {
    tx.exec(
      "INSERT INTO orders (id, customer, total_cents, status) VALUES ($1, $2, $3, 'pending')",
      [id, customer, total_cents]
    );
    return tx.enqueue("send_receipt", { orderId: id, customer }, { dedupeKey: "rcpt-" + id });
  });
  return { status: 201, json: { id, job } };
}`,
    },
    rust: {
      title: "Rust — Tier 2 Static Native Fusion (+ Hardware PKU) or Tier 1A Wasm",
      desc: "Fuse safe #![forbid(unsafe_code)] Rust handlers directly into the kernel binary with boxc for 395k req/s (8.8 µs p50) while Linux Intel/AMD PKU locks outbound credentials.",
      metrics: ["395k req/s Native", "113k req/s Wasm", "Hardware WRPKRU"],
      code: `// handlers/fast_audit.rs — fused natively by \`bebox build --target native\`
#![forbid(unsafe_code)]
use bebox_abi::{BoxHost, HandlerRequest, HandlerResponse};
use serde_json::json;

pub fn audit_account(req: &HandlerRequest, host: &dyn BoxHost) -> Result<HandlerResponse, String> {
    let id: u64 = req.param_u64("id")?;
    let Some(row) = host.state_get("accounts", &json!(id))? else {
        return Ok(HandlerResponse::json(404, json!({ "error": "not found" })));
    };
    Ok(HandlerResponse::json(200, json!({ "id": id, "account": row, "tier": "native-pku" })))
}`,
    },
    go: {
      title: "Go — Tier 1A In-Process wasip1 Wasm Reactor Pool",
      desc: "Compile Go handlers with GOOS=wasip1 GOARCH=wasm go build -buildmode=c-shared. Warm reactor pools avoid cold starts and reach 42.7k req/s in-process.",
      metrics: ["42.7k req/s", "79.5 µs p50", "Hot-Swappable"],
      code: `package main

import (
    "strconv"
    bebox "github.com/j4crev/bebox/sdk/go"
)

func init() {
    bebox.Handle("get", func(req *bebox.Request, ctx *bebox.Context) (bebox.Response, error) {
        id, _ := strconv.ParseUint(req.Params["id"].(string), 10, 64)
        var row map[string]any
        found, err := ctx.State.Get("accounts", id, &row)
        if err != nil { return bebox.JSON(500, map[string]any{"error": err.Error()}), nil }
        if !found { return bebox.JSON(404, map[string]any{"error": "not found"}), nil }
        return bebox.JSON(200, row), nil
    })
}

func main() {}`,
    },
    python: {
      title: "Python — Tier 3 Supervised Worker Pool (PyTorch / NumPy / AI Ready)",
      desc: "Use your full Python ecosystem (PyTorch, scikit-learn, NumPy) with zero-dependency stdlib bebox SDK, bidirectional DB access, and durable ctx.journal memoization.",
      metrics: ["20.3k req/s (4 workers)", "Full CPython / CUDA", "Crash-Supervised"],
      code: `# workers/ml.py — registered under [workers.python] in bebox.toml
from bebox import handler, json_response, serve_worker

@handler("score")
def score(req, ctx):
    row = ctx.state.get("accounts", int(req.params["id"]))
    verdict = ctx.journal("ml_score", lambda: {
        "risk": "low" if row["balance"] >= 100 else "review",
        "balance": row["balance"],
    })
    return json_response(200, verdict)

if __name__ == "__main__":
    serve_worker()`,
    },
    zig: {
      title: "Zig & C/C++ — Tier 1A In-Process Wasmtime Modules",
      desc: "Drop in tiny zero-allocation Zig or C Wasm modules for parsers, crypto, or pricing engines and invoke them from routes or cross-language via ctx.call().",
      metrics: ["Sub-ms Wasm", "Zero Alloc", "Cross-Language ctx.call"],
      code: `// handlers/pricing.zig — compile with: zig build-exe -target wasm32-freestanding
const bebox = @import("bebox");

export fn bebox_handle(ptr: [*]const u8, len: usize) u64 {
    const req = bebox.parseRequest(ptr[0..len]);
    const row = bebox.stateGet("accounts", req.param("id")) orelse
        return bebox.respondJson(404, "{\\"error\\":\\"not found\\"}");
    return bebox.respondJson(200, row);
}`,
    },
  };

  const polyTitle = document.getElementById("poly-title");
  const polyDesc = document.getElementById("poly-desc");
  const polyMetrics = document.getElementById("poly-metrics");
  const polyCode = document.getElementById("poly-code");

  function renderPolyglot(lang) {
    const item = POLYGLOT_LANGS[lang] || POLYGLOT_LANGS.ts;
    polyTitle.textContent = item.title;
    polyDesc.textContent = item.desc;
    polyMetrics.innerHTML = item.metrics.map((m) => `<span class="metric-pill">${esc(m)}</span>`).join("");
    polyCode.innerHTML = highlightCode(item.code);
  }
  renderPolyglot("ts");

  document.querySelectorAll(".poly-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".poly-tab").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      renderPolyglot(btn.dataset.lang);
    });
  });

  // ---------------------------------------------------------------------------
  // 3b. MCP for AI Agents switcher
  // ---------------------------------------------------------------------------
  const MCP_MODES = {
    routes: {
      title: "Expose Existing REST Routes as MCP Tools",
      desc: "Add mcp = { tool = \"...\", description = \"...\" } to any route (or bulk-export OpenAPI operations) without touching handler code. Input schemas are derived from params/query/body, and REST and MCP callers share auth and rate limits.",
      metrics: ["MCP 2026-07-28", "Shared Rate Limits", "Zero Handler Changes"],
      code: `[auth.oauth]
type     = "jwt"
issuer   = "https://auth.example.com/"
url      = "https://auth.example.com/.well-known/jwks.json"
audience = "https://api.example.com/mcp"

[auth.oauth.protected_resource]
resource              = "https://api.example.com/mcp"
authorization_servers = ["https://auth.example.com/"]
scopes_supported      = ["accounts:read", "accounts:write"]

[mcp]
path         = "/mcp"
name         = "wallet-tools"
instructions = "Tools for inspecting and updating wallet accounts."
auth         = { scheme = "oauth", scopes = ["accounts:read"] }
origin       = { allow = ["https://claude.ai", "https://app.example.com"] }
rate_limit   = { requests = 120, per = "1m", key = "auth.sub" }

[[route]]
path    = "/accounts/{id}"
method  = "GET"
auth    = { scheme = "oauth", scopes = ["accounts:read"] }
params  = { id = { type = "integer", min = 1 } }
handler = "handlers/wallet.ts#getAccount"
mcp     = { tool = "get_account", description = "Look up an account balance by ID", annotations = { read_only = true } }`,
    },
    handlers: {
      title: "Write Standalone Polyglot MCP Tool Handlers ([[mcp.tool]])",
      desc: "Declare dedicated agent tools in TypeScript, Python, Go, or Rust with explicit JSON Schemas and per-tool OAuth scopes, timeouts, and rate limits. Handlers access [state], [sql] BM25/vector search, and [outbound.*] vaulted APIs directly.",
      metrics: ["Per-Tool Scopes", "In-Process DB Access", "Structured Results"],
      code: `# bebox.toml
[mcp]
path       = "/mcp"
name       = "store-tools"
auth       = { scheme = "oauth", scopes = ["tools:read"] }
origin     = { allow = ["https://claude.ai"] }
rate_limit = { requests = 120, per = "1m", key = "auth.sub" }

[[mcp.tool]]
name        = "search_products"
description = "Search the product catalog with rodedb BM25"
handler     = "handlers/tools.ts#searchProducts"
annotations = { read_only = true }
input       = { type = "object", required = ["q"], properties = { q = { type = "string", minLength = 1 }, limit = { type = "integer", minimum = 1, maximum = 20 } } }

[[mcp.tool]]
name        = "refund_order"
description = "Issue a refund via vaulted [outbound.stripe] credentials"
handler     = "handlers/tools.ts#refundOrder"
auth        = { scheme = "oauth", scopes = ["billing:write"] }
rate_limit  = { requests = 10, per = "1m", key = "auth.sub" }
annotations = { destructive = true }
input       = { type = "object", required = ["order_id"], properties = { order_id = { type = "integer", minimum = 1 } } }`,
    },
    proxy: {
      title: "Front an Existing MCP Server with Per-Tool Policies",
      desc: "Already running an MCP server built with an external SDK? Put bebox in front of it so upstream code needs zero auth or rate-limit logic. bebox checks Mcp-Method/Mcp-Name headers against the JSON-RPC body and enforces per-tool scopes and schemas.",
      metrics: ["Zero Upstream Auth", "Header/Body Check", "Origin Guard"],
      code: `# Per-tool policies for an upstream MCP 2026-07-28 server:
[mcp]
path   = "/mcp"
proxy  = "http://127.0.0.1:4000"
auth   = { scheme = "oauth", scopes = ["tools:read"] }
origin = { allow = ["https://claude.ai"] }

# Policy-only tool entries (no handler): enforce stricter scopes & limits before forwarding
[[mcp.tool]]
name       = "create_invoice"
auth       = { scheme = "oauth", scopes = ["billing:write"] }
rate_limit = { requests = 10, per = "1m", key = "auth.sub" }

# Or wrap any older MCP version with server-wide policies via [[route]]:
# [[route]]
# path       = "/mcp"
# proxy      = { upstreams = ["http://10.0.0.5:4000"], sticky = "header:mcp-session-id" }
# auth       = { scheme = "oauth", scopes = ["tools:read"] }`,
    },
  };

  const mcpTitle = document.getElementById("mcp-title");
  const mcpDesc = document.getElementById("mcp-desc");
  const mcpMetrics = document.getElementById("mcp-metrics");
  const mcpCode = document.getElementById("mcp-code");

  function renderMcpMode(mode) {
    if (!mcpTitle || !mcpDesc || !mcpMetrics || !mcpCode) return;
    const item = MCP_MODES[mode] || MCP_MODES.routes;
    mcpTitle.textContent = item.title;
    mcpDesc.textContent = item.desc;
    mcpMetrics.innerHTML = item.metrics.map((m) => `<span class="metric-pill">${esc(m)}</span>`).join("");
    mcpCode.innerHTML = highlightCode(item.code);
  }
  renderMcpMode("routes");

  document.querySelectorAll(".mcp-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".mcp-tab").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      renderMcpMode(btn.dataset.mcp);
    });
  });

  // ---------------------------------------------------------------------------
  // 4. Live Runtime Telemetry (/api/runtime)
  // ---------------------------------------------------------------------------
  async function loadRuntimeInfo() {
    try {
      const res = await fetch("/api/runtime");
      if (!res.ok) return;
      const data = await res.json();
      const pill = document.getElementById("live-status-text");
      const tel = document.getElementById("tel-runtime");
      const pgVer = document.getElementById("pg-runtime-version");
      if (pill) pill.textContent = `Live on ${data.runtime}`;
      if (tel) tel.textContent = `${data.runtime} · ${data.docs_indexed} docs indexed`;
      if (pgVer) pgVer.textContent = data.runtime;
    } catch {
      // Ignore if opened statically without server.
    }
  }
  loadRuntimeInfo();

  // ---------------------------------------------------------------------------
  // 5. Live Playground — Tabs + Cache/Ledger/SSE + BM25 + Rate Limit
  // ---------------------------------------------------------------------------
  document.querySelectorAll(".pg-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".pg-tab").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      document.querySelectorAll(".pg-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      const panel = document.getElementById(`pg-panel-${btn.dataset.pg}`);
      if (panel) panel.classList.add("active");
    });
  });

  // Panel 1: Exact Read-Set Cache + dimedb Ledger + SSE
  const acctInput = document.getElementById("demo-account-id");
  const balanceEl = document.getElementById("demo-balance");
  const httpLogEl = document.getElementById("http-log");
  const sseLogEl = document.getElementById("sse-log");
  const sseBadgeText = document.getElementById("sse-badge-text");

  const MAX_DEMO_ACCOUNT_ID = 1000;

  // Give each browser tab its own default account ID so visitors don't collide.
  let savedAcct = sessionStorage.getItem("bebox_demo_acct");
  const savedNum = Number(savedAcct);
  if (!savedAcct || !Number.isInteger(savedNum) || savedNum < 1 || savedNum > MAX_DEMO_ACCOUNT_ID) {
    savedAcct = String(100 + Math.floor(Math.random() * 900));
    sessionStorage.setItem("bebox_demo_acct", savedAcct);
  }
  acctInput.value = savedAcct;

  let lastTokenByAccount = {};
  let eventSource = null;
  let sseReconnectTimer = null;
  let sseRetryMs = 1000;
  let acctInputTimer = null;

  function prependLog(container, html, cls = "") {
    const empty = container.querySelector(".log-empty");
    if (empty) empty.remove();
    const div = document.createElement("div");
    div.className = `log-entry ${cls}`.trim();
    div.innerHTML = html;
    container.prepend(div);
    while (container.children.length > 25) {
      container.lastElementChild.remove();
    }
  }

  function currentAccountId() {
    const n = Math.max(1, Math.min(MAX_DEMO_ACCOUNT_ID, Math.floor(Number(acctInput.value) || 101)));
    acctInput.value = String(n);
    sessionStorage.setItem("bebox_demo_acct", String(n));
    return n;
  }

  function connectSse() {
    if (sseReconnectTimer) {
      clearTimeout(sseReconnectTimer);
      sseReconnectTimer = null;
    }
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    const id = currentAccountId();
    sseBadgeText.textContent = `SSE #${id} connecting…`;
    const es = new EventSource(`/events/accounts?key=${encodeURIComponent(id)}`);
    eventSource = es;
    es.onopen = () => {
      if (eventSource !== es) return;
      sseRetryMs = 1000;
      sseBadgeText.textContent = `SSE Connected (#${id})`;
    };
    es.addEventListener("change", (ev) => {
      if (eventSource !== es) return;
      try {
        const parsed = JSON.parse(ev.data);
        const change =
          Array.isArray(parsed.changes) && parsed.changes.length > 0 ? parsed.changes[0] : parsed;
        const key = change.key ?? parsed.key ?? id;
        const table = change.table ?? parsed.table ?? "accounts";
        const row = change.row ?? parsed.row ?? parsed;
        if (row && typeof row.balance === "number") {
          balanceEl.textContent = `$${row.balance.toLocaleString()}`;
        }
        const prettyRow = JSON.stringify(row).replace(/,/g, ", ").replace(/:/g, ": ");
        prependLog(
          sseLogEl,
          `<div class="log-top">
            <span class="pill-tag write">SSE CHANGE</span>
            <span class="muted">seq=${esc(parsed.seq)} · ${esc(table)}:${esc(key)}</span>
          </div>
          <div>${esc(prettyRow)}</div>`,
          "sse",
        );
      } catch {
        prependLog(sseLogEl, `<div>${esc(ev.data)}</div>`, "sse");
      }
    });
    es.onerror = () => {
      if (eventSource !== es) return;
      sseBadgeText.textContent = "SSE Reconnecting…";
      // Native EventSource stops permanently on non-200 responses (e.g. 502 during restart).
      if (es.readyState === EventSource.CLOSED) {
        const wait = sseRetryMs;
        sseRetryMs = Math.min(sseRetryMs * 2, 15000);
        sseReconnectTimer = setTimeout(connectSse, wait);
      }
    };
  }

  acctInput.addEventListener("input", () => {
    clearTimeout(acctInputTimer);
    acctInputTimer = setTimeout(() => {
      connectSse();
      readDemoAccount();
    }, 300);
  });

  acctInput.addEventListener("change", () => {
    clearTimeout(acctInputTimer);
    connectSse();
    readDemoAccount();
  });

  async function readDemoAccount() {
    const id = currentAccountId();
    const res = await fetch(`/api/demo/accounts/${id}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      prependLog(
        httpLogEl,
        `<div class="log-top">
          <span class="pill-tag err">REJECTED (${res.status})</span>
          <span class="muted">HTTP ${res.status}</span>
        </div>
        <div>${esc(data.detail || data.error || data.title || `GET /api/demo/accounts/${id} failed`)}</div>`,
        "err",
      );
      return;
    }
    balanceEl.textContent = `$${Number(data.balance).toLocaleString()}`;

    const cacheHeader = (res.headers.get("x-unsworn-cache") || "").toLowerCase();
    const prevToken = lastTokenByAccount[id];
    const token = String(data.execution_token ?? "");
    const isCacheHit =
      cacheHeader === "hit" || Boolean(prevToken && prevToken === token);
    lastTokenByAccount[id] = token;

    prependLog(
      httpLogEl,
      `<div class="log-top">
        <span class="pill-tag ${isCacheHit ? "hit" : "miss"}">
          ${isCacheHit ? "CACHE HIT" : "CACHE MISS"}
        </span>
        <span class="muted">HTTP ${res.status}</span>
      </div>
      <div>GET /api/demo/accounts/${id} → balance=$${esc(data.balance)} · token=${esc(token.slice(0, 10))}…</div>`,
      isCacheHit ? "hit" : "",
    );
  }

  async function mutateDemoAccount(kind, amount) {
    const id = currentAccountId();
    const res = await fetch(`/api/demo/accounts/${id}/${kind}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ amount }),
    });
    const data = await res.json().catch(() => ({}));
    if (typeof data.balance === "number") {
      balanceEl.textContent = `$${data.balance.toLocaleString()}`;
    }
    const ok = res.ok;
    prependLog(
      httpLogEl,
      `<div class="log-top">
        <span class="pill-tag ${ok ? "write" : "err"}">${ok ? `COMMITTED (${esc(data.op)})` : `REJECTED (${res.status})`}</span>
        <span class="muted">HTTP ${res.status}</span>
      </div>
      <div>${
        ok
          ? `${esc(data.op)} $${esc(amount)} → balance=$${esc(data.balance)} (ReadSetCache evicted!)`
          : esc(data.error || data.detail || data.title || JSON.stringify(data))
      }</div>`,
      ok ? "" : "err",
    );
  }

  async function inspectMirror() {
    const id = currentAccountId();
    const res = await fetch(`/api/demo/accounts/${id}/view`);
    const data = await res.json().catch(() => ({}));
    const payloadText = data.row
      ? JSON.stringify(data.row).replace(/,/g, ", ").replace(/:/g, ": ")
      : data.message || data.detail || data.error || `HTTP ${res.status}`;
    prependLog(
      httpLogEl,
      `<div class="log-top">
        <span class="pill-tag ${res.ok ? "write" : "miss"}">[[sql.mirror]] rodedb</span>
        <span class="muted">HTTP ${res.status}</span>
      </div>
      <div>${esc(payloadText)}</div>`,
      res.ok ? "sse" : "",
    );
  }

  document.getElementById("btn-read-account").addEventListener("click", readDemoAccount);
  document.getElementById("btn-deposit").addEventListener("click", () => mutateDemoAccount("credit", 25));
  document.getElementById("btn-debit").addEventListener("click", () => mutateDemoAccount("debit", 15));
  document.getElementById("btn-overdraft").addEventListener("click", () => mutateDemoAccount("debit", 9999));
  document.getElementById("btn-mirror").addEventListener("click", inspectMirror);
  document.getElementById("clear-http-log").addEventListener("click", () => {
    httpLogEl.innerHTML = '<div class="log-empty">Log cleared.</div>';
  });
  document.getElementById("clear-sse-log").addEventListener("click", () => {
    sseLogEl.innerHTML = '<div class="log-empty">Waiting for live dimedb commits…</div>';
  });

  connectSse();
  readDemoAccount();

  // Panel 2: Live rodedb BM25 Search
  const bm25Input = document.getElementById("bm25-input");
  const bm25Meta = document.getElementById("bm25-meta");
  const bm25Results = document.getElementById("bm25-results");

  const DOC_GITHUB_LINKS = {
    quickstart: "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#2-create-your-first-project",
    "declarative-security": "https://github.com/j4crev/bebox/blob/main/docs/architecture.md#3-unified-beboxtoml-configuration",
    "dimedb-state": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#3-choosing-state-dimedb-vs-sql-rodedb",
    "rodedb-sql": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#3-choosing-state-dimedb-vs-sql-rodedb",
    "mirror-multicommit": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#adding-sql-sqlmirror-bm25vector-search--ctxmulticommit",
    "read-set-cache": "https://github.com/j4crev/bebox/blob/main/docs/architecture.md#41-exact-read-set-http-cache-invalidation",
    "reactive-sse-streams": "https://github.com/j4crev/bebox/blob/main/docs/architecture.md#44-zero-infra-reactive-stream-sse",
    "polyglot-tiers": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#4-adding-polyglot-handlers",
    "queues-and-outbox": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#5-transactional-queues-crons-and-durable-workflows",
    "durable-crons": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#5-transactional-queues-crons-and-durable-workflows",
    "durable-workflows": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#5-transactional-queues-crons-and-durable-workflows",
    "deterministic-sim": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#6-deterministic-testing-bebox-sim",
    "raft-clustering": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#7-multi-host-encrypted-raft-clustering--single-cluster-mode-zero-vpn",
    "native-acme-tls": "https://github.com/j4crev/bebox/blob/main/docs/getting-started.md#8-native-tls-13-automatic-acme-lets-encrypt-http--https-redirect--http3-quic",
    "s3-pitr-backups": "https://github.com/j4crev/bebox/blob/main/docs/cloud.md",
    "boxc-build-and-cloud": "https://github.com/j4crev/bebox/blob/main/docs/cloud.md",
    "mcp-servers": "https://github.com/j4crev/bebox/blob/main/docs/mcp.md",
  };

  const ICON_GITHUB = `<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"/></svg>`;

  function renderDocCards(container, results, showScore = false) {
    if (!results || results.length === 0) {
      container.innerHTML = `<div class="muted">No matching documents found in rodedb full-text index.</div>`;
      return;
    }
    container.innerHTML = results
      .map((doc, idx) => {
        const ghUrl =
          DOC_GITHUB_LINKS[doc.slug] || "https://github.com/j4crev/bebox/tree/main/docs";
        return `<article class="doc-card">
          <div class="doc-card-head">
            <span class="doc-cat">${esc(doc.category)}</span>
            <div class="doc-head-right">
              ${
                showScore && typeof doc.score === "number"
                  ? `<span class="doc-score">BM25 ${doc.score.toFixed(2)}</span>`
                  : ""
              }
              <a
                class="doc-gh-link"
                href="${esc(ghUrl)}"
                target="_blank"
                rel="noopener noreferrer"
                title="Read full docs on GitHub"
                aria-label="Read ${esc(doc.title)} docs on GitHub"
              >${ICON_GITHUB}</a>
            </div>
          </div>
          <h4>${esc(doc.title)}</h4>
          <p>${esc(doc.summary)}</p>
          <div class="doc-snippet-wrap">
            <button
              type="button"
              class="snippet-copy-btn"
              data-copy-idx="${idx}"
              title="Copy snippet"
              aria-label="Copy snippet"
            >${ICON_COPY}</button>
            <pre class="doc-snippet mono">${highlightCode(doc.snippet)}</pre>
          </div>
        </article>`;
      })
      .join("");

    container.querySelectorAll(".snippet-copy-btn").forEach((btn) => {
      const idx = Number(btn.dataset.copyIdx);
      const snippet = results[idx]?.snippet || "";
      btn.addEventListener("click", async () => {
        try {
          await navigator.clipboard.writeText(snippet);
          btn.classList.add("copied");
          btn.innerHTML = ICON_CHECK;
          btn.title = "Copied!";
          setTimeout(() => {
            btn.classList.remove("copied");
            btn.innerHTML = ICON_COPY;
            btn.title = "Copy snippet";
          }, 1400);
        } catch {
          btn.title = "Copy failed";
        }
      });
    });
  }

  let searchTimer = null;
  async function runBm25Search(query) {
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const data = await res.json();
      bm25Meta.textContent = `${data.count} results · ${data.engine}`;
      renderDocCards(bm25Results, data.results, Boolean(query.trim()));
    } catch {
      bm25Meta.textContent = "search unavailable";
    }
  }

  bm25Input.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runBm25Search(bm25Input.value), 120);
  });

  document.querySelectorAll(".chip-btn").forEach((chip) => {
    chip.addEventListener("click", () => {
      bm25Input.value = chip.dataset.q;
      runBm25Search(chip.dataset.q);
    });
  });

  runBm25Search("raft encryption");

  // Panel 3: Zero-Redis Rate Limiter
  const rlBtn = document.getElementById("btn-rate-limit");
  const rlLog = document.getElementById("rl-log");
  let rlCount = 0;

  rlBtn.addEventListener("click", async () => {
    rlCount += 1;
    const res = await fetch("/api/demo/limited");
    const text = await res.text();
    let detail = text;
    try {
      const j = JSON.parse(text);
      detail = res.ok ? `Allowed (#${rlCount}) · ${j.enforced_by}` : j.detail || j.title || text;
    } catch {
      // plain text fallback
    }
    const retryAfter = res.headers.get("retry-after");
    prependLog(
      rlLog,
      `<div class="log-top">
        <span class="pill-tag ${res.ok ? "hit" : "err"}">HTTP ${res.status} ${res.ok ? "OK" : "RATE LIMITED"}</span>
        ${retryAfter ? `<span class="muted">retry-after=${esc(retryAfter)}s</span>` : ""}
      </div>
      <div>${esc(detail)}</div>`,
      res.ok ? "hit" : "err",
    );
  });

  document.getElementById("clear-rl-log").addEventListener("click", () => {
    rlCount = 0;
    rlLog.innerHTML = '<div class="log-empty">Log cleared.</div>';
  });

  // ---------------------------------------------------------------------------
  // 6. Benchmarks Explorer (Real numbers from bebox/docs/benchmarks.md)
  // ---------------------------------------------------------------------------
  const BENCHMARKS = [
    {
      name: "Static Router (GET /health)",
      sub: "c=16 · Tier 0 unsworn radix router",
      rps: 1077986,
      p50: "2.7 µs",
      cat: "router",
    },
    {
      name: "64-Shard ReadSetCache Hit",
      sub: "c=16 · Exact invalidation cache in-process",
      rps: 538973,
      p50: "6.2 µs",
      cat: "router",
    },
    {
      name: "Tier 2 Native Rust + Hardware PKU",
      sub: "c=16 · Uncached + WRPKRU + live dimedb",
      rps: 394650,
      p50: "8.8 µs",
      cat: "polyglot",
    },
    {
      name: "Tier 1A Rust Wasm (Wasmtime Pool)",
      sub: "c=16 · InstancePre + warm pool + dimedb",
      rps: 113366,
      p50: "33.4 µs",
      cat: "polyglot",
    },
    {
      name: "Tier 1B TypeScript (QuickJS-NG)",
      sub: "c=16 · Pre-evaluated isolate pool + dimedb",
      rps: 90397,
      p50: "39.4 µs",
      cat: "polyglot",
    },
    {
      name: "Live HTTP/1.1 TCP → ReadSetCache",
      sub: "c=16 · Full Hyper loopback TCP_NODELAY",
      rps: 63350,
      p50: "239 µs",
      cat: "router",
    },
    {
      name: "Live HTTP/1.1 TCP → Tier 2 Native",
      sub: "c=16 · Full Hyper TCP + uncached dimedb",
      rps: 50235,
      p50: "304 µs",
      cat: "router",
    },
    {
      name: "Tier 1A Go wasip1 Wasm Reactor",
      sub: "c=16 · Warm reactor pool + dimedb",
      rps: 42717,
      p50: "79.5 µs",
      cat: "polyglot",
    },
    {
      name: "Tier 3 Python Worker Pool (4 procs)",
      sub: "c=16 · Supervised python3 stdio RPC + dimedb",
      rps: 20279,
      p50: "595 µs",
      cat: "polyglot",
    },
    {
      name: "Durable TS Write (fsync Group-Commit)",
      sub: "c=16 · QuickJS-NG → dimedb WAL fsync",
      rps: 13816,
      p50: "1.01 ms",
      cat: "durable",
    },
    {
      name: "3-Node Encrypted Raft Quorum Write",
      sub: "c=16 · X25519 + PSK + ChaCha20-Poly1305 RPO=0",
      rps: 2922,
      p50: "4.94 ms",
      cat: "durable",
    },
  ];

  const benchChartEl = document.getElementById("bench-chart");

  function renderBenchmarks(filter) {
    const items = filter === "all" ? BENCHMARKS : BENCHMARKS.filter((b) => b.cat === filter);
    const maxRps = Math.max(...items.map((b) => b.rps), 1);
    benchChartEl.innerHTML = items
      .map((b) => {
        const pct = Math.max(3, Math.round((b.rps / maxRps) * 100));
        return `<div class="bench-row">
          <div>
            <div class="bench-name">${esc(b.name)}</div>
            <span class="bench-sub">${esc(b.sub)}</span>
          </div>
          <div class="bench-track"><div class="bench-bar" style="width:${pct}%"></div></div>
          <div class="bench-val mono">
            <strong>${b.rps.toLocaleString()}</strong> req/s
            <span>(${esc(b.p50)})</span>
          </div>
        </div>`;
      })
      .join("");
  }
  renderBenchmarks("all");

  document.querySelectorAll(".filter-pill").forEach((pill) => {
    pill.addEventListener("click", () => {
      document.querySelectorAll(".filter-pill").forEach((p) => {
        p.classList.remove("active");
        p.setAttribute("aria-selected", "false");
      });
      pill.classList.add("active");
      pill.setAttribute("aria-selected", "true");
      renderBenchmarks(pill.dataset.bench);
    });
  });

  // ---------------------------------------------------------------------------
  // 7. Deployment Recipes
  // ---------------------------------------------------------------------------
  const DEPLOY_RECIPES = {
    acme: `# Run directly on a VPS with automatic Let's Encrypt HTTPS, HTTP/3 & port-80 308 redirect!
# This is the exact pattern powering https://bebox.run itself:

[server]
listen = "0.0.0.0:443"

[admin]
token = "{env.BEBOX_ADMIN_TOKEN}"

[tls]
enabled = true
domains = ["bebox.run", "www.bebox.run"]
acme_email = "ops@bebox.run"
cache_dir = "data/acme"
http3 = true           # TCP TLS 1.3 (h2/http1.1) + UDP HTTP/3 (QUIC)
http_redirect = true   # Auto-binds :80 for HTTP-01 challenges + 308 -> https://
renew_before_days = 30 # Zero-downtime live cert hot-swap

# Start production server:
#   BEBOX_ADMIN_TOKEN="$(openssl rand -hex 32)" bebox -c bebox.prod.toml serve`,

    boxc: `# Compile your entire backend + static SPA into ONE stripped native executable:
bebox build --target native --dist

# What boxc does automatically:
# 1. Transpiles .ts -> .js at build time (drops oxc compiler from binary)
# 2. AOT-compiles .wasm -> native .cwasm (drops Cranelift JIT from binary)
# 3. Fuses [state] schemas & [sql.queries] into zero-alloc typed Rust structs
# 4. Feature-gates runtime crates so you ship ONLY what your app uses!`,

    docker: `# Generate a hardened multi-stage Dockerfile tailored to your bebox.toml:
bebox build --target image

# Build & run with one persistent volume (zero Redis or Postgres add-ons):
docker build -f dist/image/Dockerfile -t my-app .
docker run -p 8080:8080 -v my-app-data:/data \\
  -e BEBOX_ADMIN_TOKEN=secret my-app

# Ready out-of-the-box for Fly.io, Railway, Render, Cloud Run & Kubernetes.`,

    raft: `# 3-Node HA Cluster (RPO = 0) with automatic X25519 + PSK + ChaCha20-Poly1305 encryption
[cluster]
node_id = 1
listen = "10.0.0.1:9101"
auth_token = "{env.BEBOX_CLUSTER_TOKEN}"
read_consistency = "linearizable"
forward_to_leader = true

# Same peer list on every node (each node skips its own node_id)
[[cluster.peers]]
id = 1
addr = "10.0.0.1:9101"
url = "https://node1.example.com"

[[cluster.peers]]
id = 2
addr = "10.0.0.2:9101"
url = "https://node2.example.com"

[[cluster.peers]]
id = 3
addr = "10.0.0.3:9101"
url = "https://node3.example.com"

# Push zero-downtime Cartridge deploys atomically across the cluster:
#   bebox pack --version 2 -o v2.cartridge
#   bebox deploy v2.cartridge --url https://node1.example.com --token "$BEBOX_ADMIN_TOKEN"`,
  };

  const deployCodeEl = document.getElementById("deploy-code");
  function renderDeployTab(key) {
    deployCodeEl.innerHTML = highlightCode(DEPLOY_RECIPES[key] || DEPLOY_RECIPES.acme);
  }
  renderDeployTab("acme");

  document.querySelectorAll(".deploy-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".deploy-tab").forEach((b) => {
        b.classList.remove("active");
        b.setAttribute("aria-selected", "false");
      });
      btn.classList.add("active");
      btn.setAttribute("aria-selected", "true");
      renderDeployTab(btn.dataset.deploy);
    });
  });

  // ---------------------------------------------------------------------------
  // 8. Live Docs Grid (category pills via /api/docs?category=...)
  // ---------------------------------------------------------------------------
  const docsGridEl = document.getElementById("docs-grid");
  const docsCatFiltersEl = document.getElementById("docs-cat-filters");

  async function fetchDocsByCategory(category) {
    docsCatFiltersEl.querySelectorAll(".filter-pill").forEach((pill) => {
      const active = pill.dataset.cat === category;
      pill.classList.toggle("active", active);
      pill.setAttribute("aria-selected", active ? "true" : "false");
    });
    const url =
      category === "all"
        ? "/api/docs"
        : `/api/docs?category=${encodeURIComponent(category)}`;
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      renderDocCards(docsGridEl, data.results, false);
    } catch {
      docsGridEl.innerHTML =
        '<div class="muted">Start the site with `bebox dev` to browse live rodedb docs.</div>';
    }
  }

  async function initDocsSection() {
    try {
      const res = await fetch("/api/docs");
      if (!res.ok) return;
      const data = await res.json();
      const categories = [];
      for (const doc of data.results || []) {
        if (!categories.includes(doc.category)) categories.push(doc.category);
      }
      docsCatFiltersEl.innerHTML = ["all", ...categories]
        .map(
          (cat) =>
            `<button class="filter-pill ${cat === "all" ? "active" : ""}" data-cat="${esc(cat)}" role="tab" aria-selected="${cat === "all" ? "true" : "false"}">${
              cat === "all" ? "All" : esc(cat)
            }</button>`,
        )
        .join("");

      docsCatFiltersEl.querySelectorAll(".filter-pill").forEach((pill) => {
        pill.addEventListener("click", () => fetchDocsByCategory(pill.dataset.cat));
      });

      renderDocCards(docsGridEl, data.results, false);
    } catch {
      docsGridEl.innerHTML =
        '<div class="muted">Start the site with `bebox dev` to browse live rodedb docs.</div>';
    }
  }

  initDocsSection();
})();
