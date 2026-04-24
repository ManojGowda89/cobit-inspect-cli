const domainFilterEl = document.getElementById("domainFilter");
const typeFilterEl = document.getElementById("typeFilter");
const methodFilterEl = document.getElementById("methodFilter");
const searchInputEl = document.getElementById("searchInput");
const summaryEl = document.getElementById("summary");
const lastUpdatedEl = document.getElementById("lastUpdated");
const clearBtn = document.getElementById("clearBtn");
const reloadAllBtn = document.getElementById("reloadAllBtn");
const reloadNetworkBtn = document.getElementById("reloadNetworkBtn");
const reloadLocalBtn = document.getElementById("reloadLocalBtn");
const reloadSessionBtn = document.getElementById("reloadSessionBtn");
const reloadConsoleBtn = document.getElementById("reloadConsoleBtn");

const networkRowsEl = document.getElementById("networkRows");
const localRowsEl = document.getElementById("localRows");
const sessionRowsEl = document.getElementById("sessionRows");
const rawEventsEl = document.getElementById("rawEvents");
const networkDetailEl = document.getElementById("networkDetail");
const consoleRowsEl = document.getElementById("consoleRows");

let allEvents = [];
let networkEvents = [];
let consoleEvents = [];
let storageByDomain = new Map();
let refreshInFlight = false;
let refreshTimer = null;
let selectedRequestId = "";

function toHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return "invalid";
  }
}

function hostWithoutPort(inputHost) {
  const host = String(inputHost || "").toLowerCase();
  if (!host) return "";

  const idx = host.indexOf(":");
  return idx >= 0 ? host.slice(0, idx) : host;
}

function isCobitInternalUrl(url) {
  const host = toHost(url).toLowerCase();
  return host === "127.0.0.1:8971" || host === "localhost:8971";
}

function domainMatches(selectedDomain, url) {
  if (selectedDomain === "__all__") {
    return true;
  }

  const selectedHost = String(selectedDomain || "").toLowerCase();
  const eventHost = toHost(url).toLowerCase();

  if (!selectedHost || !eventHost) {
    return false;
  }

  if (eventHost === selectedHost) {
    return true;
  }

  const selectedBase = hostWithoutPort(selectedHost);
  const eventBase = hostWithoutPort(eventHost);

  if (!selectedBase || !eventBase) {
    return false;
  }

  return eventBase === selectedBase || eventBase.endsWith(`.${selectedBase}`);
}

function toPretty(value) {
  try {
    if (typeof value === "string") {
      return JSON.stringify(JSON.parse(value), null, 2);
    }
  } catch {
    // keep raw
  }

  if (typeof value === "string") {
    return value;
  }

  return JSON.stringify(value, null, 2);
}

function normalizeResourceType(input) {
  const value = String(input || "other").toLowerCase();

  if (value === "xmlhttprequest" || value === "xhr") return "xhr";
  if (value === "fetch") return "fetch";
  if (value === "websocket" || value === "ws") return "websocket";
  if (value === "stylesheet" || value === "css") return "stylesheet";
  if (value === "script") return "script";
  if (value === "image" || value === "imageset") return "image";
  if (value === "main_frame" || value === "sub_frame" || value === "document") return "document";

  return "other";
}

function normalizeNetworkEvent(event) {
  const inner = event && (event.event || event.data || event);
  if (!inner) return null;

  if (!inner.url) return null;

  return {
    requestId: inner.requestId || `${inner.method || "GET"}-${inner.url}-${inner.timestamp || event.timestamp}`,
    timestamp: inner.timestamp || event.timestamp,
    method: inner.method || "GET",
    url: inner.url,
    status: inner.status || 0,
    resourceType: normalizeResourceType(inner.resourceType || inner.transport || "other"),
    durationMs: inner.durationMs || 0,
    source: event.source || inner.source || "extension",
    responseHeaders: inner.responseHeaders || {},
    requestHeaders: inner.requestHeaders || {},
    responseBody: inner.responseBody || "",
    requestBody: inner.requestBody || "",
    statusText: inner.statusText || "",
    error: inner.error || "",
    transport: inner.transport || ""
  };
}

function normalizeConsoleEvent(event) {
  const inner = event && (event.entry || event.event || event.data || event);
  if (!inner) return null;

  return {
    timestamp: inner.timestamp || event.timestamp || Date.now(),
    level: String(inner.level || "log").toLowerCase(),
    message: String(inner.message || ""),
    pageUrl: String(inner.pageUrl || event.tabOrigin || ""),
    args: Array.isArray(inner.args) ? inner.args : [],
    source: inner.source || event.source || "console"
  };
}

function parseMaybeJson(value) {
  if (typeof value !== "string") {
    return value;
  }

  const raw = value.trim();
  if (!raw) return "";

  if (!(raw.startsWith("{") || raw.startsWith("["))) {
    return value;
  }

  try {
    return JSON.parse(raw);
  } catch {
    return value;
  }
}

function queryParamsObject(url) {
  try {
    const u = new URL(url);
    const out = {};
    u.searchParams.forEach((value, key) => {
      if (Object.prototype.hasOwnProperty.call(out, key)) {
        const prev = out[key];
        out[key] = Array.isArray(prev) ? [...prev, value] : [prev, value];
      } else {
        out[key] = value;
      }
    });
    return out;
  } catch {
    return {};
  }
}

function refreshData() {
  const networkLikeTypes = new Set(["NETWORK_FINAL", "NETWORK_STAGE", "NETWORK"]);

  networkEvents = allEvents
    .filter((item) => networkLikeTypes.has(item.type))
    .slice(-1800)
    .map(normalizeNetworkEvent)
    .filter((item) => !isCobitInternalUrl(item.url))
    .filter(Boolean)
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  consoleEvents = allEvents
    .filter((item) => item.type === "CONSOLE")
    .map(normalizeConsoleEvent)
    .filter(Boolean)
    .filter((item) => !isCobitInternalUrl(item.pageUrl))
    .slice(-1200)
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  storageByDomain = new Map();
  const storageEvents = allEvents
    .filter((item) => item.type === "STORAGE" || item.type === "SYNC_SNAPSHOT")
    .sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  for (const event of storageEvents) {
    const domain = toHost(event.tabOrigin || "");
    if (!storageByDomain.has(domain)) {
      storageByDomain.set(domain, {
        local: event.local || {},
        session: event.session || {}
      });
    }
  }
}

function refreshDomainFilter() {
  const previous = domainFilterEl.value || "__all__";
  const domains = new Set(["__all__"]);

  for (const req of networkEvents) {
    domains.add(toHost(req.url));
  }

  for (const domain of storageByDomain.keys()) {
    domains.add(domain);
  }

  const sorted = [...domains].filter((d) => d !== "__all__").sort((a, b) => a.localeCompare(b));
  domainFilterEl.innerHTML = "";

  const allOption = document.createElement("option");
  allOption.value = "__all__";
  allOption.textContent = "All domains";
  domainFilterEl.appendChild(allOption);

  for (const domain of sorted) {
    const option = document.createElement("option");
    option.value = domain;
    option.textContent = domain;
    domainFilterEl.appendChild(option);
  }

  const allowed = new Set(["__all__", ...sorted]);
  domainFilterEl.value = allowed.has(previous) ? previous : "__all__";
}

function filteredNetwork() {
  const selectedDomain = domainFilterEl.value || "__all__";
  const selectedType = typeFilterEl.value || "__all__";
  const selectedMethod = methodFilterEl.value || "__all__";
  const query = (searchInputEl.value || "").trim().toLowerCase();

  return networkEvents.filter((entry) => {
    const domainOk = domainMatches(selectedDomain, entry.url);
    const typeOk = selectedType === "__all__" || entry.resourceType === selectedType;
    const methodOk = selectedMethod === "__all__" || String(entry.method || "").toUpperCase() === selectedMethod;
    const base = `${entry.method} ${entry.url} ${entry.status} ${entry.resourceType}`.toLowerCase();
    const queryOk = !query || base.includes(query);
    return domainOk && typeOk && methodOk && queryOk;
  });
}

function renderNetwork() {
  networkRowsEl.innerHTML = "";
  const rows = filteredNetwork();

  if (!rows.length) {
    const tr = document.createElement("tr");
    tr.innerHTML = "<td colspan=\"7\">No network requests for selected filter.</td>";
    networkRowsEl.appendChild(tr);
    return;
  }

  for (const item of rows) {
    const tr = document.createElement("tr");
    tr.style.cursor = "pointer";
    if (item.requestId === selectedRequestId) {
      tr.style.background = "#e4f5ff";
    }
    tr.innerHTML = `
      <td>${new Date(item.timestamp || Date.now()).toLocaleTimeString()}</td>
      <td>${toHost(item.url)}</td>
      <td>${item.method}</td>
      <td>${item.url}</td>
      <td>${item.status || "-"}</td>
      <td>${item.resourceType}</td>
      <td>${item.durationMs || 0} ms</td>
    `;

    tr.addEventListener("click", () => {
      selectedRequestId = item.requestId;
      renderNetwork();
      renderNetworkDetail(item);
    });

    networkRowsEl.appendChild(tr);
  }
}

function renderNetworkDetail(item) {
  const parsedRequestBody = parseMaybeJson(item.requestBody || "");
  const parsedResponseBody = parseMaybeJson(item.responseBody || "");

  const detail = {
    method: item.method,
    url: item.url,
    queryParams: queryParamsObject(item.url),
    status: item.status,
    statusText: item.statusText,
    type: item.resourceType,
    transport: item.transport,
    durationMs: item.durationMs,
    error: item.error || "",
    requestHeaders: item.requestHeaders || {},
    requestPayload: parsedRequestBody,
    responseHeaders: item.responseHeaders || {},
    backendResponse: parsedResponseBody,
    backendResponseRaw: item.responseBody || ""
  };

  networkDetailEl.textContent = JSON.stringify(detail, null, 2);
}

function renderConsole() {
  consoleRowsEl.innerHTML = "";

  const selectedDomain = domainFilterEl.value || "__all__";
  const query = (searchInputEl.value || "").trim().toLowerCase();

  const rows = consoleEvents.filter((entry) => {
    const domainOk = selectedDomain === "__all__" || domainMatches(selectedDomain, entry.pageUrl);
    const queryBase = `${entry.level} ${entry.message} ${entry.pageUrl}`.toLowerCase();
    const queryOk = !query || queryBase.includes(query);
    return domainOk && queryOk;
  });

  if (!rows.length) {
    const tr = document.createElement("tr");
    tr.innerHTML = "<td colspan=\"3\">No console logs for selected filter.</td>";
    consoleRowsEl.appendChild(tr);
    return;
  }

  for (const item of rows.slice(0, 300)) {
    const tr = document.createElement("tr");
    const time = new Date(item.timestamp || Date.now()).toLocaleTimeString();
    const safeMessage = escapeHtml(item.message || "");
    const level = escapeHtml(item.level || "log");

    tr.innerHTML = `
      <td>${time}</td>
      <td><span class="console-level ${level}">${level}</span></td>
      <td title="${escapeHtml(item.pageUrl)}">${safeMessage}</td>
    `;

    consoleRowsEl.appendChild(tr);
  }
}

function renderStorageTable(targetEl, obj) {
  targetEl.innerHTML = "";
  const keys = Object.keys(obj || {}).sort((a, b) => a.localeCompare(b));

  if (!keys.length) {
    const tr = document.createElement("tr");
    tr.innerHTML = "<td>No items</td><td></td>";
    targetEl.appendChild(tr);
    return;
  }

  for (const key of keys) {
    const tr = document.createElement("tr");
    const value = obj[key];
    tr.innerHTML = `<td>${key}</td><td><pre>${escapeHtml(toPretty(value))}</pre></td>`;
    targetEl.appendChild(tr);
  }
}

function escapeHtml(text) {
  return String(text || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function mergedStorageForAllDomains() {
  const merged = { local: {}, session: {} };
  for (const value of storageByDomain.values()) {
    Object.assign(merged.local, value.local || {});
    Object.assign(merged.session, value.session || {});
  }
  return merged;
}

function renderStorage() {
  const selectedDomain = domainFilterEl.value || "__all__";

  if (selectedDomain === "__all__") {
    const merged = mergedStorageForAllDomains();
    renderStorageTable(localRowsEl, merged.local);
    renderStorageTable(sessionRowsEl, merged.session);
    return;
  }

  const data = storageByDomain.get(selectedDomain) || { local: {}, session: {} };
  renderStorageTable(localRowsEl, data.local || {});
  renderStorageTable(sessionRowsEl, data.session || {});
}

function filteredRawEvents() {
  const selectedDomain = domainFilterEl.value || "__all__";
  if (selectedDomain === "__all__") return allEvents;

  return allEvents.filter((event) => {
    const eventDomain = toHost(event.tabOrigin || event.event?.url || "");
    return eventDomain === selectedDomain;
  });
}

function renderRawEvents() {
  const filtered = filteredRawEvents();
  rawEventsEl.textContent = JSON.stringify(filtered.slice(-120), null, 2);
}

function renderSummary() {
  const selectedDomain = domainFilterEl.value || "__all__";
  const filteredRequests = filteredNetwork();
  const domains = new Set(networkEvents.map((item) => toHost(item.url)));

  summaryEl.textContent =
    `Events: ${allEvents.length} | Domains: ${domains.size} | Requests: ${filteredRequests.length} | Selected: ${selectedDomain}`;
}

function renderAll() {
  renderSummary();
  renderNetwork();
  renderStorage();
  renderRawEvents();
  renderConsole();

  if (selectedRequestId) {
    const current = networkEvents.find((item) => item.requestId === selectedRequestId);
    if (current) {
      renderNetworkDetail(current);
    }
  }
}

function setLastUpdated(text) {
  lastUpdatedEl.textContent = `Last update: ${text}`;
}

async function refreshEvents() {
  if (refreshInFlight) {
    return;
  }

  refreshInFlight = true;

  try {
    const res = await fetch("/events");
    const data = await res.json();
    allEvents = Array.isArray(data.events) ? data.events : [];
    refreshData();
    refreshDomainFilter();
    renderAll();
    setLastUpdated(new Date().toLocaleTimeString());
  } catch (error) {
    summaryEl.textContent = `Unable to fetch events: ${String(error.message || error)}`;
    setLastUpdated("failed");
  } finally {
    refreshInFlight = false;
  }
}

async function reloadAllSections() {
  await refreshEvents();
}

async function reloadNetworkSection() {
  await refreshEvents();
  renderSummary();
  renderNetwork();
}

async function reloadLocalStorageSection() {
  await refreshEvents();
  const selectedDomain = domainFilterEl.value || "__all__";
  if (selectedDomain === "__all__") {
    const merged = mergedStorageForAllDomains();
    renderStorageTable(localRowsEl, merged.local);
  } else {
    const data = storageByDomain.get(selectedDomain) || { local: {}, session: {} };
    renderStorageTable(localRowsEl, data.local || {});
  }
  renderSummary();
}

async function reloadSessionStorageSection() {
  await refreshEvents();
  const selectedDomain = domainFilterEl.value || "__all__";
  if (selectedDomain === "__all__") {
    const merged = mergedStorageForAllDomains();
    renderStorageTable(sessionRowsEl, merged.session);
  } else {
    const data = storageByDomain.get(selectedDomain) || { local: {}, session: {} };
    renderStorageTable(sessionRowsEl, data.session || {});
  }
  renderSummary();
}

async function reloadConsoleSection() {
  await refreshEvents();
  renderConsole();
  renderSummary();
}

domainFilterEl.addEventListener("change", renderAll);
typeFilterEl.addEventListener("change", renderAll);
methodFilterEl.addEventListener("change", renderAll);
searchInputEl.addEventListener("input", renderAll);
reloadAllBtn.addEventListener("click", reloadAllSections);
reloadNetworkBtn.addEventListener("click", reloadNetworkSection);
reloadLocalBtn.addEventListener("click", reloadLocalStorageSection);
reloadSessionBtn.addEventListener("click", reloadSessionStorageSection);
reloadConsoleBtn.addEventListener("click", reloadConsoleSection);

clearBtn.addEventListener("click", async () => {
  await fetch("/events", { method: "DELETE" });
  selectedRequestId = "";
  networkDetailEl.textContent = "Click a network row to inspect request and backend response details.";
  await refreshEvents();
});

async function init() {
  await refreshEvents();

  const tick = async () => {
    await refreshEvents();
    refreshTimer = setTimeout(tick, 1200);
  };

  refreshTimer = setTimeout(tick, 1200);
}

init();
