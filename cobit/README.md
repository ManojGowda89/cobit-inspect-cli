# COBIT Inspector CLI

COBIT is a standalone web inspector package.

Project format:

- `src/` contains TypeScript (`.ts`) source files
- `dist/` contains compiled runtime files
- `tsconfig.json` is base config
- `tsconfig.cjs` builds CommonJS output to `dist/`

## Features

- Runs as a web application on port `8971` by default
- Global CLI command: `cobit`
- `cobit start` launches server in background by default
- Download extension zip from dashboard
- Chrome extension installation steps in UI
- Single-page dashboard with:
  - Network tabular view
  - Storage view (localStorage + sessionStorage)
  - API client
  - Raw events viewer
  - Domain-based filtering (`All domains` or specific domain)

## Setup

From this folder:

```powershell
npm install
npm install -g .
```

Build TypeScript:

```powershell
npm run build
```

## CLI Usage

```powershell
cobit start
cobit status
cobit stop
```

Foreground mode:

```powershell
cobit start --foreground
```

Custom port:

```powershell
cobit start --port 8971
```

Then open:

- http://127.0.0.1:8971

## Extension Upload in Chrome

1. Open dashboard at http://127.0.0.1:8971
2. Click "Download Chrome Extension ZIP"
3. Extract zip
4. Open `chrome://extensions`
5. Enable `Developer mode`
6. Click `Load unpacked`
7. Select extracted `bridge-inspector-extension` folder

## Notes

The extension is configured to send events to:

- http://127.0.0.1:8971/ingest

Publish/package includes only `dist/` and `README.md` via the `files` field in `package.json`.
