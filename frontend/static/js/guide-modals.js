(function () {
  window.MultiIntModules = window.MultiIntModules || {};

  const GUIDE_STEPS = {
    general: [
      { title: "Que es", body: "INTEL Platform centraliza analisis OSINT por modulo y mantiene trazabilidad local." },
      { title: "Flujo base", body: "Selecciona modulo, define el tipo de consulta, ejecuta y revisa hallazgos, fuentes y bitacora." },
      { title: "Trazabilidad", body: "Cada sesion puede exportarse en JSON o CSV desde la bitacora operativa." },
    ],
    imint: [
      { title: "Para que sirve", body: "Analiza imagenes con metadatos, OCR y contexto visual inicial." },
      { title: "Como usarlo", body: "Carga un archivo, ejecuta el analisis y revisa metadatos y texto extraido." },
    ],
    geoint: [
      { title: "Que acepta", body: "Coordenadas decimales, DMS, direcciones, lugares y modo live." },
      { title: "Como operarlo", body: "Selecciona modo GEOINT, ingresa consulta y usa mapa, frames y capas para validacion." },
      { title: "Salida", body: "Marcadores, centrado geografico y contexto territorial inicial." },
    ],
    cybint: [
      { title: "IOC", body: "Usa IPs, dominios, URLs, hashes o correos para reputacion y correlacion tecnica." },
      { title: "CVE / Exploit", body: "Usa CVEs, vendors o terminos de exploit para priorizar exposicion y explotacion." },
      { title: "Malware", body: "Usa familias, loaders o ransomware para contexto de campana y muestras defensivas." },
    ],
    socmint: [
      { title: "Que buscar", body: "Hashtags, narrativas, temas, actores publicos y perfiles sociales." },
      { title: "Como leerlo", body: "Observa hallazgos, hashtags, perfiles relacionados y actividad reciente." },
    ],
    threat_monitoring: [
      { title: "Funcion", body: "Panel pasivo de monitoreo con estado de widgets y fuentes externas." },
      { title: "Lectura", body: "Revisa ultima actualizacion, estado de fuente y accede al portal oficial si necesitas ampliar." },
    ],
  };

  let currentGuideStep = 0;

  function openGuardrails(ctx) {
    ctx.guardrailsModalEl?.classList.remove("hidden");
  }

  function closeGuardrails(ctx) {
    ctx.guardrailsModalEl?.classList.add("hidden");
  }

  function renderGuide(ctx) {
    const { guideContentEl, guideModuleEl, guideStepInfoEl, guidePrevEl, guideNextEl, translate } = ctx;
    if (!guideContentEl || !guideModuleEl) return;
    const section = guideModuleEl.value || "general";
    const steps = GUIDE_STEPS[section] || GUIDE_STEPS.general;
    currentGuideStep = Math.max(0, Math.min(currentGuideStep, steps.length - 1));
    const step = steps[currentGuideStep];
    guideContentEl.innerHTML = `
      <div class="future-card">
        <h3>${step.title}</h3>
        <p>${step.body}</p>
      </div>
    `;
    if (guideStepInfoEl) guideStepInfoEl.textContent = translate("guideStep", { current: currentGuideStep + 1, total: steps.length });
    if (guidePrevEl) guidePrevEl.disabled = currentGuideStep <= 0;
    if (guideNextEl) guideNextEl.disabled = currentGuideStep >= steps.length - 1;
  }

  function openGuide(ctx, moduleValue) {
    if (!ctx.guideModalEl) return;
    if (ctx.guideModuleEl) ctx.guideModuleEl.value = moduleValue || "general";
    currentGuideStep = 0;
    ctx.guideModalEl.classList.remove("hidden");
    renderGuide(ctx);
  }

  function closeGuide(ctx) {
    ctx.guideModalEl?.classList.add("hidden");
  }

  function prevGuideStep(ctx) {
    currentGuideStep = Math.max(0, currentGuideStep - 1);
    renderGuide(ctx);
  }

  function nextGuideStep(ctx) {
    const section = ctx.guideModuleEl?.value || "general";
    const steps = GUIDE_STEPS[section] || GUIDE_STEPS.general;
    currentGuideStep = Math.min(steps.length - 1, currentGuideStep + 1);
    renderGuide(ctx);
  }

  function resetGuideForSection(ctx) {
    currentGuideStep = 0;
    renderGuide(ctx);
  }

  function handleModalBackdropClick(ctx, event) {
    if (event.target === ctx.guardrailsModalEl) closeGuardrails(ctx);
    if (event.target === ctx.settingsModalEl) ctx.closeSettings?.();
    if (event.target === ctx.guideModalEl) closeGuide(ctx);
  }

  function handleEscape(ctx, event) {
    if (event.key !== "Escape") return;
    closeGuardrails(ctx);
    ctx.closeSettings?.();
    closeGuide(ctx);
  }

  window.MultiIntModules.guideModals = {
    openGuardrails,
    closeGuardrails,
    openGuide,
    closeGuide,
    renderGuide,
    prevGuideStep,
    nextGuideStep,
    resetGuideForSection,
    handleModalBackdropClick,
    handleEscape,
  };
})();
