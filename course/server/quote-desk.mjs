// Quote Desk: a tiny, dependency-free practice app for the Playwright course.
// It simulates an insurance agent portal: log in, pick a carrier, get a quote.
//
//   node course/server/quote-desk.mjs        -> http://localhost:4300
//
// Users:   an agent (creates quotes) and a manager (approves them). See seed.json.
// Pages:   GET /login, GET /quotes (agent), GET /approvals (manager)
// API:     POST /api/login, POST /api/logout, GET /api/me,
//          GET /api/carriers, GET|POST /api/quotes, GET|DELETE /api/quotes/:id,
//          POST /api/quotes/:id/approve (manager only)
// Auth:    session cookie (set by /api/login) OR "Authorization: Bearer <token>"
// State:   in memory; restarts clean.

import http from "node:http";
import crypto from "node:crypto";
import { readFileSync } from "node:fs";

const seed = JSON.parse(readFileSync(new URL("./seed.json", import.meta.url), "utf8"));
// Users by email. Lesson 04 uses both roles: two saved sessions, two browser contexts.
const USERS = new Map([
  [seed.testAgent.email, { ...seed.testAgent, role: "agent" }],
  [seed.testManager.email, { ...seed.testManager, role: "manager" }],
]);
const CARRIERS = seed.carriers;

const PORT = Number(process.env.QUOTE_DESK_PORT || 4300);
const sessions = new Map(); // token -> email
const quotes = new Map(); // id -> quote
let nextQuoteId = 1;

// ---------- business rules (the thing we test) ----------
export function calculatePremium({ carrierId, driverAge, vehicleYear, coverage }) {
  const carrier = CARRIERS.find((c) => c.id === carrierId);
  let premium = carrier.basePremium;
  if (driverAge < 25) premium *= 1.5;
  else if (driverAge >= 65) premium *= 1.2;
  if (vehicleYear < 2010) premium *= 0.9;
  if (coverage === "full") premium *= 1.4;
  return Math.round(premium);
}

function validateQuote(body) {
  const errors = [];
  if (!CARRIERS.some((c) => c.id === body.carrierId)) errors.push("carrierId is not a known carrier");
  if (!Number.isInteger(body.driverAge) || body.driverAge < 16 || body.driverAge > 99)
    errors.push("driverAge must be an integer between 16 and 99");
  if (!Number.isInteger(body.vehicleYear) || body.vehicleYear < 1990 || body.vehicleYear > 2027)
    errors.push("vehicleYear must be an integer between 1990 and 2027");
  if (!["basic", "full"].includes(body.coverage)) errors.push("coverage must be 'basic' or 'full'");
  return errors;
}

// ---------- helpers ----------
function send(res, status, body, headers = {}) {
  const isJson = typeof body !== "string";
  res.writeHead(status, {
    "Content-Type": isJson ? "application/json" : "text/html; charset=utf-8",
    ...headers,
  });
  res.end(isJson ? JSON.stringify(body) : body);
}

function readJson(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk));
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve(null);
      }
    });
  });
}

function currentToken(req) {
  const auth = req.headers.authorization || "";
  if (auth.startsWith("Bearer ")) return auth.slice(7);
  const cookie = (req.headers.cookie || "").split(";").map((c) => c.trim());
  const session = cookie.find((c) => c.startsWith("session="));
  return session ? session.slice(8) : null;
}

function currentUser(req) {
  const token = currentToken(req);
  return token ? sessions.get(token) || null : null;
}

const isManager = (email) => USERS.get(email)?.role === "manager";

// Never expose `owner`. Managers see it renamed to `agent`, so they know whose quote it is.
function toPublic(quote, forManager = false) {
  const { owner, ...publicQuote } = quote;
  return forManager ? { ...publicQuote, agent: owner } : publicQuote;
}

// ---------- pages ----------
const layout = (title, body) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${title} · Quote Desk</title>
<style>
  body{font-family:system-ui,sans-serif;max-width:720px;margin:40px auto;padding:0 16px;color:#222}
  label{display:block;margin:12px 0 4px} input,select{padding:6px;width:260px}
  button{margin-top:16px;padding:8px 16px;cursor:pointer}
  .error{color:#b00020} .result{margin-top:16px;padding:12px;background:#eef7ee;border-radius:6px}
  table{border-collapse:collapse;margin-top:24px;width:100%} td,th{border:1px solid #ddd;padding:6px;text-align:left}
  header{display:flex;justify-content:space-between;align-items:center}
</style></head><body>${body}</body></html>`;

const loginPage = () =>
  layout(
    "Sign in",
    `<h1>Quote Desk</h1>
  <form id="login">
    <label for="email">Email</label><input id="email" type="email" autocomplete="username">
    <label for="password">Password</label><input id="password" type="password" autocomplete="current-password">
    <button type="submit">Sign in</button>
    <p class="error" role="alert" hidden></p>
  </form>
  <script>
    document.getElementById('login').addEventListener('submit', async (e) => {
      e.preventDefault();
      const res = await fetch('/api/login', { method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({ email: email.value, password: password.value }) });
      if (res.ok) { const { role } = await res.json(); location.href = role === 'manager' ? '/approvals' : '/quotes'; return; }
      const alert = document.querySelector('[role=alert]');
      alert.textContent = 'Invalid email or password'; alert.hidden = false;
    });
  </script>`
  );

const quotesPage = (email) =>
  layout(
    "Quotes",
    `<header><h1>New auto quote</h1>
    <span>Signed in as <strong data-testid="current-user">${email}</strong>
    <button id="logout" type="button">Sign out</button></span></header>
  <form id="quote">
    <label for="carrier">Carrier</label>
    <select id="carrier"><option value="">Loading carriers…</option></select>
    <label for="age">Driver age</label><input id="age" type="number">
    <label for="year">Vehicle year</label><input id="year" type="number">
    <fieldset style="margin-top:12px"><legend>Coverage</legend>
      <label><input type="radio" name="coverage" value="basic" checked style="width:auto"> Basic</label>
      <label><input type="radio" name="coverage" value="full" style="width:auto"> Full</label>
    </fieldset>
    <button type="submit">Get quote</button>
  </form>
  <p class="error" role="alert" hidden></p>
  <div class="result" role="status" hidden></div>
  <h2>Saved quotes</h2>
  <table aria-label="Saved quotes"><thead><tr><th>#</th><th>Carrier</th><th>Coverage</th><th>Premium</th><th>Status</th></tr></thead>
  <tbody></tbody></table>
  <script>
    const alertBox = document.querySelector('[role=alert]');
    const result = document.querySelector('[role=status]');
    const fail = (msg) => { alertBox.textContent = msg; alertBox.hidden = false; };
    let carriers = [];
    async function loadCarriers() {
      const res = await fetch('/api/carriers');
      if (!res.ok) return fail('Could not load carriers. Try again later.');
      carriers = await res.json();
      carrier.innerHTML = '<option value="">Select a carrier</option>' +
        carriers.map(c => '<option value="' + c.id + '">' + c.name + '</option>').join('');
    }
    async function loadQuotes() {
      const res = await fetch('/api/quotes');
      if (!res.ok) return;
      const list = await res.json();
      document.querySelector('tbody').innerHTML = list.map(q =>
        '<tr><td>' + q.id + '</td><td>' + q.carrierName + '</td><td>' + q.coverage + '</td><td>$' + q.premium + '</td><td>' + q.status + '</td></tr>').join('');
    }
    document.getElementById('quote').addEventListener('submit', async (e) => {
      e.preventDefault(); alertBox.hidden = true; result.hidden = true;
      const body = { carrierId: Number(carrier.value), driverAge: Number(age.value),
        vehicleYear: Number(year.value), coverage: document.querySelector('[name=coverage]:checked').value };
      const res = await fetch('/api/quotes', { method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body) });
      if (res.status === 400) { const err = await res.json(); return fail(err.errors.join('. ')); }
      if (!res.ok) return fail('Something went wrong. Try again.');
      const q = await res.json();
      result.textContent = 'Quote #' + q.id + ': $' + q.premium + ' per year with ' + q.carrierName;
      result.hidden = false;
      loadQuotes();
    });
    document.getElementById('logout').addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' }); location.href = '/login';
    });
    loadCarriers(); loadQuotes();
  </script>`
  );

const approvalsPage = (email) =>
  layout(
    "Approvals",
    `<header><h1>Quote approvals</h1>
    <span>Signed in as <strong data-testid="current-user">${email}</strong>
    <button id="logout" type="button">Sign out</button></span></header>
  <table aria-label="Quotes to approve"><thead><tr><th>#</th><th>Agent</th><th>Carrier</th><th>Premium</th><th>Status</th><th>Action</th></tr></thead>
  <tbody></tbody></table>
  <script>
    async function loadQuotes() {
      const res = await fetch('/api/quotes');
      if (!res.ok) return;
      const list = await res.json();
      document.querySelector('tbody').innerHTML = list.map(q =>
        '<tr><td>' + q.id + '</td><td>' + q.agent + '</td><td>' + q.carrierName + '</td><td>$' + q.premium +
        '</td><td>' + q.status + '</td><td>' + (q.status === 'pending'
          ? '<button type="button" data-id="' + q.id + '">Approve</button>' : '') + '</td></tr>').join('');
    }
    document.querySelector('tbody').addEventListener('click', async (e) => {
      const id = e.target.dataset.id;
      if (!id) return;
      await fetch('/api/quotes/' + id + '/approve', { method: 'POST' });
      loadQuotes();
    });
    document.getElementById('logout').addEventListener('click', async () => {
      await fetch('/api/logout', { method: 'POST' }); location.href = '/login';
    });
    loadQuotes();
  </script>`
  );

// ---------- router ----------
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const path = url.pathname;
  const user = currentUser(req);

  // pages
  if (req.method === "GET" && (path === "/" || path === "/login")) return send(res, 200, loginPage());
  if (req.method === "GET" && path === "/quotes") {
    if (!user) return send(res, 302, "", { Location: "/login" });
    if (isManager(user)) return send(res, 302, "", { Location: "/approvals" });
    return send(res, 200, quotesPage(user));
  }
  if (req.method === "GET" && path === "/approvals") {
    if (!user) return send(res, 302, "", { Location: "/login" });
    if (!isManager(user)) return send(res, 403, layout("Forbidden", "<h1>Managers only</h1>"));
    return send(res, 200, approvalsPage(user));
  }
  if (req.method === "GET" && path === "/health") return send(res, 200, { ok: true });

  // public API
  if (req.method === "POST" && path === "/api/login") {
    const body = await readJson(req);
    const account = body && USERS.get(body.email);
    if (!account || body.password !== account.password)
      return send(res, 401, { error: "Invalid email or password" });
    const token = crypto.randomUUID();
    sessions.set(token, body.email);
    return send(res, 200, { token, name: account.name, role: account.role }, {
      "Set-Cookie": `session=${token}; HttpOnly; Path=/; SameSite=Lax`,
    });
  }

  // everything below needs auth
  if (path.startsWith("/api/") && !user) return send(res, 401, { error: "Not authenticated" });

  if (req.method === "POST" && path === "/api/logout") {
    sessions.delete(currentToken(req)); // ends only THIS session, not the user's others
    return send(res, 204, "", { "Set-Cookie": "session=; Path=/; Max-Age=0" });
  }
  if (req.method === "GET" && path === "/api/me") {
    const { name, role } = USERS.get(user);
    return send(res, 200, { email: user, name, role });
  }
  if (req.method === "GET" && path === "/api/carriers")
    return send(res, 200, CARRIERS.map(({ id, name }) => ({ id, name })));

  if (path === "/api/quotes" && req.method === "GET") {
    // Agents see their own quotes; the manager sees everyone's.
    if (isManager(user)) return send(res, 200, [...quotes.values()].map((q) => toPublic(q, true)));
    return send(res, 200, [...quotes.values()].filter((q) => q.owner === user).map((q) => toPublic(q)));
  }

  if (path === "/api/quotes" && req.method === "POST") {
    const body = await readJson(req);
    if (!body) return send(res, 400, { errors: ["Body must be valid JSON"] });
    const errors = validateQuote(body);
    if (errors.length) return send(res, 400, { errors });
    const carrier = CARRIERS.find((c) => c.id === body.carrierId);
    const quote = {
      id: nextQuoteId++,
      carrierId: carrier.id,
      carrierName: carrier.name,
      driverAge: body.driverAge,
      vehicleYear: body.vehicleYear,
      coverage: body.coverage,
      premium: calculatePremium(body),
      status: "pending", // the manager approves it (lesson 04)
      createdAt: new Date().toISOString(),
      owner: user,
    };
    quotes.set(quote.id, quote);
    return send(res, 201, toPublic(quote), { Location: `/api/quotes/${quote.id}` });
  }

  // Authorization, not just authentication: an agent is logged in but still gets 403 here.
  const approveMatch = path.match(/^\/api\/quotes\/(\d+)\/approve$/);
  if (approveMatch && req.method === "POST") {
    if (!isManager(user)) return send(res, 403, { error: "Only managers can approve quotes" });
    const quote = quotes.get(Number(approveMatch[1]));
    if (!quote) return send(res, 404, { error: "Quote not found" });
    quote.status = "approved";
    return send(res, 200, toPublic(quote, true));
  }

  const match = path.match(/^\/api\/quotes\/(\d+)$/);
  if (match) {
    const quote = quotes.get(Number(match[1]));
    if (!quote || quote.owner !== user) return send(res, 404, { error: "Quote not found" });
    if (req.method === "GET") return send(res, 200, toPublic(quote));
    if (req.method === "DELETE") {
      quotes.delete(quote.id);
      return send(res, 204, "");
    }
  }

  send(res, 404, { error: "Not found" });
});

server.listen(PORT, () => console.log(`Quote Desk listening on http://localhost:${PORT}`));
