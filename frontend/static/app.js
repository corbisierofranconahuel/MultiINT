const moduleEl = document.getElementById("module");
const queryEl = document.getElementById("query");
const resultStatusEl = document.getElementById("resultStatus");
const resultSummaryEl = document.getElementById("resultSummary");
const resultJsonEl = document.getElementById("resultJson");
const resultVisualEl = document.getElementById("resultVisual");
const runBtn = document.getElementById("run");
const clearBtn = document.getElementById("clear");
const recentDaysEl = document.getElementById("recentDays");
const preferredSourceEl = document.getElementById("preferredSource");
const countryEl = document.getElementById("country");
const geoQueryTypeEl = document.getElementById("geoQueryType");
const geoEventTypeEl = document.getElementById("geoEventType");
const geoQueryHintEl = document.getElementById("geoQueryHint");
const cybintQueryTypeEl = document.getElementById("cybintQueryType");
const cybintQueryHintEl = document.getElementById("cybintQueryHint");
const imintFileEl = document.getElementById("imintFile");
const imintCompareFileEl = document.getElementById("imintCompareFile");
const analyzeImageBtn = document.getElementById("analyzeImage");
const compareImageBtn = document.getElementById("compareImage");
const profileUserEl = document.getElementById("profileUser");
const checkProfileBtn = document.getElementById("checkProfile");
const profileResultsEl = document.getElementById("profileResults");
const imintOverviewEl = document.getElementById("imintOverview");
const imintStatusEl = document.getElementById("imintStatus");
const imintCompareOverviewEl = document.getElementById("imintCompareOverview");
const imintCompareStatusEl = document.getElementById("imintCompareStatus");
const imintPreviewPrimaryEl = document.getElementById("imintPreviewPrimary");
const imintPreviewSecondaryEl = document.getElementById("imintPreviewSecondary");
const sourcesEl = document.getElementById("sources");
const sourceCountEl = document.getElementById("sourceCount");
const guardrailsEl = document.getElementById("guardrails");
const activityEl = document.getElementById("activity");
const pipelineEl = document.getElementById("pipeline");
const pipelineStateEl = document.getElementById("pipelineState");
const graphViewEl = document.getElementById("graphView");
const findingsEl = document.getElementById("findings");
const filterStatsEl = document.getElementById("filterStats");
const findingsPrevEl = document.getElementById("findingsPrev");
const findingsNextEl = document.getElementById("findingsNext");
const findingsPageInfoEl = document.getElementById("findingsPageInfo");
const osmMiniEl = document.getElementById("osmMini");
const usgsMiniEl = document.getElementById("usgsMini");
const firmsMiniEl = document.getElementById("firmsMini");
const osmLinkEl = document.getElementById("osmLink");
const usgsLinkEl = document.getElementById("usgsLink");
const firmsLinkEl = document.getElementById("firmsLink");
const apiBadgeEl = document.getElementById("apiBadge");
const guideBadgeEl = document.getElementById("guideBadge");
const settingsBadgeEl = document.getElementById("settingsBadge");
const legalBadgeEl = document.getElementById("legalBadge");
const guardrailsModalEl = document.getElementById("guardrailsModal");
const closeGuardrailsEl = document.getElementById("closeGuardrails");
const settingsModalEl = document.getElementById("settingsModal");
const closeSettingsEl = document.getElementById("closeSettings");
const saveSettingsEl = document.getElementById("saveSettings");
const guideModalEl = document.getElementById("guideModal");
const closeGuideEl = document.getElementById("closeGuide");
const guideModuleEl = document.getElementById("guideModule");
const guideContentEl = document.getElementById("guideContent");
const guidePrevEl = document.getElementById("guidePrev");
const guideNextEl = document.getElementById("guideNext");
const guideStepInfoEl = document.getElementById("guideStepInfo");
const settingHostEl = document.getElementById("settingHost");
const settingPortEl = document.getElementById("settingPort");
const settingRefreshEl = document.getElementById("settingRefresh");
const settingLanguageEl = document.getElementById("settingLanguage");
const settingThemeEl = document.getElementById("settingTheme");
const settingWorkspaceEl = document.getElementById("settingWorkspace");
const settingExportEl = document.getElementById("settingExport");
const toggleImintEl = document.getElementById("toggleImint");
const toggleGeointEl = document.getElementById("toggleGeoint");
const toggleCybintEl = document.getElementById("toggleCybint");
const toggleSocmintEl = document.getElementById("toggleSocmint");
const toggleThreatMonitoringEl = document.getElementById("toggleThreatMonitoring");
const exportLogJsonEl = document.getElementById("exportLogJson");
const exportLogCsvEl = document.getElementById("exportLogCsv");
const sessionLogEl = document.getElementById("sessionLog");
const shadowserverMetaEl = document.getElementById("shadowserverMeta");
const cisaWidgetEl = document.getElementById("cisaWidget");
const cisaStatusEl = document.getElementById("cisaStatus");
const cisaMetaEl = document.getElementById("cisaMeta");
const urlhausWidgetEl = document.getElementById("urlhausWidget");
const urlhausStatusEl = document.getElementById("urlhausStatus");
const urlhausMetaEl = document.getElementById("urlhausMeta");
const openphishWidgetEl = document.getElementById("openphishWidget");
const openphishStatusEl = document.getElementById("openphishStatus");
const openphishMetaEl = document.getElementById("openphishMeta");
const moduleSections = Array.from(document.querySelectorAll("[data-modules]"));
const tabButtons = Array.from(document.querySelectorAll(".tab-btn"));
const tabPanels = Array.from(document.querySelectorAll(".geo-tab"));
const moduleOptionEls = Array.from(moduleEl.options);

let pipelineTimer = null;
let settingsRefreshTimer = null;
let appSettings = null;
let currentPipelineSteps = [];
let currentProfileResults = { results: [] };
let currentImintResult = null;
let currentResultPayload = null;
let currentImintCompare = null;

const MODULE_LABELS = {
  imint: "IMINT",
  geoint: "GEOINT",
  cybint: "CYBINT",
  socmint: "SOCMINT",
  threat_monitoring: "Threat Intel Monitoring",
};

function getModuleLabel(module) {
  if (module === "threat_monitoring") {
    return "Threat Intel Monitoring";
  }
  return MODULE_LABELS[module] || module;
}

const UI_TEXT = {
  es: {
    appTitle: "Menu Multi Inteligencia",
    actionPanelTitle: "Consulta Operativa",
    moduleLabel: "Modulo",
    geoQueryTypeLabel: "Modo GEOINT",
    geoEventTypeLabel: "Tipo de evento",
    cybintQueryTypeLabel: "Modo CYBINT",
    queryLabel: "Consulta",
    recentDaysLabel: "Ultimos dias",
    preferredSourceLabel: "Fuente",
    countryLabel: "Pais (texto/codigo)",
    run: "Procesar Analisis",
    clear: "Limpiar",
    imintToolsTitle: "IMINT Tools",
    imintFileLabel: "Cargar Imagen",
    analyzeImage: "Analizar Imagen",
    socmintToolsTitle: "SOCMINT Tools",
    profileUserLabel: "Buscar Usuario",
    checkProfile: "Verificar Perfiles",
    cybintFocusTitle: "CYBINT Focus",
    pipelineTitle: "Pipeline",
    sourcesTitle: "Fuentes Sugeridas",
    sessionLogTitle: "Bitacora de Sesion",
    exportJson: "Exportar JSON",
    exportCsv: "Exportar CSV",
    resultTitle: "Resultado",
    threatMonitoringTitle: "Threat Intel Monitoring",
    geointWorkspaceTitle: "GEOINT Workspace",
    findingsTitle: "Hallazgos OSINT",
    entityGraphTitle: "Entity Graph",
    creditsTitle: "Creditos",
    creditsText: "Proyecto y direccion: Franco Nahuel Corbisiero.",
    legalPanelTitle: "Guardrails Legales",
    activityTitle: "Actividad",
    legalBadge: "Legal Guardrails",
    guideBadge: "Guia",
    settingsBadge: "Local Settings",
    close: "Cerrar",
    settingsTitle: "Configuracion Local",
    guideTitle: "Guia Operativa",
    guideModuleLabel: "Seccion",
    guidePrev: "Paso anterior",
    guideNext: "Paso siguiente",
    guideStep: "Paso {current}/{total}",
    osintTitle: "Solo fuentes abiertas (OSINT). Sin intrusiones.",
    settingHost: "Host",
    settingPort: "Puerto",
    settingRefresh: "Refresco widgets (seg)",
    settingLanguage: "Idioma",
    settingTheme: "Tema visual",
    settingWorkspace: "Ruta de trabajo",
    settingExport: "Ruta de exportacion",
    settingsNote: "El puerto se aplicara cuando reinicies con `.\\scripts\\run.ps1`.",
    findingsPrev: "Anterior",
    findingsNext: "Siguiente",
    findingsPage: "Pagina {current}/{total}",
    emptyFindings: "Sin hallazgos disponibles para esta consulta.",
    emptyProfile: "Sin resultados de perfil.",
    emptyProfileStart: "Sin busquedas de perfil.",
    emptySession: "Sin eventos registrados en esta sesion.",
    emptySources: "No hay fuentes configuradas para este modulo.",
    loadingSources: "Cargando fuentes...",
    noExecutions: "Sin ejecuciones.",
    processing: "Procesando analisis...",
    imageProcessing: "Procesando imagen...",
    imageDone: "Analisis de imagen completado.",
    idleFilters: "filtros: n/d",
    waitingExecution: "Esperando ejecucion.",
    statusPrefix: "Estado: {status}",
    timePrefix: "Hora: {time}",
    queryPrefix: "Consulta: {query}",
    sourcesPrefix: "Fuentes: {sources}",
    nd: "n/d",
    openSource: "Abrir fuente",
    datePrefix: "Fecha: {date}",
    dateMissing: "Fecha: n/d",
    priorityPrefix: "Prioridad: {label} ({score})",
    apiChecking: "Local API: verificando...",
    apiCheckingTitle: "Comprobando estado del backend local...",
    apiOk: "Local API: OK {time}",
    apiError: "Local API: Error {time}",
    apiDown: "Local API: Down {time}",
    apiChecked: "Ultima verificacion: {time}",
    apiCheckedFail: "Ultima verificacion fallida: {time}",
    sourceLoaded: "Fuentes cargadas para {module}.",
    saveSettingsOk: "Configuracion local actualizada. Puerto objetivo: {port}.",
    saveSettingsError: "Error al guardar configuracion: {message}",
    profileCheckError: "SOCMINT profile-check fallo: {message}",
    analysisFail: "Fallo: {message}",
    imintFail: "Fallo IMINT: {message}",
    filtersLabel: "filtros: {returned}/{total} (old:{old}, nodate:{nodate})",
    realtimeYes: "Realtime: SI",
    realtimeNo: "Realtime: NO",
    map: "Mapa",
    frames: "Frames",
    future: "Futuro",
  },
  en: {
    appTitle: "INTEL Command Console",
    actionPanelTitle: "Operational Query",
    moduleLabel: "Module",
    geoQueryTypeLabel: "GEOINT Mode",
    geoEventTypeLabel: "Event type",
    cybintQueryTypeLabel: "CYBINT Mode",
    queryLabel: "Query",
    recentDaysLabel: "Recent days",
    preferredSourceLabel: "Source",
    countryLabel: "Country (text/code)",
    run: "Process Analysis",
    clear: "Clear",
    imintToolsTitle: "IMINT Tools",
    imintFileLabel: "Upload Image",
    analyzeImage: "Analyze Image",
    socmintToolsTitle: "SOCMINT Tools",
    profileUserLabel: "Search User",
    checkProfile: "Check Profiles",
    cybintFocusTitle: "CYBINT Focus",
    pipelineTitle: "Pipeline",
    sourcesTitle: "Suggested Sources",
    sessionLogTitle: "Session Log",
    exportJson: "Export JSON",
    exportCsv: "Export CSV",
    resultTitle: "Result",
    threatMonitoringTitle: "Threat Intel Monitoring",
    geointWorkspaceTitle: "GEOINT Workspace",
    findingsTitle: "OSINT Findings",
    entityGraphTitle: "Entity Graph",
    creditsTitle: "Credits",
    creditsText: "Project and direction: Franco Nahuel Corbisiero.",
    creditsNote: "Include this credit in installer and future distribution.",
    legalPanelTitle: "Legal Guardrails",
    activityTitle: "Activity",
    legalBadge: "Legal Guardrails",
    guideBadge: "Guide",
    settingsBadge: "Local Settings",
    close: "Close",
    settingsTitle: "Local Settings",
    guideTitle: "Operational Guide",
    guideModuleLabel: "Section",
    guidePrev: "Previous step",
    guideNext: "Next step",
    guideStep: "Step {current}/{total}",
    osintTitle: "Open sources only (OSINT). No intrusion.",
    settingHost: "Host",
    settingPort: "Port",
    settingRefresh: "Widget refresh (sec)",
    settingLanguage: "Language",
    settingTheme: "Visual theme",
    settingWorkspace: "Workspace path",
    settingExport: "Export path",
    settingsNote: "Port will apply after restarting with `.\\scripts\\run.ps1`.",
    findingsPrev: "Previous",
    findingsNext: "Next",
    findingsPage: "Page {current}/{total}",
    emptyFindings: "No findings available for this query.",
    emptyProfile: "No profile results.",
    emptyProfileStart: "No profile searches yet.",
    emptySession: "No events recorded in this session.",
    emptySources: "No sources configured for this module.",
    loadingSources: "Loading sources...",
    noExecutions: "No executions yet.",
    processing: "Processing analysis...",
    imageProcessing: "Processing image...",
    imageDone: "Image analysis completed.",
    idleFilters: "filters: n/a",
    waitingExecution: "Waiting for execution.",
    statusPrefix: "Status: {status}",
    timePrefix: "Time: {time}",
    queryPrefix: "Query: {query}",
    sourcesPrefix: "Sources: {sources}",
    nd: "n/a",
    openSource: "Open source",
    datePrefix: "Date: {date}",
    dateMissing: "Date: n/a",
    priorityPrefix: "Priority: {label} ({score})",
    apiChecking: "Local API: checking...",
    apiCheckingTitle: "Checking local backend status...",
    apiOk: "Local API: OK {time}",
    apiError: "Local API: Error {time}",
    apiDown: "Local API: Down {time}",
    apiChecked: "Last check: {time}",
    apiCheckedFail: "Last failed check: {time}",
    sourceLoaded: "Sources loaded for {module}.",
    saveSettingsOk: "Local settings updated. Target port: {port}.",
    saveSettingsError: "Error saving settings: {message}",
    profileCheckError: "SOCMINT profile-check failed: {message}",
    analysisFail: "Failure: {message}",
    imintFail: "IMINT failure: {message}",
    filtersLabel: "filters: {returned}/{total} (old:{old}, nodate:{nodate})",
    realtimeYes: "Realtime: YES",
    realtimeNo: "Realtime: NO",
    map: "Map",
    frames: "Frames",
    future: "Future",
  },
};

const THEME_TOKENS = {
  intel_blue: {
    "--bg": "#0a0f17",
    "--bg-soft": "#0f1724",
    "--panel": "#131e2d",
    "--panel-edge": "#1f3046",
    "--text": "#e8f1fc",
    "--muted": "#8fa5bd",
    "--accent": "#24d4ad",
    "--accent-2": "#3ea0ff",
    "--danger": "#ff7575",
    "--ok": "#3be7a2",
    "--warn": "#ffbf69",
  },
  cyberpunk: {
    "--bg": "#090312",
    "--bg-soft": "#12071d",
    "--panel": "#170b27",
    "--panel-edge": "#50316d",
    "--text": "#f4eaff",
    "--muted": "#b99cd4",
    "--accent": "#1fffd5",
    "--accent-2": "#ff4fd8",
    "--danger": "#ff6b8a",
    "--ok": "#5dffb3",
    "--warn": "#ffd166",
  },
  tactical_sand: {
    "--bg": "#201713",
    "--bg-soft": "#2b211c",
    "--panel": "#332823",
    "--panel-edge": "#5a463c",
    "--text": "#f4ead9",
    "--muted": "#bba995",
    "--accent": "#e39b52",
    "--accent-2": "#d7c06d",
    "--danger": "#e07a64",
    "--ok": "#7ed6a4",
    "--warn": "#f1c27d",
  },
};

// Fix Leaflet default icon paths for local assets
if (typeof L !== "undefined" && L.Icon && L.Icon.Default) {
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: "/static/vendor/images/marker-icon-2x.png",
    iconUrl: "/static/vendor/images/marker-icon.png",
    shadowUrl: "/static/vendor/images/marker-shadow.png",
  });
}

function getCurrentLanguage() {
  return appSettings?.language === "en" ? "en" : "es";
}

function translate(key, vars = {}) {
  const text = (UI_TEXT[getCurrentLanguage()] || UI_TEXT.es)[key] || UI_TEXT.es[key] || key;
  return text.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ""));
}

function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
}

function applyTheme(theme) {
  const aliases = {
    command: "intel_blue",
    arctic: "intel_blue",
    sand: "tactical_sand",
  };
  const normalized = aliases[theme] || theme;
  const selected = THEME_TOKENS[normalized] ? normalized : "intel_blue";
  const root = document.documentElement;
  document.body.dataset.theme = selected;
  Object.entries(THEME_TOKENS[selected]).forEach(([key, value]) => root.style.setProperty(key, value));
  let themeStyleEl = document.getElementById("dynamicThemeOverrides");
  if (!themeStyleEl) {
    themeStyleEl = document.createElement("style");
    themeStyleEl.id = "dynamicThemeOverrides";
    document.head.appendChild(themeStyleEl);
  }
  const themeCss = {
    intel_blue: "",
    cyberpunk: `
      body {
        background:
          radial-gradient(circle at 82% -10%, rgba(255, 79, 216, 0.18), transparent 28%),
          radial-gradient(circle at 14% 12%, rgba(31, 255, 213, 0.18), transparent 34%),
          linear-gradient(180deg, rgba(10, 3, 19, 0.78), rgba(6, 3, 14, 0.9)),
          var(--bg);
      }
      body::before {
        opacity: 0.38;
        filter: saturate(1.12) contrast(1.08) hue-rotate(-18deg);
      }
      body::after {
        background:
          linear-gradient(180deg, rgba(16, 5, 28, 0.18), rgba(16, 5, 28, 0.44) 42%, rgba(12, 4, 22, 0.76) 100%);
      }
      .panel {
        background: linear-gradient(180deg, rgba(24, 10, 40, 0.96), rgba(15, 8, 28, 0.97));
        box-shadow: 0 16px 34px rgba(255, 79, 216, 0.12);
      }
      .badge, .pill {
        color: #ffd9fb;
        background: rgba(255, 79, 216, 0.12);
        border-color: #5b377b;
      }
      select, textarea, input {
        background: #0d0820;
        color: #f4eaff;
        border-color: #5b377b;
      }
      button.ghost {
        background: #150c2a;
        color: #f1cbff;
        border-color: #6d3d95;
      }
    `,
    tactical_sand: `
      body {
        background:
          radial-gradient(circle at 85% -10%, rgba(227, 155, 82, 0.16), transparent 30%),
          radial-gradient(circle at 10% 10%, rgba(126, 214, 164, 0.12), transparent 36%),
          linear-gradient(180deg, rgba(44, 31, 24, 0.76), rgba(24, 18, 14, 0.88)),
          var(--bg);
      }
      body::before {
        opacity: 0.36;
        filter: saturate(0.92) contrast(1.02) sepia(0.14);
      }
      body::after {
        background:
          linear-gradient(180deg, rgba(38, 27, 20, 0.16), rgba(38, 27, 20, 0.4) 42%, rgba(24, 18, 14, 0.72) 100%);
      }
      .panel {
        background: linear-gradient(180deg, rgba(57, 43, 36, 0.96), rgba(42, 31, 26, 0.97));
      }
      button.ghost {
        background: #402f27;
        color: #ead9c2;
        border-color: #6d5648;
      }
    `,
  };
  themeStyleEl.textContent = themeCss[selected] || "";
}

function applyTranslations() {
  document.documentElement.lang = getCurrentLanguage();
  document.title = "MultiInt Plataforma";
  setText("appTitle", translate("appTitle"));
  setText("actionPanelTitle", translate("actionPanelTitle"));
  setText("moduleLabel", translate("moduleLabel"));
  setText("geoQueryTypeLabel", translate("geoQueryTypeLabel"));
  setText("geoEventTypeLabel", translate("geoEventTypeLabel"));
  setText("cybintQueryTypeLabel", translate("cybintQueryTypeLabel"));
  setText("queryLabel", translate("queryLabel"));
  setText("recentDaysLabel", translate("recentDaysLabel"));
  setText("preferredSourceLabel", translate("preferredSourceLabel"));
  setText("countryLabel", translate("countryLabel"));
  setText("run", translate("run"));
  setText("clear", translate("clear"));
  setText("imintToolsTitle", translate("imintToolsTitle"));
  setText("imintFileLabel", translate("imintFileLabel"));
  setText("analyzeImage", translate("analyzeImage"));
  setText("socmintToolsTitle", translate("socmintToolsTitle"));
  setText("profileUserLabel", translate("profileUserLabel"));
  setText("checkProfile", translate("checkProfile"));
  setText("cybintFocusTitle", translate("cybintFocusTitle"));
  setText("pipelineTitle", translate("pipelineTitle"));
  setText("sourcesTitle", translate("sourcesTitle"));
  setText("sessionLogTitle", translate("sessionLogTitle"));
  setText("exportLogJson", translate("exportJson"));
  setText("exportLogCsv", translate("exportCsv"));
  setText("resultTitle", translate("resultTitle"));
  setText("threatMonitoringTitle", translate("threatMonitoringTitle"));
  setText("geointWorkspaceTitle", translate("geointWorkspaceTitle"));
  setText("findingsTitle", translate("findingsTitle"));
  setText("entityGraphTitle", translate("entityGraphTitle"));
  setText("creditsTitle", translate("creditsTitle"));
  setText("creditsText", translate("creditsText"));
  setText("creditsNote", translate("creditsNote"));
  setText("legalPanelTitle", translate("legalPanelTitle"));
  setText("activityTitle", translate("activityTitle"));
  setText("legalBadge", translate("legalBadge"));
  setText("guideBadge", translate("guideBadge"));
  setText("settingsBadge", translate("settingsBadge"));
  setText("closeGuardrails", translate("close"));
  setText("settingsTitle", translate("settingsTitle"));
  setText("closeSettings", translate("close"));
  setText("saveSettings", getCurrentLanguage() === "en" ? "Save settings" : "Guardar configuracion");
  setText("guideTitle", translate("guideTitle"));
  setText("closeGuide", translate("close"));
  setText("guideModuleLabel", translate("guideModuleLabel"));
  setText("guidePrev", translate("guidePrev"));
  setText("guideNext", translate("guideNext"));
  setText("osintBadge", "OSINT Only");
  if (profileUserEl) profileUserEl.placeholder = getCurrentLanguage() === "en" ? "@user or name" : "@usuario o nombre";
  if (document.getElementById("osintBadge")) document.getElementById("osintBadge").title = translate("osintTitle");

  const labelMap = {
    settingHost: translate("settingHost"),
    settingPort: translate("settingPort"),
    settingRefresh: translate("settingRefresh"),
    settingLanguage: translate("settingLanguage"),
    settingTheme: translate("settingTheme"),
    settingWorkspace: translate("settingWorkspace"),
    settingExport: translate("settingExport"),
  };
  Object.entries(labelMap).forEach(([key, value]) => {
    const label = document.querySelector(`label[for="${key}"]`);
    if (label) label.textContent = value;
  });

  const settingsNoteEl = document.querySelector("#settingsModal .muted");
  if (settingsNoteEl) settingsNoteEl.textContent = translate("settingsNote");
  if (geoEventTypeEl) {
    const optionTexts = {
      all: getCurrentLanguage() === "en" ? "All" : "Todos",
      earthquake: getCurrentLanguage() === "en" ? "Earthquakes" : "Sismos",
      wildfire: getCurrentLanguage() === "en" ? "Wildfires" : "Incendios",
      volcano: getCurrentLanguage() === "en" ? "Volcanoes" : "Volcanes",
      storm: getCurrentLanguage() === "en" ? "Storms / Floods" : "Tormentas / Inundaciones",
    };
    for (const option of geoEventTypeEl.options) {
      option.textContent = optionTexts[option.value] || option.textContent;
    }
  }
  const themeNames = getCurrentLanguage() === "en"
    ? {
        intel_blue: "Intel Blue",
        cyberpunk: "Cyberpunk",
        tactical_sand: "Tactical Sand",
      }
    : {
        intel_blue: "Intel Blue",
        cyberpunk: "Cyberpunk",
        tactical_sand: "Arena Tactica",
      };
  for (const option of settingThemeEl?.options || []) {
    option.textContent = themeNames[option.value] || option.value;
  }
  for (const option of moduleOptionEls) option.textContent = getModuleLabel(option.value);
  const guideGeneral = guideModuleEl?.querySelector('option[value="general"]');
  if (guideGeneral) guideGeneral.textContent = getCurrentLanguage() === "en" ? "General" : "General";
  for (const option of guideModuleEl?.options || []) {
    if (option.value !== "general") option.textContent = getModuleLabel(option.value);
  }
  const tabLabels = { geo_map: translate("map"), geo_frames: translate("frames"), geo_future: translate("future") };
  for (const btn of tabButtons) btn.textContent = tabLabels[btn.dataset.tab] || btn.textContent;
  setText("findingsPrev", translate("findingsPrev"));
  setText("findingsNext", translate("findingsNext"));
  updateQueryExperience();
  renderGuide();
  renderSessionLog();
  renderFindings();
  renderFilterStats();
  renderProfileResults(currentProfileResults);
  renderImintCompare(currentImintCompare);
  renderResultOverview(currentResultPayload);
  if (currentPipelineSteps.length) renderPipeline(currentPipelineSteps);
  if (resultStatusEl?.textContent === "idle") resultSummaryEl.textContent = translate("noExecutions");
  if (!sourcesEl?.children?.length) sourcesEl.innerHTML = `<p class="muted">${translate("loadingSources")}</p>`;
}

function formatBadgeTime(date = new Date()) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function clampRecentDays(value) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return 7;
  return Math.min(30, Math.max(1, Math.trunc(parsed)));
}

function formatIsoForDisplay(value) {
  if (!value) return "n/d";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString();
}

function downloadTextFile(filename, content, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function addActivity(text) {
  const li = document.createElement("li");
  const time = new Date().toLocaleTimeString();
  li.textContent = `[${time}] ${text}`;
  activityEl.prepend(li);
  while (activityEl.children.length > 12) activityEl.removeChild(activityEl.lastChild);
}

async function updateApiBadge() {
  if (!apiBadgeEl) return;
  apiBadgeEl.textContent = translate("apiChecking");
  apiBadgeEl.title = translate("apiCheckingTitle");
  apiBadgeEl.classList.remove("ok", "bad");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3000);
  try {
    const resp = await fetch("/api/health", { signal: controller.signal });
    clearTimeout(timeout);
    if (!resp.ok) throw new Error("API no disponible");
    const data = await resp.json();
    const status = data?.status === "ok";
    const checkedAt = formatBadgeTime();
    apiBadgeEl.textContent = status ? translate("apiOk", { time: checkedAt }) : translate("apiError", { time: checkedAt });
    apiBadgeEl.title = translate("apiChecked", { time: checkedAt });
    apiBadgeEl.classList.add(status ? "ok" : "bad");
  } catch (_) {
    clearTimeout(timeout);
    const checkedAt = formatBadgeTime();
    apiBadgeEl.textContent = translate("apiDown", { time: checkedAt });
    apiBadgeEl.title = translate("apiCheckedFail", { time: checkedAt });
    apiBadgeEl.classList.add("bad");
  }
}

function openGuardrails() {
  window.MultiIntModules?.guideModals?.openGuardrails?.(getGuideModalCtx());
}

function closeGuardrails() {
  window.MultiIntModules?.guideModals?.closeGuardrails?.(getGuideModalCtx());
}

function openSettings() {
  window.MultiIntModules?.settingsUi?.openSettings?.(getSettingsCtx());
}

function closeSettings() {
  window.MultiIntModules?.settingsUi?.closeSettings?.(getSettingsCtx());
}

function getGuideModalCtx() {
  return {
    guardrailsModalEl,
    settingsModalEl,
    guideModalEl,
    guideModuleEl,
    guideContentEl,
    guidePrevEl,
    guideNextEl,
    guideStepInfoEl,
    translate,
    closeSettings,
  };
}

function openGuide() {
  window.MultiIntModules?.guideModals?.openGuide?.(getGuideModalCtx(), moduleEl.value || "general");
}

function closeGuide() {
  window.MultiIntModules?.guideModals?.closeGuide?.(getGuideModalCtx());
}

function renderGuide() {
  window.MultiIntModules?.guideModals?.renderGuide?.(getGuideModalCtx());
}

function getSessionLogCtx() {
  return {
    sessionLogEl,
    translate,
    downloadTextFile,
  };
}

function renderSessionLog() {
  window.MultiIntModules?.sessionLog?.renderSessionLog?.(getSessionLogCtx());
}

function pushSessionLog(entry) {
  window.MultiIntModules?.sessionLog?.pushSessionLog?.(entry, getSessionLogCtx());
}

function exportSessionLogAsJson() {
  window.MultiIntModules?.sessionLog?.exportSessionLogAsJson?.(getSessionLogCtx());
}

function exportSessionLogAsCsv() {
  window.MultiIntModules?.sessionLog?.exportSessionLogAsCsv?.(getSessionLogCtx());
}

function applyEnabledModules(enabledModules) {
  const enabled = new Set(enabledModules || Object.keys(MODULE_LABELS));
  for (const option of moduleOptionEls) {
    option.hidden = !enabled.has(option.value);
  }
  if (!enabled.has(moduleEl.value)) {
    const firstAvailable = moduleOptionEls.find((option) => enabled.has(option.value));
    if (firstAvailable) moduleEl.value = firstAvailable.value;
  }
  applyModuleLayout();
  updateQueryExperience();
}

function getSettingsCtx() {
  return {
    settingsModalEl,
    settingHostEl,
    settingPortEl,
    settingRefreshEl,
    settingLanguageEl,
    settingThemeEl,
    settingWorkspaceEl,
    settingExportEl,
    toggleImintEl,
    toggleGeointEl,
    toggleCybintEl,
    toggleSocmintEl,
    toggleThreatMonitoringEl,
    applyTheme,
    applyEnabledModules,
    applyTranslations,
    updateApiBadge,
    loadThreatWidgets,
    addActivity,
    translate,
    moduleLabels: MODULE_LABELS,
    getAppSettings: () => appSettings,
    setAppSettings: (value) => { appSettings = value; },
    getSettingsRefreshTimer: () => settingsRefreshTimer,
    setSettingsRefreshTimer: (value) => { settingsRefreshTimer = value; },
  };
}

function fillSettingsForm(settings) {
  window.MultiIntModules?.settingsUi?.fillSettingsForm?.(settings, getSettingsCtx());
}

function collectSettingsFromForm() {
  return window.MultiIntModules?.settingsUi?.collectSettingsFromForm?.(getSettingsCtx());
}

function setupRefreshLoop() {
  return window.MultiIntModules?.settingsUi?.setupRefreshLoop?.(getSettingsCtx());
}

async function loadSettings() {
  return window.MultiIntModules?.settingsUi?.loadSettings?.(getSettingsCtx());
}

async function saveSettings() {
  return window.MultiIntModules?.settingsUi?.saveSettings?.(getSettingsCtx());
}

function updateQueryExperience() {
  const module = moduleEl.value;
  const geoMode = geoQueryTypeEl?.value || "auto";
  const geoEventType = geoEventTypeEl?.value || "all";
  const cybintMode = cybintQueryTypeEl?.value || "auto";

  if (module === "geoint") {
    if (geoMode === "coords") {
      queryEl.placeholder = 'Ej: 24°11\'53.8"S 65°17\'08.0"W o -24.1983, -65.2856';
      if (geoQueryHintEl) geoQueryHintEl.textContent = "Usa coordenadas decimales o DMS. El mapa ira directo al punto.";
    } else if (geoMode === "address") {
      queryEl.placeholder = "Ej: Belgrano 1250, San Salvador de Jujuy, Argentina";
      if (geoQueryHintEl) geoQueryHintEl.textContent = "Busca una direccion textual con geocodificacion OpenStreetMap.";
    } else if (geoMode === "place") {
      queryEl.placeholder = "Ej: Cerro de los Siete Colores, Jujuy, Argentina";
      if (geoQueryHintEl) geoQueryHintEl.textContent = "Busca un lugar, ciudad, cerro, barrio o punto de interes.";
    } else if (geoMode === "live") {
      queryEl.placeholder = "Ej: terremotos sudamerica o incendios argentina";
      if (geoQueryHintEl) geoQueryHintEl.textContent = `Usa eventos live GEOINT. Filtro actual: ${geoEventType}. Puedes escribir una region como 'Jujuy' o 'Chile'.`;
    } else {
      queryEl.placeholder = 'Ej: 24°11\'53.8"S 65°17\'08.0"W o San Salvador de Jujuy, Argentina';
      if (geoQueryHintEl) geoQueryHintEl.textContent = "Auto detecta coordenadas, direcciones o nombres de lugar.";
    }
    return;
  }

  if (module === "socmint") {
    queryEl.placeholder = "Ej: #terrorismo narrativa propaganda AR";
  } else if (module === "cybint") {
    if (cybintMode === "ioc") {
      queryEl.placeholder = "Ej: dominio sospechoso, IP, hash o email";
      if (cybintQueryHintEl) cybintQueryHintEl.textContent = "Busqueda centrada en IOC, reputacion tecnica y correlacion.";
    } else if (cybintMode === "exploit") {
      queryEl.placeholder = "Ej: CVE-2025-12345, exploit exchange, rce fortinet";
      if (cybintQueryHintEl) cybintQueryHintEl.textContent = "Busqueda orientada a CVE, explotacion activa, KEV y exposicion.";
    } else if (cybintMode === "malware") {
      queryEl.placeholder = "Ej: malware loader, ransomware, agent tesla";
      if (cybintQueryHintEl) cybintQueryHintEl.textContent = "Busqueda enfocada en familias, muestras y campanas malware.";
    } else {
      queryEl.placeholder = "Ej: dominio sospechoso, CVE, malware o hash";
      if (cybintQueryHintEl) cybintQueryHintEl.textContent = "Auto combina IOC, exploit y malware en una sola vista defensiva.";
    }
  } else if (module === "imint") {
    queryEl.placeholder = "Ej: descripcion de imagen o contexto operativo";
  }
}

function applyModuleLayout() {
  const current = moduleEl.value;
  for (const section of moduleSections) {
    const modules = (section.getAttribute("data-modules") || "")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
    section.hidden = modules.length > 0 && !modules.includes(current);
  }
}

function getGeoCtx() {
  return {
    addActivity,
    mapEl: document.getElementById("geoMap"),
    osmMiniEl,
    usgsMiniEl,
    firmsMiniEl,
    osmLinkEl,
    usgsLinkEl,
    firmsLinkEl,
    tabButtons,
    tabPanels,
  };
}

function activateGeoTab(tabId) {
  window.MultiIntModules?.geointMap?.activateGeoTab?.(tabId, getGeoCtx());
}

for (const btn of tabButtons) {
  btn.addEventListener("click", () => activateGeoTab(btn.dataset.tab));
}

function ensureGeoMap() {
  window.MultiIntModules?.geointMap?.ensureGeoMap?.(getGeoCtx());
}

function ensureMiniMaps() {
  window.MultiIntModules?.geointMap?.ensureMiniMaps?.(getGeoCtx());
}

function refreshMiniMapsSize() {
  window.MultiIntModules?.geointMap?.refreshMiniMapsSize?.();
}

function updateMiniMapCenters(points) {
  window.MultiIntModules?.geointMap?.updateMiniMapCenters?.(points);
}

async function updateUSGSMiniQuakes() {
  return window.MultiIntModules?.geointMap?.updateUSGSMiniQuakes?.(getGeoCtx());
}

function renderSources(sources) {
  sourcesEl.innerHTML = "";
  sourceCountEl.textContent = String(sources.length);
  if (!sources.length) {
    sourcesEl.innerHTML = `<p class="muted">${translate("emptySources")}</p>`;
    return;
  }
  for (const source of sources) {
    const card = document.createElement("article");
    card.className = "source-card";
    card.innerHTML = `
      <h3>${source.name}</h3>
      <p class="meta">${source.category} / ${source.access}</p>
      <p>${source.notes}</p>
      <p class="${source.realtime ? "realtime-true" : "realtime-false"}">${source.realtime ? translate("realtimeYes") : translate("realtimeNo")}</p>
    `;
    sourcesEl.appendChild(card);
  }
}

function renderPipeline(steps) {
  currentPipelineSteps = Array.isArray(steps) ? steps : [];
  pipelineEl.innerHTML = "";
  for (const step of currentPipelineSteps) {
    const item = document.createElement("li");
    item.className = "pipeline-step";
    item.innerHTML = `
      <header><strong>${step.name}</strong><span class="step-status ${step.status}">${step.status}</span></header>
      <p class="step-detail">${step.detail}</p>
    `;
    pipelineEl.appendChild(item);
  }
}

function startPipelineAnimation() {
  const stages = [
    { name: "Ingesta", status: "running", detail: getCurrentLanguage() === "en" ? "Receiving input data." : "Recibiendo datos de entrada." },
    { name: "Normalizacion", status: "pending", detail: getCurrentLanguage() === "en" ? "Standardizing entities." : "Estandarizando entidades." },
    { name: "Correlacion", status: "pending", detail: getCurrentLanguage() === "en" ? "Looking for relationships." : "Buscando relaciones." },
    { name: "Scoring", status: "pending", detail: getCurrentLanguage() === "en" ? "Prioritizing findings." : "Priorizando hallazgos." },
    { name: "Reporte", status: "pending", detail: getCurrentLanguage() === "en" ? "Generating analytic output." : "Generando salida analitica." },
  ];
  let idx = 0;
  pipelineStateEl.textContent = "running";
  renderPipeline(stages);
  if (pipelineTimer) clearInterval(pipelineTimer);
  pipelineTimer = setInterval(() => {
    if (idx >= stages.length - 1) return;
    stages[idx].status = "completed";
    idx += 1;
    stages[idx].status = "running";
    renderPipeline(stages);
  }, 400);
}

function stopPipelineAnimation() {
  if (pipelineTimer) {
    clearInterval(pipelineTimer);
    pipelineTimer = null;
  }
}

function updateGeoMarkers(points) {
  window.MultiIntModules?.geointMap?.updateGeoMarkers?.(points);
}

function updateGeoFrames(points) {
  window.MultiIntModules?.geointMap?.updateGeoFrames?.(points, getGeoCtx());
}

function renderGraph(entities, links) {
  if (!graphViewEl) return;
  graphViewEl.innerHTML = "";
  if (!entities.length) return;
  const cx = 260;
  const cy = 130;
  const radius = 88;
  const pos = {};
  entities.forEach((e, i) => {
    if (i === 0) {
      pos[e.id] = { x: cx, y: cy };
      return;
    }
    const a = (i / Math.max(entities.length - 1, 1)) * Math.PI * 2;
    pos[e.id] = { x: cx + Math.cos(a) * radius, y: cy + Math.sin(a) * radius };
  });
  for (const link of links) {
    const s = pos[link.source];
    const t = pos[link.target];
    if (!s || !t) continue;
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", s.x);
    line.setAttribute("y1", s.y);
    line.setAttribute("x2", t.x);
    line.setAttribute("y2", t.y);
    line.setAttribute("stroke", "#3b638b");
    line.setAttribute("stroke-width", "1.4");
    graphViewEl.appendChild(line);
  }
  for (const e of entities) {
    const p = pos[e.id];
    if (!p) continue;
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    const c = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    c.setAttribute("cx", p.x);
    c.setAttribute("cy", p.y);
    c.setAttribute("r", e.entity_type === "query" ? "18" : "13");
    c.setAttribute("fill", e.entity_type === "query" ? "#24d4ad" : "#2e77c5");
    t.setAttribute("x", p.x);
    t.setAttribute("y", p.y + 30);
    t.setAttribute("text-anchor", "middle");
    t.setAttribute("fill", "#d7e9ff");
    t.setAttribute("font-size", "11");
    t.textContent = e.label.slice(0, 18);
    g.append(c, t);
    graphViewEl.appendChild(g);
  }
}

function renderFindings(findings) {
  window.MultiIntModules?.findingsView?.renderFindings?.(findings, getFindingsCtx());
}

function renderProfileResults(payload) {
  if (!profileResultsEl) return;
  currentProfileResults = payload || { results: [] };
  profileResultsEl.innerHTML = "";
  const results = currentProfileResults?.results || [];
  if (!results.length) {
    profileResultsEl.innerHTML = `<p class="muted">${translate("emptyProfile")}</p>`;
    return;
  }
  for (const r of results) {
    const item = document.createElement("article");
    item.className = "finding-item";
    item.innerHTML = `
      <h3>${r.platform}</h3>
      <p>${translate("statusPrefix", { status: `${r.status}${r.http_code ? ` (HTTP ${r.http_code})` : ""}` })}</p>
      <a href="${r.url}" target="_blank" rel="noopener noreferrer">${r.url}</a>
    `;
    profileResultsEl.appendChild(item);
  }
}

function renderImintOverview(payload) {
  currentImintResult = payload || null;
  window.MultiIntModules?.imintView?.renderImintOverview?.(payload, {
    currentLanguage: getCurrentLanguage,
    translate,
    imintOverviewEl,
    imintStatusEl,
  });
}

function updateImintPreview(fileInputEl, previewEl) {
  window.MultiIntModules?.imintView?.updateImintPreview?.(fileInputEl, previewEl);
}

function renderImintCompare(payload) {
  currentImintCompare = payload || null;
  window.MultiIntModules?.imintView?.renderImintCompare?.(payload, {
    currentLanguage: getCurrentLanguage,
    translate,
    imintCompareOverviewEl,
    imintCompareStatusEl,
  });
}

function renderResultOverview(data) {
  currentResultPayload = data || null;
  window.MultiIntModules?.resultView?.renderResultOverview?.(data, {
    currentLanguage: getCurrentLanguage,
    translate,
    getModuleLabel,
    moduleEl,
    resultVisualEl,
  });
}

function getFindingsCtx() {
  return {
    findingsEl,
    findingsPrevEl,
    findingsNextEl,
    findingsPageInfoEl,
    filterStatsEl,
    translate,
  };
}

function renderFilterStats(stats) {
  window.MultiIntModules?.findingsView?.renderFilterStats?.(stats, getFindingsCtx());
}

async function loadThreatWidgets() {
  return window.MultiIntModules?.threatWidgets?.loadThreatWidgets?.({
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
  });
}

async function loadSources() {
  const module = moduleEl.value;
  try {
    const resp = await fetch(`/api/intel/sources?module=${encodeURIComponent(module)}`);
    if (!resp.ok) throw new Error("No se pudieron cargar fuentes");
    const data = await resp.json();
    renderSources(data.sources || []);
    addActivity(translate("sourceLoaded", { module: module.toUpperCase() }));
  } catch (error) {
    sourcesEl.innerHTML = `<p class="muted">${error.message}</p>`;
    sourceCountEl.textContent = "0";
  }
}

moduleEl.addEventListener("change", async () => {
  applyModuleLayout();
  updateQueryExperience();
  await loadSources();
  await loadThreatWidgets();
  updateApiBadge();
  if (moduleEl.value === "geoint") {
    ensureGeoMap();
    setTimeout(() => window.MultiIntModules?.geointMap?.invalidateGeoMap?.(), 300);
  }
});

geoQueryTypeEl?.addEventListener("change", updateQueryExperience);
geoEventTypeEl?.addEventListener("change", updateQueryExperience);
cybintQueryTypeEl?.addEventListener("change", updateQueryExperience);
recentDaysEl?.addEventListener("change", () => {
  recentDaysEl.value = String(clampRecentDays(recentDaysEl.value));
});
imintFileEl?.addEventListener("change", () => updateImintPreview(imintFileEl, imintPreviewPrimaryEl));
imintCompareFileEl?.addEventListener("change", () => updateImintPreview(imintCompareFileEl, imintPreviewSecondaryEl));

clearBtn.addEventListener("click", () => {
  stopPipelineAnimation();
  queryEl.value = "";
  resultStatusEl.textContent = "idle";
  pipelineStateEl.textContent = "idle";
  resultSummaryEl.textContent = translate("noExecutions");
  resultSummaryEl.classList.add("muted");
  resultJsonEl.textContent = "{}";
  renderResultOverview(null);
  if (recentDaysEl) recentDaysEl.value = "7";
  if (preferredSourceEl) preferredSourceEl.value = "";
  if (countryEl) countryEl.value = "";
  if (imintFileEl) imintFileEl.value = "";
  if (imintCompareFileEl) imintCompareFileEl.value = "";
  updateImintPreview(imintFileEl, imintPreviewPrimaryEl);
  updateImintPreview(imintCompareFileEl, imintPreviewSecondaryEl);
  renderImintOverview(null);
  renderImintCompare(null);
  if (profileUserEl) profileUserEl.value = "";
  renderPipeline([
    { name: "Ingesta", status: "pending", detail: translate("waitingExecution") },
    { name: "Normalizacion", status: "pending", detail: translate("waitingExecution") },
    { name: "Correlacion", status: "pending", detail: translate("waitingExecution") },
    { name: "Scoring", status: "pending", detail: translate("waitingExecution") },
    { name: "Reporte", status: "pending", detail: translate("waitingExecution") },
  ]);
  renderGraph([], []);
  updateGeoMarkers([]);
  updateGeoFrames([]);
  renderFindings([]);
  renderFilterStats(null);
  renderProfileResults({ results: [] });
});

analyzeImageBtn?.addEventListener("click", async () => {
  const file = imintFileEl?.files?.[0];
  if (!file) return;
  const form = new FormData();
  form.append("file", file);
  analyzeImageBtn.disabled = true;
  resultStatusEl.textContent = "running";
  resultSummaryEl.textContent = translate("imageProcessing");
  startPipelineAnimation();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const resp = await fetch("/api/intel/imint/upload", { method: "POST", body: form, signal: controller.signal });
    clearTimeout(timeout);
    if (!resp.ok) throw new Error(await resp.text());
    const data = await resp.json();
    stopPipelineAnimation();
    renderPipeline(Array.isArray(data.pipeline_steps) ? data.pipeline_steps : []);
    pipelineStateEl.textContent = data.status || "accepted";
    resultStatusEl.textContent = data.status || "accepted";
    resultSummaryEl.textContent = data.summary || translate("imageDone");
    resultJsonEl.textContent = JSON.stringify(data, null, 2);
    renderResultOverview(data);
    renderImintOverview(data);
    pushSessionLog({
      time: formatIsoForDisplay(new Date().toISOString()),
      module_label: getModuleLabel("imint"),
      query: file.name,
      sources: ["Procesamiento local", "OCR opcional"],
    });
  } catch (error) {
    clearTimeout(timeout);
    stopPipelineAnimation();
    resultStatusEl.textContent = "error";
    resultSummaryEl.textContent = translate("imintFail", {
      message: error.name === "AbortError"
        ? (getCurrentLanguage() === "en" ? "processing timeout after 20s" : "timeout de procesamiento tras 20s")
        : error.message,
    });
  } finally {
    analyzeImageBtn.disabled = false;
  }
});

compareImageBtn?.addEventListener("click", async () => {
  const primary = imintFileEl?.files?.[0];
  const secondary = imintCompareFileEl?.files?.[0];
  if (!primary || !secondary) return;
  const form = new FormData();
  form.append("primary", primary);
  form.append("secondary", secondary);
  compareImageBtn.disabled = true;
  resultStatusEl.textContent = "running";
  resultSummaryEl.textContent = getCurrentLanguage() === "en" ? "Comparing images..." : "Comparando imagenes...";
  startPipelineAnimation();
  try {
    const resp = await fetch("/api/intel/imint/compare", { method: "POST", body: form });
    if (!resp.ok) throw new Error(await resp.text());
    const data = await resp.json();
    stopPipelineAnimation();
    renderPipeline(Array.isArray(data.pipeline_steps) ? data.pipeline_steps : []);
    pipelineStateEl.textContent = data.status || "accepted";
    resultStatusEl.textContent = data.status || "accepted";
    resultSummaryEl.textContent = data.summary || (getCurrentLanguage() === "en" ? "Image comparison completed." : "Comparacion de imagenes completada.");
    resultJsonEl.textContent = JSON.stringify(data, null, 2);
    renderResultOverview(data);
    renderImintCompare(data);
    if (data.primary) renderImintOverview(data.primary);
  } catch (error) {
    stopPipelineAnimation();
    resultStatusEl.textContent = "error";
    resultSummaryEl.textContent = translate("analysisFail", { message: error.message });
  } finally {
    compareImageBtn.disabled = false;
  }
});

checkProfileBtn?.addEventListener("click", async () => {
  const user = (profileUserEl?.value || "").trim();
  if (!user) return;
  try {
    const resp = await fetch(`/api/intel/socmint/profile-check?username=${encodeURIComponent(user)}`);
    if (!resp.ok) throw new Error(await resp.text());
    const data = await resp.json();
    renderProfileResults(data);
    pushSessionLog({
      time: formatIsoForDisplay(new Date().toISOString()),
      module_label: getModuleLabel("socmint"),
      query: `Perfil: ${user}`,
      sources: ["X", "Facebook", "Instagram", "Threads", "TikTok", "GitHub", "GitLab", "Reddit", "YouTube", "Medium", "Pinterest", "Telegram", "Google Search"],
    });
  } catch (error) {
    addActivity(translate("profileCheckError", { message: error.message }));
  }
});

runBtn.addEventListener("click", async () => {
  const payload = {
    module: moduleEl.value,
    query: queryEl.value.trim(),
    query_type: null,
    event_type: null,
    recent_days: null,
    source: null,
    country: null,
  };
  if (payload.module === "geoint") {
    payload.query_type = geoQueryTypeEl?.value || "auto";
    payload.event_type = geoEventTypeEl?.value || "all";
  } else if (payload.module === "cybint") {
    payload.query_type = cybintQueryTypeEl?.value || "auto";
  }
  if (["socmint", "cybint"].includes(payload.module)) {
    payload.recent_days = clampRecentDays(recentDaysEl?.value || 7);
    if (recentDaysEl) recentDaysEl.value = String(payload.recent_days);
    payload.source = preferredSourceEl?.value || null;
    payload.country = (countryEl?.value || "").trim() || null;
  }
  if (!payload.query) return;
  resultStatusEl.textContent = "running";
  resultSummaryEl.textContent = translate("processing");
  resultJsonEl.textContent = "{}";
  renderResultOverview(null);
  startPipelineAnimation();
  try {
    const resp = await fetch("/api/intel/process", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!resp.ok) throw new Error(await resp.text());
    const data = await resp.json();
    stopPipelineAnimation();
    resultStatusEl.textContent = data.status || "ok";
    pipelineStateEl.textContent = data.status || "ok";
    resultSummaryEl.textContent = data.summary || "Analisis completado.";
    resultJsonEl.textContent = JSON.stringify(data, null, 2);
    renderResultOverview(data);
    renderPipeline(Array.isArray(data.pipeline_steps) ? data.pipeline_steps : []);
    renderGraph(Array.isArray(data.entities) ? data.entities : [], Array.isArray(data.links) ? data.links : []);
    const points = Array.isArray(data.geo_points) ? data.geo_points : [];
    ensureGeoMap();
    ensureMiniMaps();
    updateGeoMarkers(points);
    updateMiniMapCenters(points);
    updateGeoFrames(points);
    renderFindings(Array.isArray(data.findings) ? data.findings : []);
    renderFilterStats(data.filter_stats || null);
    if (Array.isArray(data.recommended_sources)) renderSources(data.recommended_sources);
    if (Array.isArray(data.warnings) && data.warnings.length) {
      for (const warning of data.warnings.slice(0, 3)) {
        addActivity(`Fuente con incidencia: ${warning}`);
      }
    }
    updateUSGSMiniQuakes();
    pushSessionLog({
      time: formatIsoForDisplay(new Date().toISOString()),
      module_label: getModuleLabel(payload.module),
      query: payload.query,
      sources: Array.isArray(data.recommended_sources) ? data.recommended_sources.map((source) => source.name) : [],
    });
  } catch (error) {
    stopPipelineAnimation();
    resultStatusEl.textContent = "error";
    pipelineStateEl.textContent = "error";
    resultSummaryEl.textContent = translate("analysisFail", { message: error.message });
  }
});

renderPipeline([
  { name: "Ingesta", status: "pending", detail: translate("waitingExecution") },
  { name: "Normalizacion", status: "pending", detail: translate("waitingExecution") },
  { name: "Correlacion", status: "pending", detail: translate("waitingExecution") },
  { name: "Scoring", status: "pending", detail: translate("waitingExecution") },
  { name: "Reporte", status: "pending", detail: translate("waitingExecution") },
]);
activateGeoTab("geo_map");
applyModuleLayout();
applyTranslations();
updateQueryExperience();
renderGraph([], []);
renderFindings([]);
renderFilterStats(null);
renderResultOverview(null);
profileResultsEl.innerHTML = `<p class="muted">${translate("emptyProfileStart")}</p>`;
renderImintOverview(null);
renderSessionLog();
loadSettings().then(async () => {
  await loadSources();
  if (moduleEl.value === "geoint") {
    ensureGeoMap();
  }
  await loadThreatWidgets();
  updateApiBadge();
});
window.addEventListener("load", () => {
  if (moduleEl.value === "geoint") {
    ensureGeoMap();
    setTimeout(() => window.MultiIntModules?.geointMap?.invalidateGeoMap?.(), 400);
  }
});
window.addEventListener("resize", () => {
  window.MultiIntModules?.geointMap?.invalidateGeoMap?.();
  refreshMiniMapsSize();
});

apiBadgeEl?.addEventListener("click", updateApiBadge);
settingsBadgeEl?.addEventListener("click", openSettings);
guideBadgeEl?.addEventListener("click", () => {
  openGuide();
});
legalBadgeEl?.addEventListener("click", openGuardrails);
closeGuardrailsEl?.addEventListener("click", closeGuardrails);
closeSettingsEl?.addEventListener("click", closeSettings);
closeGuideEl?.addEventListener("click", closeGuide);
saveSettingsEl?.addEventListener("click", saveSettings);
exportLogJsonEl?.addEventListener("click", exportSessionLogAsJson);
exportLogCsvEl?.addEventListener("click", exportSessionLogAsCsv);
settingLanguageEl?.addEventListener("change", () => {
  appSettings = { ...(appSettings || {}), language: settingLanguageEl.value || "es" };
  applyTranslations();
  updateApiBadge();
});
settingThemeEl?.addEventListener("change", () => {
  applyTheme(settingThemeEl.value || "intel_blue");
});
guideModuleEl?.addEventListener("change", () => {
  window.MultiIntModules?.guideModals?.resetGuideForSection?.(getGuideModalCtx());
});
guidePrevEl?.addEventListener("click", () => {
  window.MultiIntModules?.guideModals?.prevGuideStep?.(getGuideModalCtx());
});
guideNextEl?.addEventListener("click", () => {
  window.MultiIntModules?.guideModals?.nextGuideStep?.(getGuideModalCtx());
});
findingsPrevEl?.addEventListener("click", () => {
  window.MultiIntModules?.findingsView?.prevPage?.(getFindingsCtx());
});
findingsNextEl?.addEventListener("click", () => {
  window.MultiIntModules?.findingsView?.nextPage?.(getFindingsCtx());
});
guardrailsModalEl?.addEventListener("click", (event) => {
  window.MultiIntModules?.guideModals?.handleModalBackdropClick?.(getGuideModalCtx(), event);
});
settingsModalEl?.addEventListener("click", (event) => {
  window.MultiIntModules?.guideModals?.handleModalBackdropClick?.(getGuideModalCtx(), event);
});
guideModalEl?.addEventListener("click", (event) => {
  window.MultiIntModules?.guideModals?.handleModalBackdropClick?.(getGuideModalCtx(), event);
});
window.addEventListener("keydown", (event) => {
  window.MultiIntModules?.guideModals?.handleEscape?.(getGuideModalCtx(), event);
});
