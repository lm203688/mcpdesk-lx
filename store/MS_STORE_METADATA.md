# MCPDesk — Microsoft Store Metadata (EN)

> All user-visible store copy is English. Product name: **MCPDesk**. Publisher: **LxStudio**.

## Identity

| Field | Value |
|---|---|
| Product name | MCPDesk — Local-first MCP server configuration workbench for your AI agents |
| Publisher | LxStudio |
| Category | Developer Tools |
| Age rating | Everyone (E) — no adult content, no data collection beyond local processing |
| Primary language | English (United States) |
| Price tier | Free with optional one-time Pro upgrade ($19.99 one-time) via Paddle (out-of-band) |

## PWABuilder inputs

| Field | Value |
|---|---|
| App URL | https://lm203688.github.io/mcpdesk-lx/ |
| Web manifest URL | https://lm203688.github.io/mcpdesk-lx/manifest.webmanifest |
| Package name | com.lxstudio.mcpdesk |
| Publisher display name | LxStudio |
| Support URL | https://lm203688.github.io/mcpdesk-lx/ |

## Short description (73 chars, limit 100)

> Local-first MCP server configuration workbench for your AI agents

## Long description

Keep every MCP server you connect to your AI agents in one local list: stdio, streamable HTTP and SSE servers with their command, arguments, environment and endpoint. Test HTTP endpoints directly from your browser with a JSON-RPC initialize handshake, export a config JSON for Claude Desktop, Cursor or VS Code, and keep the reference docs beside you. All data stays on your device. No servers, no accounts, no telemetry.

**Everything is stored on your device.** No servers, no accounts, no telemetry. A browser cannot spawn a stdio process or proxy tool calls, so MCPDesk v1 manages the configuration, tests HTTP/SSE endpoints from the browser, and exports the JSON your client loads — it does not run servers or call tools for you.

**Free** — no account, no sign-up:
- Manage up to 3 MCP server configs, with endpoint testing for HTTP/SSE servers

**Pro (one-time, via Paddle)**: Unlimited MCP server configs plus JSON export and import of your whole config list ($19.99 once).

**FAQ**

- **Where is my MCP server config stored?** On your device in IndexedDB. Nothing is uploaded, and the app works offline.
- **Can MCPDesk run an MCP server for me?** No. A browser cannot spawn a stdio process or proxy tool calls. MCPDesk v1 manages the configuration, tests HTTP/SSE endpoints from the browser, and exports the config JSON that your client then loads.
- **What about stdio servers?** You manage their config here and start them from your client. The browser cannot spawn them, so MCPDesk marks them as desktop-client-only rather than pretending to run them.
- **Is there a free version?** Yes - up to 3 MCP server configs are free, with endpoint testing for HTTP/SSE servers. Pro removes the limit and adds JSON export and import.
- **How much is Pro?** $19.99 one-time, no subscription.

## Keywords (8)

mcp, model context protocol, mcp server, mcp client, mcp config, cursor, claude desktop, vs code

## Screenshots (1920×1080, English captions — CAPTURE ON A REAL DEVICE BEFORE SUBMITTING)

| File | Caption |
|---|---|
| `screenshots/01-shot1.png` | Add and edit MCP server configs (stdio, streamable HTTP, SSE) with command, arguments, environment and endpoint |
| `screenshots/02-shot2.png` | Test HTTP and SSE endpoints directly from your browser (JSON-RPC initialize handshake) |
| `screenshots/03-shot3.png` | Connection list with transport, endpoint and last check result |
| `screenshots/04-shot4.png` | One-tap config export as JSON for Claude Desktop, Cursor or VS Code (Pro) |
| `screenshots/05-shot5.png` | Built-in reference: transport differences, config samples and browser limits |

## Icons

- 44×44 (store), 50×50, 120×120, 192×192, 512×512 (repo `icons/`, all generated at assembly).
- Design: product icon glyph, no text.

## Legal / privacy URLs (live)

- Privacy policy: https://lm203688.github.io/mcpdesk-lx/pages/privacy.html
- Terms of service: https://lm203688.github.io/mcpdesk-lx/pages/terms.html
- Refund policy: https://lm203688.github.io/mcpdesk-lx/pages/refund.html

## Release notes

v1.0.0 initial release.

## Open item — out-of-band Paddle (O3)

The Pro upgrade is purchased through **Paddle** (out-of-band checkout), not Microsoft IAP. This path is validated live on PicPress Pro and TextLoom (both MSIX + out-of-band Paddle). If certification flags in-app payments, submit the free-tier store build and keep the PWA (with Paddle Pro) as the full version.
