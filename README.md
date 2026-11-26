# MirnoFatura (Lite)

Private, 100% locally hosted invoicing software for **macOS** and **Windows** with **ZATCA Phase 1 QR** support, bilingual (**English + Arabic**) invoices with optional second language, multiple business profiles, client directory, and A4 PDF export.

## Features

- **100% Local & Offline:** All invoices, profiles, clients, and uploaded logos/stamps stay on your PC inside `./data/`. Bound to `127.0.0.1` by default.
- **Multiple Business Profiles:** Manage multiple companies/branches with logo, stamp/signature, CR & VAT numbers, address, website, bank/IBAN details, default notes, archive support, and automatic per-profile invoice numbering.
- **Client Directory:** Save recurring customers and quick-fill buyer details when creating invoices (or save a new buyer directly from the invoice builder).
- **ZATCA Phase 1 QR:** Offline UTF-8 TLV Base64 QR code generation (toggleable per profile and per invoice).
- **Bilingual or Single-Language Invoices:** Choose **Bilingual (EN + AR)**, **English Only**, or **Arabic Only** per invoice, with bundled offline fonts (`IBM Plex Sans` + `IBM Plex Sans Arabic`) for identical rendering on macOS and Windows.
- **A4 PDF Export:** 1-click PDF download and print-ready layout via local Chrome/Edge/Chromium.
- **Portable Backups:** Export a single `.json` backup (including database records + logos/stamps) to back up or migrate between macOS and Windows.

## Quick Start (macOS & Windows)

### Prerequisites
- **Node.js 20+**
- **Google Chrome** or **Microsoft Edge** installed (for 1-click PDF export; or run `npx playwright-core install chromium`)

### 1-Click Launchers
- **macOS:** Double-click `start-mac.command` (or run `npm install && npm run app`)
- **Windows:** Double-click `start-windows.bat` (or run `npm install && npm run app`)

The launcher builds the app if needed, starts the server privately on `http://127.0.0.1:3000`, and opens it in your browser.

### Development & Testing

```bash
npm install
npm run dev        # Run dev server on http://127.0.0.1:3000
npm test           # Run automated unit & integration tests
npm run typecheck  # TypeScript check
npm run lint       # ESLint check
npm run build      # Production build
```

### Data Directory

All user data is stored in `./data/` (excluded from Git):
- `data/invoicing.db` — Local database file
- `data/uploads/logos/` — Company logos
- `data/uploads/stamps/` — Company stamps/signatures
- `data/backups/` — Automatic pre-restore safety snapshots

Set `INVOICING_DATA_DIR` to store data in a custom location (for example, a synced local folder), or `INVOICING_CHROMIUM_PATH` to point to a custom Chromium executable.

## License

This project is licensed under the [MIT License](LICENSE).
