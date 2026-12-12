/* MCPDesk business module: local-first MCP server configuration workbench.
   Browser boundary (v1, honest): a web page cannot spawn a stdio process and cannot
   proxy tool calls, so MCPDesk manages the configuration, tests HTTP/SSE endpoints
   with a JSON-RPC initialize handshake, and exports the config JSON for a desktop
   client (Claude Desktop, Cursor, VS Code). stdio servers are marked desktop-only.
   Soft limit: Free up to 3 server configs. Pro removes the limit and adds JSON
   export/import. v1 does not include remote execution, tool/resource call proxying,
   agent API-key storage, marketplace listings, or an MCP registry connection.
   Factory module contract: MODULE = { id, title, order, init(ctx), render(el) }. */
export const MODULE = {
  id: 'mcpdesk',
  title: 'Servers',
  order: 70,
  async init(ctx) {
    const api = makeMcpdesk(ctx.config, ctx);
    ctx.mcpdesk = api;
    return api;
  },
  render(el) { el.__api.render(el); }
};

export function makeMcpdesk(config, ctx) {
  const cfg = config || {};
  const FREE = cfg.freeServers || 3;
  const MAX = cfg.maxServers || 200;
  const PROTOCOL = cfg.protocolVersion || '2025-06-18';
  const isPro = () => Boolean(ctx && ctx.pro && ctx.pro.isPro && ctx.pro.isPro());

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function nowIso() { return new Date().toISOString(); }

  async function listServers() {
    const rows = await ctx.db.getAll('servers');
    return rows.sort((a, b) => String(a.name).localeCompare(String(b.name)));
  }

  async function addServer(rec) {
    const name = String(rec.name || '').trim();
    const transport = String(rec.transport || 'stdio').trim();
    if (!name) return { ok: false, error: 'Enter a server name.' };
    if (!['stdio', 'http', 'sse'].includes(transport)) return { ok: false, error: 'Transport must be stdio, http or sse.' };
    const command = String(rec.command || '').trim();
    const url = String(rec.url || '').trim();
    if (transport === 'stdio' && !command) return { ok: false, error: 'stdio servers need a command.' };
    if (transport !== 'stdio' && !url) return { ok: false, error: 'HTTP and SSE servers need an endpoint URL.' };
    const existing = await listServers();
    if (!isPro() && existing.length >= FREE) {
      return { ok: false, error: 'Server config limit reached (up to ' + FREE + ' in Free). Pro removes the limit \u2014 coming soon.' };
    }
    if (existing.length >= MAX) return { ok: false, error: 'Server config limit reached (' + MAX + ').' };
    const row = {
      name,
      transport,
      command,
      args: String(rec.args || '').trim(),
      envJson: String(rec.envJson || '').trim(),
      url,
      headersJson: String(rec.headersJson || '').trim(),
      lastCheck: '',
      lastStatus: '',
      createdAt: nowIso(),
      updatedAt: nowIso()
    };
    const id = await ctx.db.add('servers', row);
    return { ok: true, id };
  }

  async function updateServer(id, changes) {
    return ctx.db.update('servers', id, changes);
  }

  async function removeServer(id) { await ctx.db.remove('servers', id); }

  /* JSON-RPC initialize handshake over streamable HTTP, or SSE stream open. */
  async function testServer(rec) {
    const transport = rec.transport || 'stdio';
    if (transport === 'stdio') {
      return { ok: false, mode: 'desktop', message: 'stdio servers are started by your desktop client; not testable from a browser.' };
    }
    const url = String(rec.url || '').trim();
    if (!url) return { ok: false, mode: 'config', message: 'No endpoint URL set.' };
    const headers = {};
    try { Object.assign(headers, JSON.parse(rec.headersJson || '{}')); } catch (e) {}
    try {
      if (transport === 'http') {
        const res = await fetch(url, {
          method: 'POST',
          headers: Object.assign({ 'content-type': 'application/json', 'accept': 'application/json, text/event-stream' }, headers),
          body: JSON.stringify({
            jsonrpc: '2.0', id: 1, method: 'initialize',
            params: { protocolVersion: PROTOCOL, capabilities: {}, clientInfo: { name: 'MCPDesk', version: '1.0' } }
          })
        });
        if (!res.ok) return { ok: false, mode: 'http', message: 'Endpoint returned HTTP ' + res.status + '.' };
        const text = await res.text();
        let j = null; try { j = JSON.parse(text); } catch (e) {}
        if (j && j.result) {
          const caps = (j.result.capabilities && (j.result.capabilities.tools || j.result.capabilities.resources || j.result.capabilities.prompts)) || {};
          const labels = [];
          if (j.result.capabilities && j.result.capabilities.tools) labels.push('tools');
          if (j.result.capabilities && j.result.capabilities.resources) labels.push('resources');
          if (j.result.capabilities && j.result.capabilities.prompts) labels.push('prompts');
          return { ok: true, mode: 'http', message: 'Handshake OK \u2014 ' + (labels.length ? labels.join(', ') : 'capabilities advertised') + (j.result.protocolVersion ? ' (' + j.result.protocolVersion + ')' : '') };
        }
        if (j && j.error) return { ok: false, mode: 'http', message: 'Handshake error: ' + (j.error.message || 'unknown') };
        return { ok: false, mode: 'http', message: 'Endpoint responded but not a JSON-RPC initialize result. It may not be an MCP server.' };
      }
      /* SSE transport: open the stream, expect a 2xx. */
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 8000);
      const res = await fetch(url, { headers: Object.assign({ 'accept': 'text/event-stream' }, headers), signal: ctrl.signal });
      clearTimeout(timer);
      if (res.ok) return { ok: true, mode: 'sse', message: 'SSE stream reachable (HTTP ' + res.status + ').' };
      return { ok: false, mode: 'sse', message: 'SSE endpoint returned HTTP ' + res.status + '.' };
    } catch (e) {
      const msg = (e && e.name === 'AbortError') ? 'Timed out.' : (e && e.message) || 'Request failed.';
      return { ok: false, mode: 'net', message: msg + ' The endpoint may be unreachable from this origin or blocked by CORS.' };
    }
  }

  async function saveCheck(id, result) {
    await ctx.db.update('servers', id, { lastCheck: nowIso(), lastStatus: result.message });
  }

  /* ---------- JSON export / import (Pro) ---------- */

  async function exportJson() {
    if (!isPro()) return { ok: false, error: 'JSON export is a Pro feature \u2014 coming soon.' };
    const rows = await listServers();
    const data = {
      format: 'mcpdesk-config', version: 1, exportedAt: nowIso(),
      servers: rows.map((r) => ({
        name: r.name, transport: r.transport, command: r.command || '', args: r.args || '',
        env: parseJsonSafe(r.envJson, {}), url: r.url || '', headers: parseJsonSafe(r.headersJson, {})
      }))
    };
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mcpdesk-config.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return { ok: true, file: 'mcpdesk-config.json', count: rows.length };
  }

  function parseJsonSafe(s, d) { try { const v = JSON.parse(s || ''); return v && typeof v === 'object' ? v : d; } catch (e) { return d; } }

  async function importJson(text) {
    if (!isPro()) return { ok: false, error: 'JSON import is a Pro feature \u2014 coming soon.' };
    let data;
    try { data = JSON.parse(String(text || '')); } catch (e) { return { ok: false, error: 'Not valid JSON.' }; }
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.servers) ? data.servers : null);
    if (!arr) return { ok: false, error: 'Expected an array of servers or {servers: [...]}.' };
    let n = 0;
    for (const s of arr) {
      const res = await addServer({
        name: s.name, transport: s.transport, command: s.command, args: s.args || '',
        envJson: JSON.stringify(s.env || {}), url: s.url, headersJson: JSON.stringify(s.headers || {})
      });
      if (res.ok) n++;
    }
    return { ok: true, imported: n };
  }

  /* ---------- render ---------- */

  async function render(el) {
    const api = el.__api;
    const cfg = (el.__cfg && el.__cfg) || {};
    const pro = isPro();
    el.innerHTML =
      '<div class="panel">' +
        '<h2>Add MCP server</h2>' +
        '<p class="muted small">A web page cannot spawn a stdio process, so MCPDesk stores the config and tests HTTP/SSE endpoints. Your client loads the exported JSON.</p>' +
        '<div class="row">' +
          '<label><span>Name</span><input data-x="name" placeholder="My dev tools" /></label>' +
          '<label><span>Transport</span><select data-x="transport"><option value="stdio">stdio (desktop)</option><option value="http">streamable HTTP</option><option value="sse">SSE</option></select></label>' +
        '</div>' +
        '<div class="row">' +
          '<label><span>Command (stdio)</span><input data-x="command" placeholder="npx" /></label>' +
          '<label><span>Args</span><input data-x="args" placeholder="-y @modelcontextprotocol/server-... " /></label>' +
        '</div>' +
        '<div class="row">' +
          '<label><span>Endpoint URL (http/sse)</span><input data-x="url" placeholder="https://host/mcp" /></label>' +
          '<label><span>Env (JSON)</span><input data-x="env" placeholder=\u0022{\&quot;API_KEY\&quot;:\&quot;\&quot;}\u0022 /></label>' +
          '<label><span>Headers (JSON)</span><input data-x="headers" placeholder=\u0022{\&quot;Authorization\&quot;:\&quot;Bearer ...\&quot;}\u0022 /></label>' +
        '</div>' +
        '<div class="row"><button class="primary" data-x="add">Add server</button></div>' +
        '<p class="muted small" data-x="status"></p>' +
      '</div>' +
      '<div class="panel">' +
        '<h2>Server list</h2>' +
        '<p class="muted small" data-x="meta"></p>' +
        '<div data-x="list"></div>' +
      '</div>' +
      '<div class="panel">' +
        '<h2>Reference</h2>' +
        '<p class="muted small">MCP (Model Context Protocol) servers expose tools, resources and prompts to AI agents. Transports differ: <strong>stdio</strong> starts a local process (desktop only), <strong>streamable HTTP</strong> and <strong>SSE</strong> are network transports a browser can reach. MCPDesk manages the config and tests the network endpoints from your browser; it does not run servers or call tools.</p>' +
        '<p class="muted small">Example stdio config (Claude Desktop / Cursor / VS Code): <code>{"mcpServers":{"my":{"command":"npx","args":["-y","@modelcontextprotocol/server-filesystem","/tmp"]}}}</code></p>' +
      '</div>' +
      '<div class="panel">' +
        '<h2>Data</h2>' +
        '<div class="row">' +
          '<button class="ghost" data-x="exp">Export JSON (Pro)</button>' +
          '<label class="ghost-btn"><input type="file" accept=".json" data-x="imp" style="display:none" />Import JSON (Pro)</label>' +
        '</div>' +
        '<p class="muted small" data-x="dataStatus"></p>' +
      '</div>';

    const q = (x) => el.querySelector('[data-x="' + x + '"]');
    const show = (t) => { q('status').textContent = t || ''; };
    const showData = (t) => { q('dataStatus').textContent = t || ''; };
    if (!pro) show('Free: up to ' + FREE + ' server configs.' + (!cfg.buyoutLink ? ' Pro is coming soon.' : ' Upgrade to Pro for no limit.'));

    async function renderList() {
      const rows = await api.listServers();
      q('meta').textContent = (pro ? 'Pro' : 'Free') + ': ' + rows.length + '/' + (pro ? '\u221e' : FREE) + ' configs.';
      if (!rows.length) { q('list').innerHTML = '<p class="muted small">No MCP server configs yet. Add one above.</p>'; return; }
      q('list').innerHTML = rows.map((s) =>
        '<div class="panel compact">' +
          '<div class="row"><span><strong>' + esc(s.name) + '</strong> <span class="muted small">[' + esc(s.transport) + ']</span></span>' +
            '<button class="ghost small" data-test="' + s.id + '">Test</button>' +
            '<button class="ghost small" data-del="' + s.id + '">x</button></div>' +
          '<p class="muted small">' + (s.transport === 'stdio' ? esc(s.command || '') + ' ' + esc(s.args || '') : esc(s.url || '')) + '</p>' +
          (s.lastCheck ? '<p class="muted small">Last check ' + esc(s.lastCheck) + ': ' + esc(s.lastStatus) + '</p>' : '') +
        '</div>'
      ).join('');
      el.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        await api.removeServer(Number(b.getAttribute('data-del')));
        await renderList();
      }));
      el.querySelectorAll('[data-test]').forEach((b) => b.addEventListener('click', async () => {
        const id = Number(b.getAttribute('data-test'));
        const s = (await api.listServers()).find((x) => x.id === id);
        if (!s) return;
        b.textContent = 'Testing\u2026';
        const r = await api.testServer(s);
        await api.saveCheck(id, r);
        b.textContent = 'Test';
        await renderList();
      }));
    }

    q('add').addEventListener('click', async () => {
      show('Saving\u2026');
      const r = await api.addServer({
        name: q('name').value, transport: q('transport').value, command: q('command').value,
        args: q('args').value, envJson: q('env').value, url: q('url').value, headersJson: q('headers').value
      });
      show(r.ok ? 'Added. ' : r.error);
      if (r.ok) { q('name').value = ''; q('command').value = ''; q('args').value = ''; q('url').value = ''; await renderList(); }
    });

    q('exp').addEventListener('click', async () => {
      const r = await api.exportJson();
      showData(r.ok ? 'Exported ' + r.count + ' configs to ' + r.file + '.' : r.error);
    });
    q('imp').addEventListener('change', async () => {
      const f = q('imp').files[0];
      if (!f) return;
      const r = await api.importJson(await f.text());
      showData(r.ok ? 'Imported ' + r.imported + ' configs.' : r.error);
      await renderList();
      q('imp').value = '';
    });

    await renderList();
  }

  return {
    FREE, MAX, listServers, addServer, updateServer, removeServer,
    testServer, saveCheck, exportJson, importJson, render
  };
}
