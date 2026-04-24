// @ts-nocheck
const localEl = document.getElementById("local");
const sessionEl = document.getElementById("session");
const networkEl = document.getElementById("network");
const clearLogsBtn = document.getElementById("clearLogs");
const reloadSyncBtn = document.getElementById("reloadSync");
const statusEl = document.getElementById("status");
const currentDomainEl = document.getElementById("currentDomain");
const tabButtons = Array.from(document.querySelectorAll(".tab-btn"));
const panels = Array.from(document.querySelectorAll(".panel"));
const API_STORAGE_KEY = "apiClientStateV1";
const apiMethodEl = document.getElementById("apiMethod");
const apiUrlEl = document.getElementById("apiUrl");
const apiSendBtn = document.getElementById("apiSendBtn");
const apiSubtabButtons = Array.from(document.querySelectorAll(".api-subtab-btn"));
const apiSubpanels = Array.from(document.querySelectorAll(".api-subpanel"));
const apiParamsTbody = document.getElementById("apiParamsTbody");
const apiHeadersTbody = document.getElementById("apiHeadersTbody");
const apiAddParamBtn = document.getElementById("apiAddParamBtn");
const apiAddHeaderBtn = document.getElementById("apiAddHeaderBtn");
const apiAuthTypeEl = document.getElementById("apiAuthType");
const apiAuthBearerWrap = document.getElementById("apiAuthBearerWrap");
const apiAuthBasicWrap = document.getElementById("apiAuthBasicWrap");
const apiBearerTokenEl = document.getElementById("apiBearerToken");
const apiBasicUserEl = document.getElementById("apiBasicUser");
const apiBasicPassEl = document.getElementById("apiBasicPass");
const apiBodyModeEl = document.getElementById("apiBodyMode");
const apiBodyRawWrap = document.getElementById("apiBodyRawWrap");
const apiBodyFormWrap = document.getElementById("apiBodyFormWrap");
const apiBodyRawEl = document.getElementById("apiBodyRaw");
const apiBodyFormTbody = document.getElementById("apiBodyFormTbody");
const apiAddBodyFieldBtn = document.getElementById("apiAddBodyFieldBtn");
const apiSavePresetBtn = document.getElementById("apiSavePresetBtn");
const apiLoadPresetBtn = document.getElementById("apiLoadPresetBtn");
const apiClearHistoryBtn = document.getElementById("apiClearHistoryBtn");
const apiCurlInputEl = document.getElementById("apiCurlInput");
const apiImportCurlBtn = document.getElementById("apiImportCurlBtn");
const apiResStatusEl = document.getElementById("apiResStatus");
const apiResTimeEl = document.getElementById("apiResTime");
const apiResSizeEl = document.getElementById("apiResSize");
const apiResponseBodyEl = document.getElementById("apiResponseBody");
const apiResponseHeadersEl = document.getElementById("apiResponseHeaders");
const apiResponseRawEl = document.getElementById("apiResponseRaw");
const apiCopyResponseBtn = document.getElementById("apiCopyResponseBtn");
const apiHistoryListEl = document.getElementById("apiHistoryList");
const apiResponseTabButtons = Array.from(document.querySelectorAll(".api-response-tab-btn"));
const apiResponsePanels = Array.from(document.querySelectorAll(".api-response-panel"));
let activeTabId = null;
let activeOrigin = "";
let activeHostname = "";
let refreshTimer = null;
let latestNetwork = [];
let apiPersistTimer = null;
let apiState = {
    method: "GET",
    url: "",
    params: [createKvRow()],
    headers: [createKvRow()],
    auth: {
        type: "none",
        bearerToken: "",
        basicUser: "",
        basicPass: ""
    },
    body: {
        mode: "none",
        raw: "",
        form: [createKvRow()]
    },
    presets: {},
    history: []
};
function createKvRow() {
    return {
        key: "",
        value: "",
        enabled: true
    };
}
function setStatus(message) {
    const time = new Date().toLocaleTimeString();
    statusEl.textContent = `${message} ${time}`;
}
function setPanel(panelId) {
    panels.forEach((panel) => {
        panel.classList.toggle("active", panel.id === panelId);
    });
    tabButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.panel === panelId);
    });
}
for (const btn of tabButtons) {
    btn.addEventListener("click", () => setPanel(btn.dataset.panel));
}
function toOrigin(url) {
    try {
        return new URL(url).origin;
    }
    catch {
        return "invalid-origin";
    }
}
function toHostname(url) {
    try {
        return new URL(url).hostname;
    }
    catch {
        return "";
    }
}
function hostMatchesActive(entryUrl) {
    const entryHost = toHostname(entryUrl || "");
    if (!entryHost || !activeHostname)
        return false;
    if (activeHostname === "localhost" || activeHostname === "127.0.0.1") {
        return entryHost === "localhost" || entryHost === "127.0.0.1";
    }
    return entryHost === activeHostname;
}
function createCell(text, className) {
    const cell = document.createElement("td");
    if (className) {
        cell.className = className;
    }
    cell.textContent = text;
    return cell;
}
function renderNetwork() {
    networkEl.innerHTML = "";
    const filtered = latestNetwork.filter((item) => {
        if (!activeOrigin)
            return false;
        return hostMatchesActive(item.url || "");
    });
    if (!filtered.length) {
        const row = document.createElement("tr");
        row.appendChild(createCell("No logs for this domain", "key-cell"));
        row.appendChild(createCell("", "value-cell"));
        row.appendChild(createCell("", "value-cell"));
        row.appendChild(createCell("", "value-cell"));
        networkEl.appendChild(row);
        return;
    }
    filtered.forEach((entry) => {
        const row = document.createElement("tr");
        const ts = entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString() : "-";
        row.appendChild(createCell(ts));
        row.appendChild(createCell(entry.method || "GET"));
        row.appendChild(createCell(entry.url || ""));
        row.appendChild(createCell(String(entry.status || "-")));
        networkEl.appendChild(row);
    });
}
function tryParseJsonString(value) {
    if (typeof value !== "string")
        return { parsed: false, value };
    const trimmed = value.trim();
    if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) {
        return { parsed: false, value };
    }
    try {
        return { parsed: true, value: JSON.parse(trimmed) };
    }
    catch {
        return { parsed: false, value };
    }
}
function valueText(rawValue, parsedValue, parsed) {
    if (parsed) {
        return JSON.stringify(parsedValue, null, 2);
    }
    if (typeof rawValue === "string") {
        return rawValue;
    }
    return JSON.stringify(rawValue, null, 2);
}
function renderStorageList(containerEl, storageObj) {
    containerEl.innerHTML = "";
    const keys = Object.keys(storageObj || {}).sort((a, b) => a.localeCompare(b));
    if (!keys.length) {
        const row = document.createElement("tr");
        row.appendChild(createCell("No items", "key-cell"));
        row.appendChild(createCell("", "value-cell"));
        containerEl.appendChild(row);
        return;
    }
    keys.forEach((key) => {
        const rawValue = storageObj[key];
        const parsedAttempt = tryParseJsonString(rawValue);
        const row = document.createElement("tr");
        row.appendChild(createCell(key, "key-cell"));
        const pre = document.createElement("pre");
        pre.className = "value-pre";
        pre.textContent = valueText(rawValue, parsedAttempt.value, parsedAttempt.parsed);
        const valueCell = document.createElement("td");
        valueCell.className = "value-cell";
        valueCell.appendChild(pre);
        row.appendChild(valueCell);
        containerEl.appendChild(row);
    });
}
function setDomainChip(origin) {
    const localhostMode = activeHostname === "localhost" || activeHostname === "127.0.0.1";
    currentDomainEl.textContent = localhostMode
        ? "Domain: localhost (all ports)"
        : `Domain: ${origin || "unknown"}`;
}
function renderData(data) {
    renderStorageList(localEl, data.local || {});
    renderStorageList(sessionEl, data.session || {});
    latestNetwork = data.network || [];
    renderNetwork();
}
function fetchBackgroundData() {
    if (typeof activeTabId !== "number") {
        return;
    }
    chrome.runtime.sendMessage({ type: "GET_DATA", tabId: activeTabId }, (data) => {
        if (!data)
            return;
        renderData(data);
    });
}
function readActiveTabData(syncReason) {
    if (typeof activeTabId !== "number") {
        return;
    }
    chrome.tabs.sendMessage(activeTabId, { type: "REFRESH_STORAGE" }, (snapshot) => {
        const sendMessageError = chrome.runtime.lastError;
        if (sendMessageError) {
            renderStorageList(localEl, {});
            renderStorageList(sessionEl, {});
            setStatus("Storage blocked on this tab | synced");
            fetchBackgroundData();
            return;
        }
        if (snapshot?.ok) {
            renderData({
                local: snapshot.local,
                session: snapshot.session,
                network: latestNetwork
            });
        }
        fetchBackgroundData();
        setStatus(`${syncReason || "Synced"} |`);
    });
}
function updateActiveTabContext(syncReason) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        const activeTab = tabs?.[0];
        const nextTabId = activeTab?.id;
        if (typeof nextTabId !== "number") {
            activeTabId = null;
            activeOrigin = "";
            activeHostname = "";
            renderStorageList(localEl, {});
            renderStorageList(sessionEl, {});
            latestNetwork = [];
            renderNetwork();
            setDomainChip("none");
            setStatus("No active tab |");
            return;
        }
        activeTabId = nextTabId;
        if (activeTab?.url) {
            activeOrigin = toOrigin(activeTab.url);
            activeHostname = toHostname(activeTab.url);
            setDomainChip(activeOrigin);
        }
        readActiveTabData(syncReason);
    });
}
function startRealtimeRefresh() {
    if (refreshTimer) {
        clearInterval(refreshTimer);
    }
    updateActiveTabContext("Initial sync");
    refreshTimer = setInterval(() => readActiveTabData("Realtime sync"), 1000);
    setStatus("Live updates On |");
}
function apiSetSubpanel(panelId) {
    apiSubpanels.forEach((panel) => {
        panel.classList.toggle("active", panel.id === panelId);
    });
    apiSubtabButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.apiSubpanel === panelId);
    });
}
function apiSetResponsePanel(panelId) {
    apiResponsePanels.forEach((panel) => {
        panel.classList.toggle("active", panel.id === panelId);
    });
    apiResponseTabButtons.forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.apiResponsePanel === panelId);
    });
}
function apiEnsureAtLeastOne(rows) {
    if (!Array.isArray(rows) || !rows.length) {
        return [createKvRow()];
    }
    return rows;
}
function apiQueuePersist() {
    if (apiPersistTimer) {
        clearTimeout(apiPersistTimer);
    }
    apiPersistTimer = setTimeout(() => {
        chrome.storage.local.set({ [API_STORAGE_KEY]: apiState });
    }, 180);
}
function renderKvRows(tbody, rows, onUpdate) {
    tbody.innerHTML = "";
    rows.forEach((row, index) => {
        const tr = document.createElement("tr");
        const keyTd = document.createElement("td");
        const keyInput = document.createElement("input");
        keyInput.value = row.key || "";
        keyInput.placeholder = "key";
        keyInput.addEventListener("input", () => {
            onUpdate(index, { ...row, key: keyInput.value });
        });
        keyTd.appendChild(keyInput);
        const valueTd = document.createElement("td");
        const valueInput = document.createElement("input");
        valueInput.value = row.value || "";
        valueInput.placeholder = "value";
        valueInput.addEventListener("input", () => {
            onUpdate(index, { ...row, value: valueInput.value });
        });
        valueTd.appendChild(valueInput);
        const enabledTd = document.createElement("td");
        enabledTd.style.textAlign = "center";
        const enabledInput = document.createElement("input");
        enabledInput.type = "checkbox";
        enabledInput.checked = row.enabled !== false;
        enabledInput.style.width = "16px";
        enabledInput.style.height = "16px";
        enabledInput.addEventListener("change", () => {
            onUpdate(index, { ...row, enabled: enabledInput.checked });
        });
        enabledTd.appendChild(enabledInput);
        tr.appendChild(keyTd);
        tr.appendChild(valueTd);
        tr.appendChild(enabledTd);
        tbody.appendChild(tr);
    });
}
function renderApiEditor() {
    apiMethodEl.value = apiState.method || "GET";
    apiUrlEl.value = apiState.url || "";
    renderKvRows(apiParamsTbody, apiEnsureAtLeastOne(apiState.params), (index, nextRow) => {
        apiState.params[index] = nextRow;
        apiQueuePersist();
    });
    renderKvRows(apiHeadersTbody, apiEnsureAtLeastOne(apiState.headers), (index, nextRow) => {
        apiState.headers[index] = nextRow;
        apiQueuePersist();
    });
    apiAuthTypeEl.value = apiState.auth.type || "none";
    apiBearerTokenEl.value = apiState.auth.bearerToken || "";
    apiBasicUserEl.value = apiState.auth.basicUser || "";
    apiBasicPassEl.value = apiState.auth.basicPass || "";
    apiAuthBearerWrap.style.display = apiAuthTypeEl.value === "bearer" ? "grid" : "none";
    apiAuthBasicWrap.style.display = apiAuthTypeEl.value === "basic" ? "grid" : "none";
    apiBodyModeEl.value = apiState.body.mode || "none";
    apiBodyRawEl.value = apiState.body.raw || "";
    apiBodyRawWrap.style.display = apiBodyModeEl.value === "form" ? "none" : "block";
    apiBodyFormWrap.style.display = apiBodyModeEl.value === "form" ? "block" : "none";
    renderKvRows(apiBodyFormTbody, apiEnsureAtLeastOne(apiState.body.form), (index, nextRow) => {
        apiState.body.form[index] = nextRow;
        apiQueuePersist();
    });
    renderApiHistory();
}
function normalizeEnabledRows(rows) {
    return (rows || []).filter((item) => item && item.enabled !== false && String(item.key || "").trim());
}
function buildUrlWithParams(baseUrl, paramsRows) {
    const builtUrl = new URL(baseUrl);
    const activeRows = normalizeEnabledRows(paramsRows);
    for (const row of activeRows) {
        builtUrl.searchParams.set(String(row.key).trim(), String(row.value || ""));
    }
    return builtUrl.toString();
}
function tryPrettyJson(text) {
    try {
        return JSON.stringify(JSON.parse(text), null, 2);
    }
    catch {
        return text;
    }
}
function toBase64(value) {
    return btoa(unescape(encodeURIComponent(value)));
}
function updateResponseMeta(statusText, timeMs, sizeBytes) {
    apiResStatusEl.textContent = `Status: ${statusText}`;
    apiResTimeEl.textContent = `Time: ${timeMs}`;
    apiResSizeEl.textContent = `Size: ${sizeBytes}`;
}
function headersToPlainObject(headers) {
    const out = {};
    headers.forEach((value, key) => {
        out[key] = value;
    });
    return out;
}
function renderApiHistory() {
    apiHistoryListEl.innerHTML = "";
    if (!apiState.history.length) {
        const empty = document.createElement("div");
        empty.className = "api-history-item";
        empty.textContent = "No history yet";
        apiHistoryListEl.appendChild(empty);
        return;
    }
    apiState.history.forEach((entry, index) => {
        const row = document.createElement("div");
        row.className = "api-history-item";
        const title = document.createElement("div");
        title.textContent = `${entry.method || "GET"} ${entry.url || ""}`;
        const meta = document.createElement("div");
        meta.className = "api-history-meta";
        meta.textContent = `${entry.status || "-"} | ${entry.timeMs || "-"} | ${new Date(entry.when).toLocaleTimeString()}`;
        row.appendChild(title);
        row.appendChild(meta);
        row.title = "Click to load this request";
        row.addEventListener("click", () => {
            apiState.method = entry.request.method;
            apiState.url = entry.request.url;
            apiState.params = entry.request.params;
            apiState.headers = entry.request.headers;
            apiState.auth = entry.request.auth;
            apiState.body = entry.request.body;
            renderApiEditor();
            apiQueuePersist();
            setStatus(`Loaded history item #${index + 1} |`);
        });
        apiHistoryListEl.appendChild(row);
    });
}
function appendApiHistory(item) {
    apiState.history.unshift(item);
    if (apiState.history.length > 30) {
        apiState.history = apiState.history.slice(0, 30);
    }
    renderApiHistory();
    apiQueuePersist();
}
function tokeniseCurl(input) {
    const tokens = [];
    let current = "";
    let quote = "";
    for (let i = 0; i < input.length; i += 1) {
        const ch = input[i];
        if (quote) {
            if (ch === quote) {
                quote = "";
            }
            else if (ch === "\\" && i + 1 < input.length) {
                i += 1;
                current += input[i];
            }
            else {
                current += ch;
            }
            continue;
        }
        if (ch === '"' || ch === "'") {
            quote = ch;
            continue;
        }
        if (/\s/.test(ch)) {
            if (current) {
                tokens.push(current);
                current = "";
            }
            continue;
        }
        if (ch === "\\" && i + 1 < input.length) {
            i += 1;
            current += input[i];
            continue;
        }
        current += ch;
    }
    if (current) {
        tokens.push(current);
    }
    return tokens;
}
function parseCurl(curlInput) {
    const tokens = tokeniseCurl(curlInput.trim());
    if (!tokens.length || tokens[0].toLowerCase() !== "curl") {
        return null;
    }
    const parsed = {
        method: "GET",
        url: "",
        headers: [],
        bodyMode: "none",
        bodyRaw: "",
        authType: "none",
        bearer: "",
        basicUser: "",
        basicPass: ""
    };
    for (let i = 1; i < tokens.length; i += 1) {
        const token = tokens[i];
        if (token === "-X" || token === "--request") {
            parsed.method = String(tokens[i + 1] || "GET").toUpperCase();
            i += 1;
            continue;
        }
        if (token === "-H" || token === "--header") {
            const headerValue = String(tokens[i + 1] || "");
            const sep = headerValue.indexOf(":");
            if (sep > 0) {
                const key = headerValue.slice(0, sep).trim();
                const value = headerValue.slice(sep + 1).trim();
                parsed.headers.push({ key, value, enabled: true });
                if (key.toLowerCase() === "authorization" && value.toLowerCase().startsWith("bearer ")) {
                    parsed.authType = "bearer";
                    parsed.bearer = value.slice(7);
                }
            }
            i += 1;
            continue;
        }
        if (token === "-u" || token === "--user") {
            const credentials = String(tokens[i + 1] || "");
            const parts = credentials.split(":");
            parsed.authType = "basic";
            parsed.basicUser = parts[0] || "";
            parsed.basicPass = parts.slice(1).join(":");
            i += 1;
            continue;
        }
        if (token === "-d" ||
            token === "--data" ||
            token === "--data-raw" ||
            token === "--data-binary") {
            parsed.bodyRaw = String(tokens[i + 1] || "");
            parsed.bodyMode = parsed.bodyRaw.trim().startsWith("{") || parsed.bodyRaw.trim().startsWith("[")
                ? "json"
                : "text";
            if (parsed.method === "GET") {
                parsed.method = "POST";
            }
            i += 1;
            continue;
        }
        if (token === "-G" || token === "--get") {
            parsed.method = "GET";
            continue;
        }
        if (token === "--url") {
            parsed.url = String(tokens[i + 1] || "");
            i += 1;
            continue;
        }
        if (/^https?:\/\//i.test(token)) {
            parsed.url = token;
        }
    }
    return parsed;
}
async function apiSendRequest() {
    const method = (apiMethodEl.value || "GET").toUpperCase();
    const rawUrl = String(apiUrlEl.value || "").trim();
    if (!rawUrl) {
        updateResponseMeta("Error", "-", "-");
        apiResponseBodyEl.textContent = "URL is required.";
        setStatus("API request failed: URL missing |");
        return;
    }
    let url;
    try {
        url = buildUrlWithParams(rawUrl, apiState.params);
    }
    catch {
        updateResponseMeta("Error", "-", "-");
        apiResponseBodyEl.textContent = "Invalid URL.";
        setStatus("API request failed: invalid URL |");
        return;
    }
    const headers = {};
    normalizeEnabledRows(apiState.headers).forEach((item) => {
        headers[String(item.key).trim()] = String(item.value || "");
    });
    if (apiState.auth.type === "bearer" && apiState.auth.bearerToken) {
        headers.Authorization = `Bearer ${apiState.auth.bearerToken}`;
    }
    if (apiState.auth.type === "basic") {
        const credentials = `${apiState.auth.basicUser || ""}:${apiState.auth.basicPass || ""}`;
        headers.Authorization = `Basic ${toBase64(credentials)}`;
    }
    let body;
    if (apiState.body.mode === "json") {
        if (apiState.body.raw.trim()) {
            try {
                const parsed = JSON.parse(apiState.body.raw);
                body = JSON.stringify(parsed);
            }
            catch {
                updateResponseMeta("Error", "-", "-");
                apiResponseBodyEl.textContent = "JSON body is invalid.";
                setStatus("API request failed: invalid JSON body |");
                return;
            }
        }
        else {
            body = "";
        }
        if (!headers["Content-Type"] && !headers["content-type"]) {
            headers["Content-Type"] = "application/json";
        }
    }
    if (apiState.body.mode === "text") {
        body = apiState.body.raw || "";
    }
    if (apiState.body.mode === "form") {
        const formParams = new URLSearchParams();
        normalizeEnabledRows(apiState.body.form).forEach((item) => {
            formParams.append(String(item.key).trim(), String(item.value || ""));
        });
        body = formParams.toString();
        if (!headers["Content-Type"] && !headers["content-type"]) {
            headers["Content-Type"] = "application/x-www-form-urlencoded";
        }
    }
    const requestInit = {
        method,
        headers
    };
    if (!["GET", "HEAD"].includes(method) && apiState.body.mode !== "none") {
        requestInit.body = body;
    }
    apiSendBtn.disabled = true;
    apiSendBtn.textContent = "Sending...";
    const start = performance.now();
    try {
        const response = await fetch(url, requestInit);
        const responseHeaders = headersToPlainObject(response.headers);
        const responseText = await response.text();
        const timeMs = `${Math.round(performance.now() - start)} ms`;
        const sizeBytes = `${new Blob([responseText]).size} B`;
        const statusText = `${response.status} ${response.statusText || ""}`.trim();
        const prettyBody = tryPrettyJson(responseText);
        const prettyHeaders = JSON.stringify(responseHeaders, null, 2);
        const rawResponse = [
            `${method} ${url}`,
            "",
            `${response.status} ${response.statusText || ""}`.trim(),
            prettyHeaders,
            "",
            responseText
        ].join("\n");
        updateResponseMeta(statusText, timeMs, sizeBytes);
        apiResponseBodyEl.textContent = prettyBody || "";
        apiResponseHeadersEl.textContent = prettyHeaders || "{}";
        apiResponseRawEl.textContent = rawResponse;
        apiSetResponsePanel("apiResponseBodyPanel");
        appendApiHistory({
            when: Date.now(),
            method,
            url,
            status: statusText,
            timeMs,
            request: {
                method: apiState.method,
                url: apiState.url,
                params: structuredClone(apiState.params),
                headers: structuredClone(apiState.headers),
                auth: structuredClone(apiState.auth),
                body: structuredClone(apiState.body)
            }
        });
        setStatus("API request completed |");
    }
    catch (error) {
        updateResponseMeta("Network Error", "-", "-");
        apiResponseBodyEl.textContent = String(error && error.message ? error.message : error || "Request failed");
        apiResponseHeadersEl.textContent = "{}";
        apiResponseRawEl.textContent = "Request failed before receiving a response.";
        apiSetResponsePanel("apiResponseBodyPanel");
        setStatus("API request failed |");
    }
    finally {
        apiSendBtn.disabled = false;
        apiSendBtn.textContent = "Send";
    }
}
function applyApiStateFromEditor() {
    apiState.method = apiMethodEl.value;
    apiState.url = apiUrlEl.value;
    apiState.auth.type = apiAuthTypeEl.value;
    apiState.auth.bearerToken = apiBearerTokenEl.value;
    apiState.auth.basicUser = apiBasicUserEl.value;
    apiState.auth.basicPass = apiBasicPassEl.value;
    apiState.body.mode = apiBodyModeEl.value;
    apiState.body.raw = apiBodyRawEl.value;
    apiQueuePersist();
}
function initApiClient() {
    chrome.storage.local.get([API_STORAGE_KEY], (res) => {
        const saved = res[API_STORAGE_KEY];
        if (saved && typeof saved === "object") {
            apiState = {
                ...apiState,
                ...saved,
                params: apiEnsureAtLeastOne(saved.params || apiState.params),
                headers: apiEnsureAtLeastOne(saved.headers || apiState.headers),
                body: {
                    ...apiState.body,
                    ...(saved.body || {}),
                    form: apiEnsureAtLeastOne((saved.body && saved.body.form) || apiState.body.form)
                },
                auth: {
                    ...apiState.auth,
                    ...(saved.auth || {})
                },
                presets: saved.presets || {},
                history: Array.isArray(saved.history) ? saved.history : []
            };
        }
        renderApiEditor();
    });
    apiSubtabButtons.forEach((btn) => {
        btn.addEventListener("click", () => apiSetSubpanel(btn.dataset.apiSubpanel));
    });
    apiResponseTabButtons.forEach((btn) => {
        btn.addEventListener("click", () => apiSetResponsePanel(btn.dataset.apiResponsePanel));
    });
    apiMethodEl.addEventListener("change", applyApiStateFromEditor);
    apiUrlEl.addEventListener("input", applyApiStateFromEditor);
    apiAuthTypeEl.addEventListener("change", () => {
        applyApiStateFromEditor();
        renderApiEditor();
    });
    apiBearerTokenEl.addEventListener("input", applyApiStateFromEditor);
    apiBasicUserEl.addEventListener("input", applyApiStateFromEditor);
    apiBasicPassEl.addEventListener("input", applyApiStateFromEditor);
    apiBodyModeEl.addEventListener("change", () => {
        applyApiStateFromEditor();
        renderApiEditor();
    });
    apiBodyRawEl.addEventListener("input", applyApiStateFromEditor);
    apiAddParamBtn.addEventListener("click", () => {
        apiState.params.push(createKvRow());
        renderApiEditor();
        apiQueuePersist();
    });
    apiAddHeaderBtn.addEventListener("click", () => {
        apiState.headers.push(createKvRow());
        renderApiEditor();
        apiQueuePersist();
    });
    apiAddBodyFieldBtn.addEventListener("click", () => {
        apiState.body.form.push(createKvRow());
        renderApiEditor();
        apiQueuePersist();
    });
    apiSavePresetBtn.addEventListener("click", () => {
        const name = prompt("Preset name");
        if (!name)
            return;
        applyApiStateFromEditor();
        apiState.presets[name] = {
            method: apiState.method,
            url: apiState.url,
            params: structuredClone(apiState.params),
            headers: structuredClone(apiState.headers),
            auth: structuredClone(apiState.auth),
            body: structuredClone(apiState.body)
        };
        apiQueuePersist();
        setStatus(`Preset saved: ${name} |`);
    });
    apiLoadPresetBtn.addEventListener("click", () => {
        const presetNames = Object.keys(apiState.presets || {});
        if (!presetNames.length) {
            setStatus("No presets found |");
            return;
        }
        const name = prompt(`Preset name to load\n${presetNames.join("\n")}`);
        if (!name || !apiState.presets[name]) {
            setStatus("Preset not found |");
            return;
        }
        const preset = apiState.presets[name];
        apiState.method = preset.method || "GET";
        apiState.url = preset.url || "";
        apiState.params = apiEnsureAtLeastOne(preset.params || []);
        apiState.headers = apiEnsureAtLeastOne(preset.headers || []);
        apiState.auth = { ...apiState.auth, ...(preset.auth || {}) };
        apiState.body = {
            ...apiState.body,
            ...(preset.body || {}),
            form: apiEnsureAtLeastOne((preset.body && preset.body.form) || [])
        };
        renderApiEditor();
        apiQueuePersist();
        setStatus(`Preset loaded: ${name} |`);
    });
    apiClearHistoryBtn.addEventListener("click", () => {
        apiState.history = [];
        renderApiHistory();
        apiQueuePersist();
        setStatus("API history cleared |");
    });
    apiImportCurlBtn.addEventListener("click", () => {
        const curlText = String(apiCurlInputEl.value || "").trim();
        if (!curlText) {
            setStatus("Paste cURL first |");
            return;
        }
        const parsed = parseCurl(curlText);
        if (!parsed) {
            setStatus("Invalid cURL command |");
            return;
        }
        apiState.method = parsed.method || "GET";
        apiState.url = parsed.url || "";
        apiState.headers = apiEnsureAtLeastOne(parsed.headers || [createKvRow()]);
        apiState.auth.type = parsed.authType || "none";
        apiState.auth.bearerToken = parsed.bearer || "";
        apiState.auth.basicUser = parsed.basicUser || "";
        apiState.auth.basicPass = parsed.basicPass || "";
        apiState.body.mode = parsed.bodyMode || "none";
        apiState.body.raw = parsed.bodyRaw || "";
        renderApiEditor();
        apiQueuePersist();
        setStatus("cURL imported |");
    });
    apiSendBtn.addEventListener("click", apiSendRequest);
    apiCopyResponseBtn.addEventListener("click", async () => {
        const activePanel = apiResponsePanels.find((panel) => panel.classList.contains("active"));
        const text = activePanel ? activePanel.textContent || "" : "";
        try {
            await navigator.clipboard.writeText(text);
            setStatus("Response copied |");
        }
        catch {
            setStatus("Clipboard permission denied |");
        }
    });
}
clearLogsBtn.addEventListener("click", () => {
    if (typeof activeTabId !== "number")
        return;
    chrome.runtime.sendMessage({ type: "CLEAR_NETWORK", tabId: activeTabId }, (res) => {
        if (!res?.ok)
            return;
        latestNetwork = [];
        renderNetwork();
        setStatus("Logs cleared |");
    });
});
reloadSyncBtn.addEventListener("click", () => {
    updateActiveTabContext("Manual reload");
});
const onTabActivated = () => {
    updateActiveTabContext("Tab changed");
};
const onTabUpdated = (tabId, changeInfo, tab) => {
    if (typeof activeTabId !== "number")
        return;
    const isActiveTab = tabId === activeTabId;
    const activeTabChanged = Boolean(tab?.active && (changeInfo.url || changeInfo.status));
    if (!isActiveTab && !activeTabChanged)
        return;
    if (changeInfo.url || changeInfo.status === "complete") {
        updateActiveTabContext("Domain changed");
    }
};
chrome.tabs.onActivated.addListener(onTabActivated);
chrome.tabs.onUpdated.addListener(onTabUpdated);
window.addEventListener("unload", () => {
    if (refreshTimer) {
        clearInterval(refreshTimer);
    }
    if (apiPersistTimer) {
        clearTimeout(apiPersistTimer);
    }
    chrome.tabs.onActivated.removeListener(onTabActivated);
    chrome.tabs.onUpdated.removeListener(onTabUpdated);
});
initApiClient();
startRealtimeRefresh();
//# sourceMappingURL=popup.js.map