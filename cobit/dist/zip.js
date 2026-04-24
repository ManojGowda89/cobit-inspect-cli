"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.streamExtensionZip = streamExtensionZip;
const node_fs_1 = __importDefault(require("node:fs"));
const node_path_1 = __importDefault(require("node:path"));
const archiver_1 = __importDefault(require("archiver"));
function streamExtensionZip(res) {
    const extensionRoot = node_path_1.default.resolve(__dirname, "..", "..", "extension");
    const extensionDist = node_path_1.default.resolve(extensionRoot, "dist");
    const extensionDir = node_fs_1.default.existsSync(extensionDist) ? extensionDist : extensionRoot;
    if (!node_fs_1.default.existsSync(extensionDir)) {
        res.status(404).json({ ok: false, error: "Extension folder not found" });
        return;
    }
    res.writeHead(200, {
        "Content-Type": "application/zip",
        "Content-Disposition": "attachment; filename=bridge-inspector-extension.zip"
    });
    const archive = (0, archiver_1.default)("zip", { zlib: { level: 9 } });
    archive.on("error", (error) => {
        if (!res.headersSent) {
            res.status(500).json({ ok: false, error: error.message });
        }
        else {
            res.end();
        }
    });
    archive.pipe(res);
    archive.directory(extensionDir, "bridge-inspector-extension");
    archive.finalize();
}
//# sourceMappingURL=zip.js.map