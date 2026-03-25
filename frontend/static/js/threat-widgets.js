(function () {
  window.MultiIntModules = window.MultiIntModules || {};

  function formatUrlLabel(rawUrl) {
    if (!rawUrl) return "";
    try {
      const parsed = new URL(rawUrl);
      const host = parsed.hostname.replace(/^www\./, "");
      const path = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname.split("/").slice(1, 3).join("/") : "";
      return path ? `${host}/${path}` : host;
    } catch (_) {
      return rawUrl.length > 60 ? `${rawUrl.slice(0, 57)}...` : rawUrl;
    }
  }

  function renderWidgetList(el, payload, emptyText) {
    if (!el) return;
    el.innerHTML = "";
    const items = payload?.items || [];
    const status = payload?.status || "unknown";
    if (items.length) {
      for (const item of items) {
        const li = document.createElement("li");
        if (item.url) {
          const a = document.createElement("a");
          a.href = item.url;
          a.target = "_blank";
          a.rel = "noopener noreferrer";
          a.textContent = item.title ? item.title : formatUrlLabel(item.url);
          a.title = item.url;
          li.appendChild(a);
        } else {
          li.textContent = item.title || "Dato";
        }
        el.appendChild(li);
      }
      return;
    }
    const li = document.createElement("li");
    if (status === "api_key_required") li.textContent = "API key requerida para mostrar datos en vivo.";
    else if (status === "access_required") li.textContent = "Acceso restringido; muestra solo el portal oficial.";
    else if (status === "link_only") li.textContent = "Widget con acceso directo al portal oficial.";
    else if (status === "error") li.textContent = "No se pudo cargar datos en vivo.";
    else li.textContent = emptyText || "Sin datos disponibles.";
    el.appendChild(li);
  }

  function renderWidgetState(statusEl, metaEl, payload, fallbackLabel, formatIsoForDisplay) {
    if (statusEl) statusEl.textContent = payload?.label || fallbackLabel || "Estado";
    if (metaEl) {
      const sourceState = payload?.status || "unknown";
      const updatedAt = formatIsoForDisplay(payload?.updated_at);
      metaEl.textContent = `Estado: ${sourceState} | Ultima actualizacion: ${updatedAt}`;
    }
  }

  async function loadThreatWidgets(ctx) {
    const {
      moduleEl,
      formatIsoForDisplay,
      cisaStatusEl,
      cisaMetaEl,
      cisaWidgetEl,
      urlhausStatusEl,
      urlhausMetaEl,
      urlhausWidgetEl,
      openphishStatusEl,
      openphishMetaEl,
      openphishWidgetEl,
      shadowserverMetaEl,
      addActivity,
    } = ctx;

    if (moduleEl?.value !== "threat_monitoring") return;
    try {
      const resp = await fetch("/api/intel/threat-widgets");
      if (!resp.ok) throw new Error("No se pudieron cargar widgets");
      const data = await resp.json();
      renderWidgetState(cisaStatusEl, cisaMetaEl, data.cisa, "Gov", formatIsoForDisplay);
      renderWidgetState(urlhausStatusEl, urlhausMetaEl, data.urlhaus, "IOC Feed", formatIsoForDisplay);
      renderWidgetState(openphishStatusEl, openphishMetaEl, data.openphish, "Phishing", formatIsoForDisplay);
      if (shadowserverMetaEl) {
        shadowserverMetaEl.textContent = `Estado: portal directo | Ultima revision: ${formatIsoForDisplay(data.shadowserver?.updated_at)}`;
      }
      renderWidgetList(cisaWidgetEl, data.cisa, "Sin alertas recientes.");
      renderWidgetList(urlhausWidgetEl, data.urlhaus, "Sin URLs recientes.");
      renderWidgetList(openphishWidgetEl, data.openphish, "Sin datos recientes.");
      const degraded = [data.cisa, data.urlhaus, data.openphish].filter((item) => item?.status === "error").length;
      if (degraded) addActivity?.(`Threat Monitoring: ${degraded} fuente(s) con error.`);
    } catch (error) {
      renderWidgetState(cisaStatusEl, cisaMetaEl, { status: "error", label: "Fuente caida" }, "Gov", formatIsoForDisplay);
      renderWidgetState(urlhausStatusEl, urlhausMetaEl, { status: "error", label: "Fuente caida" }, "IOC Feed", formatIsoForDisplay);
      renderWidgetState(openphishStatusEl, openphishMetaEl, { status: "error", label: "Fuente caida" }, "Phishing", formatIsoForDisplay);
      renderWidgetList(cisaWidgetEl, { status: "error", items: [] });
      renderWidgetList(urlhausWidgetEl, { status: "error", items: [] });
      renderWidgetList(openphishWidgetEl, { status: "error", items: [] });
      addActivity?.(`Threat Monitoring: fallo al cargar widgets (${error.message}).`);
    }
  }

  window.MultiIntModules.threatWidgets = {
    loadThreatWidgets,
  };
})();
