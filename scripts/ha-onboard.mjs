// Prepares the dev container's Home Assistant: completes the onboarding, so
// the dashboard is reachable without clicking through the wizard, downloads the
// kongo09 icon pack, and gives the two persons a state. Safe to run again: it
// only does what is still missing.
//
// The account is for the local test instance only (published on 127.0.0.1).
import { existsSync, writeFileSync } from "node:fs";

const BASE = process.env.HA_URL ?? "http://homeassistant:8123";
const CLIENT_ID = `${BASE}/`;
const USER = { name: "Dev", username: "dev", password: "dev-dev-dev", language: "en" };

// https://github.com/kongo09/hass-kongo09-icons, release v2.0.0. Downloaded into
// the ha_vendor volume, which Home Assistant serves as /local/vendor and the
// dev container sees as /ha-vendor. Never copied into the repository.
const ICONS_TAG = "v2.0.0";
const ICONS_URL = `https://raw.githubusercontent.com/kongo09/hass-kongo09-icons/${ICONS_TAG}/dist/hass-kongo09-icons.js`;
const ICONS_FILE = "/ha-vendor/hass-kongo09-icons.js";

// Persons have no tracker in the test instance: their state is set here.
const PERSONS = { "person.alex": "home", "person.robin": "not_home" };

async function waitForHa() {
  for (let attempt = 0; attempt < 90; attempt++) {
    try {
      const res = await fetch(`${BASE}/api/onboarding`);
      if (res.ok) return await res.json();
      // 404 means onboarding is finished and the endpoint is gone.
      if (res.status === 404) return [];
    } catch {
      // Not up yet.
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Home Assistant did not answer at ${BASE} within 3 minutes.`);
}

async function post(path, body, token) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body ?? {}),
  });
  if (!res.ok) {
    throw new Error(`${path} failed: ${res.status} ${await res.text()}`);
  }
  return res.headers.get("content-type")?.includes("json") ? res.json() : undefined;
}

async function get(path, token) {
  const res = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error(`${path} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function tokenFor(code) {
  const res = await fetch(`${BASE}/auth/token`, {
    method: "POST",
    body: new URLSearchParams({ grant_type: "authorization_code", code, client_id: CLIENT_ID }),
  });
  if (!res.ok) throw new Error(`/auth/token failed: ${res.status} ${await res.text()}`);
  return (await res.json()).access_token;
}

async function login() {
  const flow = await post("/auth/login_flow", {
    client_id: CLIENT_ID,
    handler: ["homeassistant", null],
    redirect_uri: CLIENT_ID,
  });
  const done = await post(`/auth/login_flow/${flow.flow_id}`, {
    username: USER.username,
    password: USER.password,
    client_id: CLIENT_ID,
  });
  return tokenFor(done.result);
}

async function downloadIcons() {
  if (existsSync(ICONS_FILE)) return;
  if (!existsSync("/ha-vendor")) {
    throw new Error("/ha-vendor is missing: recreate the containers (docker compose up -d).");
  }
  const res = await fetch(ICONS_URL);
  if (!res.ok) throw new Error(`Download of the icon pack failed: ${res.status} ${ICONS_URL}`);
  writeFileSync(ICONS_FILE, Buffer.from(await res.arrayBuffer()));
  console.log(`Downloaded the kongo09 icon pack ${ICONS_TAG}. Reload the browser.`);
}

/** Persons without a tracker start as "unknown"; give them a state once. */
async function setPersons(token) {
  for (const [entityId, state] of Object.entries(PERSONS)) {
    const current = await get(`/api/states/${entityId}`, token).catch(() => undefined);
    if (current && current.state !== "unknown") continue;
    const attributes = { ...(current?.attributes ?? {}) };
    await post(`/api/states/${entityId}`, { state, attributes }, token);
    console.log(`${entityId} is now ${state}.`);
  }
}

async function setUp(token) {
  await downloadIcons();
  await setPersons(token);
}

const steps = await waitForHa();
const pending = new Set(steps.filter((s) => !s.done).map((s) => s.step));

if (!pending.has("user")) {
  console.log("Onboarding is already done.");
  await setUp(await login());
  process.exit(0);
}

const { auth_code: code } = await post("/api/onboarding/users", {
  client_id: CLIENT_ID,
  ...USER,
});
const token = await tokenFor(code);

if (pending.has("core_config")) await post("/api/onboarding/core_config", {}, token);
if (pending.has("analytics")) await post("/api/onboarding/analytics", {}, token);
if (pending.has("integration")) {
  await post(
    "/api/onboarding/integration",
    { client_id: CLIENT_ID, redirect_uri: `${CLIENT_ID}?auth_callback=1` },
    token,
  );
}

console.log(`Onboarding done. User "${USER.username}", password "${USER.password}".`);
await setUp(token);
