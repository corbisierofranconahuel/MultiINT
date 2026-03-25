(function () {
  window.MultiIntModules = window.MultiIntModules || {};

  const sessionLog = [];

  function renderSessionLog(ctx) {
    const { sessionLogEl, translate } = ctx;
    if (!sessionLogEl) return;
    sessionLogEl.innerHTML = "";
    if (!sessionLog.length) {
      sessionLogEl.innerHTML = `<p class="muted">${translate("emptySession")}</p>`;
      return;
    }
    for (const entry of [...sessionLog].reverse()) {
      const item = document.createElement("article");
      item.className = "log-item";
      item.innerHTML = `
        <h3>${entry.module_label}</h3>
        <p>${translate("timePrefix", { time: entry.time })}</p>
        <p>${translate("queryPrefix", { query: entry.query || translate("nd") })}</p>
        <p>${translate("sourcesPrefix", { sources: entry.sources.length ? entry.sources.join(", ") : translate("nd") })}</p>
      `;
      sessionLogEl.appendChild(item);
    }
  }

  function pushSessionLog(entry, ctx) {
    sessionLog.push(entry);
    while (sessionLog.length > 50) sessionLog.shift();
    renderSessionLog(ctx);
  }

  function exportSessionLogAsJson(ctx) {
    if (!sessionLog.length) return;
    ctx.downloadTextFile?.(
      `multint-session-log-${Date.now()}.json`,
      JSON.stringify(sessionLog, null, 2),
      "application/json"
    );
  }

  function exportSessionLogAsCsv(ctx) {
    if (!sessionLog.length) return;
    const header = "hora,modulo,consulta,fuentes";
    const rows = sessionLog.map((entry) => {
      const values = [
        entry.time,
        entry.module_label,
        entry.query,
        entry.sources.join(" | "),
      ].map((value) => `"${String(value || "").replace(/"/g, '""')}"`);
      return values.join(",");
    });
    ctx.downloadTextFile?.(
      `multint-session-log-${Date.now()}.csv`,
      [header, ...rows].join("\n"),
      "text/csv;charset=utf-8"
    );
  }

  window.MultiIntModules.sessionLog = {
    renderSessionLog,
    pushSessionLog,
    exportSessionLogAsJson,
    exportSessionLogAsCsv,
  };
})();
