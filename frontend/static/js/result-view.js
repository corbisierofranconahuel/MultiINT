(function () {
  window.MultiIntModules = window.MultiIntModules || {};

  function renderResultOverview(data, ctx) {
    const {
      currentLanguage,
      translate,
      getModuleLabel,
      moduleEl,
      resultVisualEl,
    } = ctx;

    if (!resultVisualEl) return;
    resultVisualEl.innerHTML = "";
    if (!data) {
      resultVisualEl.innerHTML = `<p class="muted">${currentLanguage() === "en" ? "No structured result." : "Sin resultado estructurado."}</p>`;
      return;
    }

    const cards = [];
    const moduleName = getModuleLabel(data.module || moduleEl.value);
    const severityBadge = (severity) => {
      if (!severity) return "";
      return `<span class="severity-badge severity-${severity}">${String(severity).toUpperCase()}</span>`;
    };
    const sourceStatusClass = (status) => {
      if (status === "ok") return "result-chip chip-ok";
      if (status === "blocked") return "result-chip chip-error";
      if (status === "rate_limited") return "result-chip chip-filtered";
      if (status === "timeout") return "result-chip chip-filtered";
      if (status === "error") return "result-chip chip-error";
      if (status === "filtered") return "result-chip chip-filtered";
      if (status === "not_used" || status === "not_relevant") return "result-chip chip-neutral";
      return "result-chip";
    };
    const general = document.createElement("article");
    general.className = "result-card";
    general.innerHTML = `
      <h3>${currentLanguage() === "en" ? "Overview" : "Resumen"}</h3>
      <div class="result-kv">
        <div class="result-stat"><strong>${currentLanguage() === "en" ? "Module" : "Modulo"}</strong><span>${moduleName}</span></div>
        <div class="result-stat"><strong>${currentLanguage() === "en" ? "Status" : "Estado"}</strong><span>${data.status || translate("nd")}</span></div>
        <div class="result-stat"><strong>${currentLanguage() === "en" ? "Entities" : "Entidades"}</strong><span>${Array.isArray(data.entities) ? data.entities.length : 0}</span></div>
        <div class="result-stat"><strong>${currentLanguage() === "en" ? "Findings" : "Hallazgos"}</strong><span>${Array.isArray(data.findings) ? data.findings.length : 0}</span></div>
        <div class="result-stat"><strong>${currentLanguage() === "en" ? "Geo points" : "Puntos geo"}</strong><span>${Array.isArray(data.geo_points) ? data.geo_points.length : 0}</span></div>
      </div>
    `;
    cards.push(general);

    if (Array.isArray(data.legal_guardrails) && data.legal_guardrails.length) {
      const legal = document.createElement("article");
      legal.className = "result-card";
      legal.innerHTML = `<h3>${currentLanguage() === "en" ? "Legal controls" : "Controles legales"}</h3><ul>${data.legal_guardrails.map((item) => `<li>${item}</li>`).join("")}</ul>`;
      cards.push(legal);
    }

    if (Array.isArray(data.entities) && data.entities.length) {
      const entities = document.createElement("article");
      entities.className = "result-card";
      entities.innerHTML = `<h3>${currentLanguage() === "en" ? "Entities" : "Entidades"}</h3>`;
      const row = document.createElement("div");
      row.className = "result-chip-row";
      for (const entity of data.entities.slice(0, 12)) {
        const chip = document.createElement("span");
        chip.className = "result-chip";
        chip.textContent = `${entity.label} [${entity.entity_type}]`;
        row.appendChild(chip);
      }
      entities.appendChild(row);
      cards.push(entities);
    }

    if (Array.isArray(data.geo_points) && data.geo_points.length) {
      const geo = document.createElement("article");
      geo.className = "result-card";
      geo.innerHTML = `<h3>${currentLanguage() === "en" ? "Geo points" : "Puntos geograficos"}</h3><ul>${data.geo_points.slice(0, 6).map((point) => {
        const details = [
          `${point.lat}, ${point.lon}`,
          point.category ? `[${point.category}]` : "",
          point.source ? point.source : "",
        ].filter(Boolean).join(" ");
        const sourceLink = point.url ? `<a class="map-link" href="${point.url}" target="_blank" rel="noopener noreferrer">${currentLanguage() === "en" ? "Open source" : "Abrir fuente"}</a>` : "";
        return `<li><strong>${point.name}</strong> ${severityBadge(point.severity)}<br/>${details}${sourceLink ? `<br/>${sourceLink}` : ""}</li>`;
      }).join("")}</ul>`;
      cards.push(geo);
    }

    if (Array.isArray(data.recommended_sources) && data.recommended_sources.length) {
      const sources = document.createElement("article");
      sources.className = "result-card";
      sources.innerHTML = `<h3>${currentLanguage() === "en" ? "Recommended sources" : "Fuentes recomendadas"}</h3>`;
      const row = document.createElement("div");
      row.className = "result-chip-row";
      for (const source of data.recommended_sources.slice(0, 10)) {
        const chip = document.createElement("span");
        chip.className = "result-chip";
        chip.textContent = source.name;
        row.appendChild(chip);
      }
      sources.appendChild(row);
      cards.push(sources);
    }

    if (Array.isArray(data.findings) && data.findings.length) {
      const findings = document.createElement("article");
      findings.className = "result-card";
      findings.innerHTML = `<h3>${currentLanguage() === "en" ? "Top findings" : "Hallazgos principales"}</h3><ul>${data.findings.slice(0, 5).map((item) => `<li><strong>${item.source}</strong> ${severityBadge(item.severity)}<br/>${item.title}${item.url ? `<br/><a class="map-link" href="${item.url}" target="_blank" rel="noopener noreferrer">${currentLanguage() === "en" ? "Open source" : "Abrir fuente"}</a>` : ""}</li>`).join("")}</ul>`;
      cards.push(findings);
    }

    if (data.source_status && Object.keys(data.source_status).length) {
      const sourceState = document.createElement("article");
      sourceState.className = "result-card";
      sourceState.innerHTML = `<h3>${currentLanguage() === "en" ? "Source status" : "Estado de fuentes"}</h3>`;
      const row = document.createElement("div");
      row.className = "result-chip-row";
      for (const [name, status] of Object.entries(data.source_status)) {
        const chip = document.createElement("span");
        chip.className = sourceStatusClass(status);
        chip.textContent = `${name}: ${status}`;
        row.appendChild(chip);
      }
      sourceState.appendChild(row);
      cards.push(sourceState);
    }

    if (Array.isArray(data.warnings) && data.warnings.length) {
      const warnings = document.createElement("article");
      warnings.className = "result-card";
      warnings.innerHTML = `<h3>${currentLanguage() === "en" ? "Warnings" : "Advertencias"}</h3><ul>${data.warnings.slice(0, 8).map((item) => `<li>${item}</li>`).join("")}</ul>`;
      cards.push(warnings);
    }

    for (const card of cards) resultVisualEl.appendChild(card);
  }

  window.MultiIntModules.resultView = {
    renderResultOverview,
  };
})();
