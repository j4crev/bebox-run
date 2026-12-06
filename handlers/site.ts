// Live TypeScript handlers for bebox.run — executed in-process by bebox's
// embedded QuickJS-NG + oxc runtime with zero external Node/Bun install.

interface DocEntry {
  id: number;
  slug: string;
  category: string;
  title: string;
  summary: string;
  body: string;
  snippet: string;
}

const SEED_DOCS: DocEntry[] = [
  {
    id: 1,
    slug: "quickstart",
    category: "Getting Started",
    title: "Zero to Running Backend in 60 Seconds",
    summary: "Install the single bebox binary, declare routes and storage in bebox.toml, and launch live reload with bebox dev.",
    body: "quickstart getting started install cli curl config configuration toml bebox.toml bebox dev bebox check bebox plan single binary backend runtime zero external database zero redis live reload cartridge hot swap",
    snippet: `curl -fsSL https://bebox.run/install.sh | sh\nbebox check && bebox dev`,
  },
  {
    id: 2,
    slug: "declarative-security",
    category: "Routing & Security",
    title: "Config-First Routing, Auth & Rate Limits (unsworn)",
    summary: "Define routes, API keys, JWKS JWT verification, parameter constraints, CORS, and durable rate limits in bebox.toml before handler code ever executes.",
    body: "config configuration config-first declarative toml bebox.toml unsworn routing routes security auth authentication api key jwt jwks clerk auth0 supabase validation params schema rate limit cors ip allowlist middleware gateway rejection before handler",
    snippet: `[auth.jwt]\ntype = "jwt"\nurl = "https://your-app.clerk.accounts.dev/.well-known/jwks.json"\n\n[[route]]\npath = "/accounts/{id}"\nauth = "jwt"\nrate_limit = { requests = 60, per = "60s" }`,
  },
  {
    id: 3,
    slug: "dimedb-state",
    category: "Storage Engines",
    title: "In-Memory Transactional State ([state] / dimedb)",
    summary: "Microsecond in-memory B-Tree state machine with WAL durability, snapshots, and deterministic command invariants for ledgers, holds, and counters.",
    body: "dimedb state database storage in memory transactional ledger balances holds counters wal snapshots deterministic invariants atomic at most once request id idempotency redis replacement",
    snippet: `[state]\ndir = "data/state"\npreset = "ledger"\n\n// In handler:\nconst res = ctx.state.call("Debit", ctx.requestId, { account: 1001, amount: 25 });`,
  },
  {
    id: 4,
    slug: "rodedb-sql",
    category: "Storage Engines",
    title: "SQL, JSON, BM25 Full-Text & Vector Search ([sql] / rodedb)",
    summary: "CoW-paged B+Tree SQL database for datasets larger than RAM with SSI OCC transactions, BM25 keyword search, and Int8-quantized filtered vector search.",
    body: "rodedb sql database storage postgres sqlite relational tables json documents bm25 fulltext full text search elasticsearch vector embeddings pinecone cosine distance near match ssi occ transactions sieve buffer pool",
    snippet: `const rows = ctx.sql.query(\n  "SELECT id, title, BM25(description, $1) AS score FROM products WHERE description MATCH $1 ORDER BY score DESC LIMIT 10",\n  [q]\n).rows;`,
  },
  {
    id: 5,
    slug: "mirror-multicommit",
    category: "Storage Engines",
    title: "Live [[sql.mirror]] & Atomic multiCommit",
    summary: "Mirror [state] tables into [sql] continuously with startup backfill, or commit across dimedb and rodedb atomically in one Raft entry via ctx.multiCommit.",
    body: "sql mirror projection backfill lag recovery multicommit single cluster mode atomic commit transaction dimedb rodedb raft entry checkout ledger order",
    snippet: `ctx.multiCommit(\n  "Debit", ctx.requestId, { account, amount },\n  "INSERT INTO orders (id, account_id, total_cents) VALUES ($1, $2, $3)",\n  [orderId, account, amount]\n);`,
  },
  {
    id: 6,
    slug: "read-set-cache",
    category: "Performance",
    title: "Exact Read-Set HTTP Cache Invalidation",
    summary: "64-shard in-process HTTP cache (539k req/s) that tracks every dimedb key and rodedb range read and surgically evicts cached responses on commit—zero stale reads.",
    body: "read set cache caching invalidation readset zero stale ttl guessing surgical eviction dimedb rodedb change feed 539k req s cache ttl vary redis cdn",
    snippet: `[[route]]\npath = "/accounts/{id}"\nmethod = "GET"\ncache = { ttl = "60s" } # auto-evicted the instant accounts:{id} mutates!\nhandler = "handlers/wallet.ts#getAccount"`,
  },
  {
    id: 7,
    slug: "reactive-sse-streams",
    category: "Realtime",
    title: "Zero-Infra Reactive [[stream]] SSE",
    summary: "Stream live row deltas from [state] or [sql] tables over Server-Sent Events with key filtering and full auth enforcement—no Redis Pub/Sub or Kafka required.",
    body: "reactive stream streaming sse server sent events realtime real time live change feed state_table sql_table key_query event source pubsub kafka pusher websocket",
    snippet: `[[stream]]\npath = "/events/accounts"\nauth = "none"\nstate_table = "accounts"\nkey_query = "key"`,
  },
  {
    id: 8,
    slug: "polyglot-tiers",
    category: "Polyglot Runtimes",
    title: "Mix TypeScript, Rust, Go, Python, C & Zig in One App",
    summary: "Every route runs on the fastest tier for its language: Tier 0 fused TOML, Tier 1A Wasmtime, Tier 1B embedded QuickJS-NG, Tier 2 native Rust + PKU, and Tier 3 workers.",
    body: "polyglot handlers languages typescript ts javascript js quickjs oxc rust wasm webassembly wasmtime go golang tinygo wasip1 python pytorch numpy ai ml c zig native pku wrpkru boxhost abi",
    snippet: `// Same BoxHost ABI across TS, Rust, Go, Python, C & Zig\nctx.state.get("accounts", id);\nctx.sql.query("SELECT * FROM orders WHERE account_id = $1", [id]);\nctx.call("fast_risk_score", { id });`,
  },
  {
    id: 9,
    slug: "queues-and-outbox",
    category: "Background Work",
    title: "Transactional Job Queues & Atomic Outbox ([[job]])",
    summary: "Stage background jobs inside ctx.sql.tx via tx.enqueue so database writes and queued jobs commit or roll back atomically—with exponential backoff and DLQ recovery.",
    body: "background job jobs queue queues [[job]] transactional outbox tx.enqueue atomic retries exponential backoff dedupe dlq dead letter queue no redis bullmq sqs sidekiq worker",
    snippet: `ctx.sql.tx((tx) => {\n  tx.exec("INSERT INTO orders (id, status) VALUES ($1, 'pending')", [id]);\n  tx.enqueue("send_receipt", { orderId: id }, { dedupeKey: "rcpt-" + id });\n});`,
  },
  {
    id: 10,
    slug: "durable-crons",
    category: "Background Work",
    title: "Cluster-Safe UTC Crons ([[cron]])",
    summary: "5-field UTC crons and @every/@hourly/@daily shorthands backed by SystemDb Raft watermarks so restarts and leader failovers never double-fire.",
    body: "cron crons schedule scheduler utc [[cron]] recurring timer periodic @hourly @daily @weekly @every misfire skip catch_up leader only raft cluster safe",
    snippet: `[[cron]]\nname = "nightly_digest"\nschedule = "0 0 * * *"\nhandler = "handlers/jobs.ts#recordDigest"\nmisfire = "skip"`,
  },
  {
    id: 11,
    slug: "durable-workflows",
    category: "Background Work",
    title: "Multi-Step Durable Workflows ([[workflow]])",
    summary: "Write long-running workflows with ctx.journal, ctx.workflow.sleep, and ctx.workflow.waitEvent. Version-pinned to their starting Cartridge across live deploys.",
    body: "durable workflow workflows [[workflow]] journal sleep waitEvent signal replay crash recovery version pinned cartridge temporal inngest step functions webhook",
    snippet: `const risk = ctx.journal("risk_check", () => scoreOrder(orderId));\nctx.workflow.sleep("grace_period", "5m");\nconst sig = ctx.workflow.waitEvent("approved", { timeout: "24h" });`,
  },
  {
    id: 12,
    slug: "deterministic-sim",
    category: "Testing",
    title: "Whole-Backend Deterministic Simulation (bebox sim)",
    summary: "Replay HTTP routing, auth, dimedb, rodedb torn-write crash recovery, crons, workflows, and mocked outbound HTTP bit-for-bit from a single u64 seed.",
    body: "deterministic simulation testing test bebox sim seed virtual clock simbox simcluster crash snapshot torn write flight recorder reproducible mock outbound",
    snippet: `bebox sim --seed 42 --req "GET /api/runtime"\n// Rust tests: SimBox::advance_and_drain(ms) & SimCluster partition tests`,
  },
  {
    id: 13,
    slug: "raft-clustering",
    category: "High Availability",
    title: "Zero-VPN Encrypted Raft Clustering & Live Cartridges",
    summary: "3-5 node RPO=0 HA clusters with automatic X25519 + PSK + ChaCha20-Poly1305 encryption, follower-to-leader forwarding, and 154ms zero-downtime Cartridge deploys.",
    body: "raft cluster clustering peers high availability ha rpo 0 encrypted encryption x25519 psk chacha20 poly1305 zero vpn single cluster mode linearizable cartridge hot swap deploy rollback",
    snippet: `bebox pack --version 2 -o v2.cartridge\nbebox deploy v2.cartridge --url https://node1.example.com --token "$BEBOX_ADMIN_TOKEN"`,
  },
  {
    id: 14,
    slug: "native-acme-tls",
    category: "HTTPS & Networking",
    title: "Native ACME Let's Encrypt TLS 1.3, HTTP/3 & 308 Redirect",
    summary: "Automatic RFC 8555 HTTP-01 certificate issuance and renewal, companion port-80 308 HTTPS redirect with Host allowlisting, HSTS, and UDP HTTP/3 (QUIC).",
    body: "tls ssl https acme lets encrypt http-01 automatic certificate cert renewal http3 quic h2 hsts 308 redirect port 80 443 zero caddy nginx proxy",
    snippet: `[server]\nlisten = "0.0.0.0:443"\n\n[tls]\nenabled = true\ndomains = ["bebox.run", "www.bebox.run"]\nacme_email = "ops@bebox.run"\nhttp3 = true`,
  },
  {
    id: 15,
    slug: "s3-pitr-backups",
    category: "Durability",
    title: "Continuous S3/R2 WAL Streaming & Point-in-Time Recovery",
    summary: "Litestream-style continuous encrypted WAL and snapshot streaming across SystemDb, dimedb, and rodedb with exact timestamp PITR, cold-boot auto-restore, and local branching.",
    body: "backup backups pitr point in time recovery restore s3 r2 cloudflare minio tigris wal streaming snapshot chacha20 encryption auto restore branch litestream",
    snippet: `bebox backup status\nbebox restore --to 2026-12-05T00:00:00Z\nbebox branch staging-preview`,
  },
  {
    id: 16,
    slug: "boxc-build-and-cloud",
    category: "Deployment",
    title: "Standalone Native Binaries (boxc) & Cloud Docker Images",
    summary: "Compile your entire backend + static frontend into a single stripped native binary (`bebox build --target native --dist`) or tailored container image (`bebox build --target image`).",
    body: "boxc native build compile standalone binary static files spa docker dockerfile container image railway fly io render vps cloud deployment kubernetes",
    snippet: `bebox build --target native --dist\n# Or generate a hardened multi-stage Dockerfile:\nbebox build --target image`,
  },
  {
    id: 17,
    slug: "mcp-servers",
    category: "AI & MCP",
    title: "Remote MCP Servers for AI Agents",
    summary: "Expose existing REST routes or polyglot handlers as stateless Streamable HTTP MCP (2026-07-28) tools—or front an existing MCP server—with OAuth protected-resource metadata, scope-filtered tools/list, Origin checks, and per-tool rate limits.",
    body: "mcp model context protocol ai agents llm tools unsworn streamable http stateless 2026-07-28 oauth protected resource well-known audience scopes list_tools permitted origin dns rebinding tools/list tools/call routes as tools [[mcp.tool]] proxy per-tool policies outbound credentials request_id idempotency",
    snippet: `[mcp]\npath = "/mcp"\nauth = { scheme = "oauth", scopes = ["accounts:read"] }\norigin = { allow = ["https://claude.ai"] }\n\n[[route]]\npath = "/accounts/{id}"\nmethod = "GET"\nhandler = "handlers/wallet.ts#getAccount"\nmcp = { tool = "get_account", description = "Look up account balance", annotations = { read_only = true } }`,
  },
];

const MAX_DEMO_ACCOUNT_ID = 1000;
const MAX_SEARCH_QUERY_LEN = 128;
const MAX_CATEGORY_LEN = 64;
const VALID_DOC_CATEGORIES = new Set(SEED_DOCS.map((d) => d.category));

let docsSeeded = false;

function buildIndexedBody(doc: DocEntry): string {
  return `${doc.title} ${doc.category} ${doc.summary} ${doc.body} ${doc.snippet}`;
}

function ensureDocsSeeded(ctx: any): number {
  if (docsSeeded) return SEED_DOCS.length;
  const existingRows = ctx.sql.query(
    "SELECT id, slug, category, title, summary, body, snippet FROM docs ORDER BY id",
    [],
  ).rows;
  const byId = new Map<number, any>();
  for (const r of existingRows) {
    byId.set(Number(r.id), r);
  }

  let needsSync = existingRows.length !== SEED_DOCS.length;
  if (!needsSync) {
    for (const doc of SEED_DOCS) {
      const cur = byId.get(doc.id);
      if (
        !cur ||
        cur.slug !== doc.slug ||
        cur.category !== doc.category ||
        cur.title !== doc.title ||
        cur.summary !== doc.summary ||
        cur.body !== buildIndexedBody(doc) ||
        cur.snippet !== doc.snippet
      ) {
        needsSync = true;
        break;
      }
    }
  }

  if (!needsSync) {
    docsSeeded = true;
    return SEED_DOCS.length;
  }

  try {
    const seedIds = new Set(SEED_DOCS.map((d) => d.id));
    ctx.sql.tx((tx: any) => {
      const txExisting = tx.query("SELECT id FROM docs", []).rows;
      const existingIds = new Set<number>(txExisting.map((r: any) => Number(r.id)));
      for (const doc of SEED_DOCS) {
        const indexedBody = buildIndexedBody(doc);
        if (existingIds.has(doc.id)) {
          tx.exec(
            "UPDATE docs SET slug = $2, category = $3, title = $4, summary = $5, body = $6, snippet = $7 WHERE id = $1",
            [doc.id, doc.slug, doc.category, doc.title, doc.summary, indexedBody, doc.snippet],
          );
        } else {
          tx.exec(
            "INSERT INTO docs (id, slug, category, title, summary, body, snippet) VALUES ($1, $2, $3, $4, $5, $6, $7)",
            [doc.id, doc.slug, doc.category, doc.title, doc.summary, indexedBody, doc.snippet],
          );
        }
      }
      for (const id of existingIds) {
        if (!seedIds.has(id)) {
          tx.exec("DELETE FROM docs WHERE id = $1", [id]);
        }
      }
    });
    docsSeeded = true;
  } catch (_err) {
    // Concurrent seed/refresh race is safe; rows are now committed.
    docsSeeded = true;
  }
  return SEED_DOCS.length;
}

function parseDemoAccountId(raw: unknown): number | null {
  const id = Number(raw);
  if (!Number.isInteger(id) || id < 1 || id > MAX_DEMO_ACCOUNT_ID) {
    return null;
  }
  return id;
}

function ensureDemoAccount(ctx: any, id: number): { balance: number; created: boolean } {
  const row = ctx.state.get("accounts", id);
  if (row) {
    return { balance: Number(row.balance ?? 0), created: false };
  }
  // Deterministic request ID prevents duplicate idempotency entries under concurrent cold reads.
  ctx.state.call("CreateAccount", `seed-${id}`, {
    account: id,
    balance: 500,
  });
  const after = ctx.state.get("accounts", id);
  return { balance: Number(after?.balance ?? 500), created: true };
}

export function runtimeInfo(_req: any, ctx: any) {
  const docsCount = ensureDocsSeeded(ctx);
  const version = typeof ctx.version === "string" && ctx.version ? ctx.version : null;
  return {
    status: 200,
    json: {
      app: "bebox-run",
      bebox_version: version,
      runtime: version ? `bebox v${version}` : "bebox",
      engines: {
        router: "unsworn (radix + ReadSetCache)",
        state: "dimedb (in-memory WAL ledger)",
        sql: "rodedb (CoW B+Tree + BM25 + vector)",
        handlers: "QuickJS-NG + oxc (zero Node/Bun)",
      },
      docs_indexed: docsCount,
      server_time_ms: ctx.nowMs(),
      self_hosted: true,
    },
  };
}

export function getDemoAccount(req: any, ctx: any) {
  const id = parseDemoAccountId(req.params.id);
  if (id === null) {
    return { status: 400, json: { error: `account id must be an integer between 1 and ${MAX_DEMO_ACCOUNT_ID}` } };
  }
  let row = ctx.state.get("accounts", id);
  let seeded = false;
  if (!row) {
    ensureDemoAccount(ctx, id);
    row = ctx.state.get("accounts", id);
    seeded = true;
  }
  return {
    status: 200,
    json: {
      id,
      balance: Number(row?.balance ?? 500),
      seeded,
      handler_ran_at_ms: ctx.nowMs(),
      execution_token: String(ctx.rand()),
      engine: "dimedb",
      cache_ttl_seconds: 60,
    },
  };
}

export function creditDemoAccount(req: any, ctx: any) {
  const id = parseDemoAccountId(req.params.id);
  if (id === null) {
    return { status: 400, json: { error: `account id must be an integer between 1 and ${MAX_DEMO_ACCOUNT_ID}` } };
  }
  ensureDemoAccount(ctx, id);
  const rawAmt = Number(req.body?.amount ?? 25);
  const amount = Math.max(1, Math.min(10000, Math.floor(Number.isFinite(rawAmt) ? rawAmt : 25)));
  const res = ctx.state.call("Deposit", ctx.requestId, { account: id, amount });
  const row = ctx.state.get("accounts", id);
  return {
    status: res.outcome === "done" ? 200 : 409,
    json: {
      id,
      op: "Deposit",
      amount,
      outcome: res.outcome,
      balance: Number(row?.balance ?? 0),
      committed_at_ms: ctx.nowMs(),
      engine: "dimedb",
    },
  };
}

export function debitDemoAccount(req: any, ctx: any) {
  const id = parseDemoAccountId(req.params.id);
  if (id === null) {
    return { status: 400, json: { error: `account id must be an integer between 1 and ${MAX_DEMO_ACCOUNT_ID}` } };
  }
  ensureDemoAccount(ctx, id);
  const rawAmt = Number(req.body?.amount ?? 15);
  const amount = Math.max(1, Math.min(10000, Math.floor(Number.isFinite(rawAmt) ? rawAmt : 15)));
  const res = ctx.state.call("Debit", ctx.requestId, { account: id, amount });
  const row = ctx.state.get("accounts", id);
  const ok = res.outcome === "done";
  return {
    status: ok ? 200 : 409,
    json: {
      id,
      op: "Debit",
      amount,
      outcome: res.outcome,
      error: ok ? null : "insufficient balance (enforced by dimedb invariant)",
      balance: Number(row?.balance ?? 0),
      committed_at_ms: ctx.nowMs(),
      engine: "dimedb",
    },
  };
}

export function getMirroredAccountView(req: any, ctx: any) {
  const id = parseDemoAccountId(req.params.id);
  if (id === null) {
    return { status: 400, json: { error: `account id must be an integer between 1 and ${MAX_DEMO_ACCOUNT_ID}` } };
  }
  const rows = ctx.sql.query("SELECT id, data FROM account_views WHERE id = $1", [id]).rows;
  if (rows.length === 0) {
    return {
      status: 404,
      json: {
        id,
        mirrored: false,
        message: "Mutate or initialize this account first to trigger [[sql.mirror]] replication.",
      },
    };
  }
  return {
    status: 200,
    json: {
      id,
      mirrored: true,
      source: "rodedb (via [[sql.mirror]] from dimedb)",
      row: rows[0],
    },
  };
}

export function rateLimitedDemo(_req: any, ctx: any) {
  return {
    status: 200,
    json: {
      ok: true,
      limit: "5 requests / 15s per IP",
      enforced_by: "unsworn + SystemDb (zero Redis)",
      served_at_ms: ctx.nowMs(),
      nonce: String(ctx.rand()),
    },
  };
}

export function listDocs(req: any, ctx: any) {
  ensureDocsSeeded(ctx);
  const cat = String(req.query?.category ?? "").trim().slice(0, MAX_CATEGORY_LEN);
  if (cat && !VALID_DOC_CATEGORIES.has(cat)) {
    return {
      status: 200,
      json: {
        count: 0,
        engine: "rodedb",
        results: [],
      },
    };
  }
  const rows = cat
    ? ctx.sql.query(
        "SELECT id, slug, category, title, summary, snippet FROM docs WHERE category = $1 ORDER BY id",
        [cat],
      ).rows
    : ctx.sql.query(
        "SELECT id, slug, category, title, summary, snippet FROM docs ORDER BY id",
        [],
      ).rows;
  return {
    status: 200,
    json: {
      count: rows.length,
      engine: "rodedb",
      results: rows,
    },
  };
}

export function searchDocs(req: any, ctx: any) {
  ensureDocsSeeded(ctx);
  const raw = String(req.query?.q ?? "").trim().slice(0, MAX_SEARCH_QUERY_LEN);
  // Keep alphanumeric + hyphen/underscore terms so BM25 full-text query stays clean.
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-\s]/g, " ").replace(/\s+/g, " ").trim();
  if (!cleaned) {
    const all = ctx.sql.query(
      "SELECT id, slug, category, title, summary, snippet FROM docs ORDER BY id",
      [],
    ).rows;
    return {
      status: 200,
      json: {
        query: "",
        count: all.length,
        engine: "rodedb-bm25",
        results: all,
      },
    };
  }

  const rows = ctx.sql.query(
    "SELECT id, slug, category, title, summary, snippet, BM25(body, $1) AS score FROM docs WHERE body MATCH $1 ORDER BY score DESC LIMIT 12",
    [cleaned],
  ).rows;

  return {
    status: 200,
    json: {
      query: cleaned,
      count: rows.length,
      engine: "rodedb-bm25",
      results: rows,
    },
  };
}
