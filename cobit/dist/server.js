"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createServer = createServer;
exports.startServer = startServer;
const node_path_1 = __importDefault(require("node:path"));
const express_1 = __importDefault(require("express"));
const store_1 = require("./store");
const zip_1 = require("./zip");
function createServer(options = {}) {
    const app = (0, express_1.default)();
    const host = options.host || "127.0.0.1";
    const port = Number(options.port || process.env.COBIT_PORT || 8971);
    app.use(express_1.default.json({ limit: "8mb" }));
    app.use((req, res, next) => {
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type");
        if (req.method === "OPTIONS") {
            res.status(200).json({ ok: true });
            return;
        }
        next();
    });
    app.get("/health", (_req, res) => {
        res.json({ ok: true, total: (0, store_1.allEvents)().length, port });
    });
    app.get("/events", (_req, res) => {
        res.json({ ok: true, events: (0, store_1.allEvents)() });
    });
    app.delete("/events", (_req, res) => {
        (0, store_1.clearEvents)();
        res.json({ ok: true });
    });
    app.post("/ingest", (req, res) => {
        const payload = req.body && typeof req.body === "object" ? req.body : {};
        (0, store_1.pushEvent)(payload);
        res.json({ ok: true });
    });
    app.get("/download/extension.zip", (_req, res) => {
        (0, zip_1.streamExtensionZip)(res);
    });
    app.use(express_1.default.static(node_path_1.default.resolve(__dirname, "public")));
    app.get("*", (_req, res) => {
        res.sendFile(node_path_1.default.resolve(__dirname, "public", "index.html"));
    });
    return {
        app,
        host,
        port,
        start() {
            return new Promise((resolve) => {
                const server = app.listen(port, host, () => {
                    (0, store_1.pushEvent)({
                        type: "SYSTEM",
                        source: "cobit",
                        message: `COBIT server listening at http://${host}:${port}`
                    });
                    resolve(server);
                });
            });
        }
    };
}
async function startServer(options = {}) {
    const runtime = createServer(options);
    const server = await runtime.start();
    return { server, host: runtime.host, port: runtime.port };
}
//# sourceMappingURL=server.js.map