(function () {
  window.MultiIntModules = window.MultiIntModules || {};

  function openSettings(ctx) {
    ctx.settingsModalEl?.classList.remove("hidden");
  }

  function closeSettings(ctx) {
    ctx.settingsModalEl?.classList.add("hidden");
  }

  function fillSettingsForm(settings, ctx) {
    ctx.settingHostEl.value = settings.host;
    ctx.settingPortEl.value = String(settings.port);
    ctx.settingRefreshEl.value = String(settings.refresh_interval_sec);
    ctx.settingLanguageEl.value = settings.language;
    if (ctx.settingThemeEl) ctx.settingThemeEl.value = settings.theme || "intel_blue";
    ctx.settingWorkspaceEl.value = settings.workspace_root;
    ctx.settingExportEl.value = settings.export_root;
    ctx.toggleImintEl.checked = settings.enabled_modules.includes("imint");
    ctx.toggleGeointEl.checked = settings.enabled_modules.includes("geoint");
    ctx.toggleCybintEl.checked = settings.enabled_modules.includes("cybint");
    ctx.toggleSocmintEl.checked = settings.enabled_modules.includes("socmint");
    ctx.toggleThreatMonitoringEl.checked = settings.enabled_modules.includes("threat_monitoring");
  }

  function collectSettingsFromForm(ctx) {
    return {
      host: (ctx.settingHostEl.value || "127.0.0.1").trim(),
      port: Math.max(1, Number(ctx.settingPortEl.value || 8700)),
      refresh_interval_sec: Math.max(5, Number(ctx.settingRefreshEl.value || 15)),
      language: ctx.settingLanguageEl.value || "es",
      theme: ctx.settingThemeEl?.value || "intel_blue",
      workspace_root: (ctx.settingWorkspaceEl.value || "").trim(),
      export_root: (ctx.settingExportEl.value || "").trim(),
      enabled_modules: [
        ctx.toggleImintEl.checked ? "imint" : null,
        ctx.toggleGeointEl.checked ? "geoint" : null,
        ctx.toggleCybintEl.checked ? "cybint" : null,
        ctx.toggleSocmintEl.checked ? "socmint" : null,
        ctx.toggleThreatMonitoringEl.checked ? "threat_monitoring" : null,
      ].filter(Boolean),
    };
  }

  function setupRefreshLoop(ctx) {
    const currentTimer = ctx.getSettingsRefreshTimer?.();
    if (currentTimer) clearInterval(currentTimer);
    const intervalSec = Math.max(5, Number(ctx.getAppSettings?.()?.refresh_interval_sec || 15));
    const nextTimer = setInterval(() => {
      ctx.updateApiBadge?.();
      ctx.loadThreatWidgets?.();
    }, intervalSec * 1000);
    ctx.setSettingsRefreshTimer?.(nextTimer);
  }

  async function loadSettings(ctx) {
    try {
      const resp = await fetch("/api/settings");
      if (!resp.ok) throw new Error("No se pudo cargar configuracion");
      const settings = await resp.json();
      ctx.setAppSettings?.(settings);
      fillSettingsForm(settings, ctx);
      ctx.applyTheme?.(settings.theme);
      ctx.applyEnabledModules?.(settings.enabled_modules);
      ctx.applyTranslations?.();
      setupRefreshLoop(ctx);
    } catch (_) {
      const fallback = {
        host: "127.0.0.1",
        port: 8700,
        refresh_interval_sec: 15,
        language: "es",
        theme: "intel_blue",
        workspace_root: "C:\\MultiINT\\workspace",
        export_root: "C:\\MultiINT\\exports",
        enabled_modules: Object.keys(ctx.moduleLabels || {}),
      };
      ctx.setAppSettings?.(fallback);
      fillSettingsForm(fallback, ctx);
      ctx.applyTheme?.(fallback.theme);
      ctx.applyEnabledModules?.(fallback.enabled_modules);
      ctx.applyTranslations?.();
      setupRefreshLoop(ctx);
    }
  }

  async function saveSettings(ctx) {
    const payload = collectSettingsFromForm(ctx);
    try {
      const resp = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) throw new Error("No se pudo guardar configuracion");
      const settings = await resp.json();
      ctx.setAppSettings?.(settings);
      fillSettingsForm(settings, ctx);
      ctx.applyTheme?.(settings.theme);
      ctx.applyEnabledModules?.(settings.enabled_modules);
      ctx.applyTranslations?.();
      setupRefreshLoop(ctx);
      ctx.addActivity?.(ctx.translate?.("saveSettingsOk", { port: settings.port }) || `Configuracion actualizada. Puerto objetivo: ${settings.port}.`);
      closeSettings(ctx);
    } catch (error) {
      ctx.addActivity?.(ctx.translate?.("saveSettingsError", { message: error.message }) || `Error al guardar configuracion: ${error.message}`);
    }
  }

  window.MultiIntModules.settingsUi = {
    openSettings,
    closeSettings,
    fillSettingsForm,
    collectSettingsFromForm,
    setupRefreshLoop,
    loadSettings,
    saveSettings,
  };
})();
