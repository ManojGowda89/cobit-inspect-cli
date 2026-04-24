#!/usr/bin/env node
"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const node_fs_1 = __importDefault(require("node:fs"));
const node_os_1 = __importDefault(require("node:os"));
const node_path_1 = __importDefault(require("node:path"));
const node_child_process_1 = require("node:child_process");
const server_1 = require("./server");
const PID_FILE = node_path_1.default.join(node_os_1.default.tmpdir(), "cobit-server.pid");
const LOG_FILE = node_path_1.default.join(node_os_1.default.tmpdir(), "cobit-server.log");
function parseArgs(argv) {
    const args = [...argv];
    const out = {
        command: args[0] || "start",
        port: 8971,
        foreground: false
    };
    for (let i = 1; i < args.length; i += 1) {
        const arg = args[i];
        if (arg === "--foreground") {
            out.foreground = true;
            continue;
        }
        if (arg === "--port") {
            out.port = Number(args[i + 1] || 8971);
            i += 1;
            continue;
        }
        if (arg.startsWith("--port=")) {
            out.port = Number(arg.split("=")[1] || 8971);
        }
    }
    if (!Number.isFinite(out.port) || out.port <= 0) {
        out.port = 8971;
    }
    return out;
}
function readPid() {
    if (!node_fs_1.default.existsSync(PID_FILE)) {
        return null;
    }
    const raw = node_fs_1.default.readFileSync(PID_FILE, "utf8").trim();
    const pid = Number(raw);
    return Number.isFinite(pid) && pid > 0 ? pid : null;
}
function isAlive(pid) {
    try {
        process.kill(pid, 0);
        return true;
    }
    catch {
        return false;
    }
}
function writePid(pid) {
    node_fs_1.default.writeFileSync(PID_FILE, String(pid), "utf8");
}
function cleanupPidIfDead() {
    const pid = readPid();
    if (pid && !isAlive(pid)) {
        node_fs_1.default.unlinkSync(PID_FILE);
    }
}
async function startForeground(port) {
    const { host } = await (0, server_1.startServer)({ port });
    writePid(process.pid);
    const shutdown = () => {
        if (node_fs_1.default.existsSync(PID_FILE)) {
            try {
                node_fs_1.default.unlinkSync(PID_FILE);
            }
            catch {
                // ignore
            }
        }
        process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
    console.log(`COBIT started in foreground on http://${host}:${port}`);
}
function startBackground(port) {
    cleanupPidIfDead();
    const existingPid = readPid();
    if (existingPid && isAlive(existingPid)) {
        console.log(`COBIT already running (pid ${existingPid})`);
        return;
    }
    const outFd = node_fs_1.default.openSync(LOG_FILE, "a");
    const errFd = node_fs_1.default.openSync(LOG_FILE, "a");
    const child = (0, node_child_process_1.spawn)(process.execPath, [__filename, "_serve", "--port", String(port)], {
        detached: true,
        stdio: ["ignore", outFd, errFd]
    });
    child.unref();
    console.log(`COBIT started in background (pid ${child.pid}) on http://127.0.0.1:${port}`);
    console.log(`Log file: ${LOG_FILE}`);
}
async function serveForBackground(port) {
    await (0, server_1.startServer)({ port });
    writePid(process.pid);
    const shutdown = () => {
        if (node_fs_1.default.existsSync(PID_FILE)) {
            try {
                node_fs_1.default.unlinkSync(PID_FILE);
            }
            catch {
                // ignore
            }
        }
        process.exit(0);
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
}
function stopServer() {
    const pid = readPid();
    if (!pid) {
        console.log("COBIT is not running");
        return;
    }
    if (!isAlive(pid)) {
        try {
            node_fs_1.default.unlinkSync(PID_FILE);
        }
        catch {
            // ignore
        }
        console.log("COBIT was not running (stale pid file removed)");
        return;
    }
    process.kill(pid, "SIGTERM");
    try {
        node_fs_1.default.unlinkSync(PID_FILE);
    }
    catch {
        // ignore
    }
    console.log(`COBIT stopped (pid ${pid})`);
}
function statusServer() {
    cleanupPidIfDead();
    const pid = readPid();
    if (!pid) {
        console.log("COBIT status: stopped");
        return;
    }
    if (isAlive(pid)) {
        console.log(`COBIT status: running (pid ${pid})`);
        return;
    }
    console.log("COBIT status: stopped");
}
function showHelp() {
    console.log("COBIT CLI");
    console.log("Usage:");
    console.log("  cobit start [--port 8971] [--foreground]");
    console.log("  cobit stop");
    console.log("  cobit status");
}
async function main() {
    const args = parseArgs(process.argv.slice(2));
    if (args.command === "_serve") {
        await serveForBackground(args.port);
        return;
    }
    if (args.command === "start") {
        if (args.foreground) {
            await startForeground(args.port);
        }
        else {
            startBackground(args.port);
        }
        return;
    }
    if (args.command === "stop") {
        stopServer();
        return;
    }
    if (args.command === "status") {
        statusServer();
        return;
    }
    showHelp();
}
main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error("COBIT failed:", message);
    process.exit(1);
});
//# sourceMappingURL=cli.js.map