(function () {
  window.MultiIntModules = window.MultiIntModules || {};

  const FINDINGS_PAGE_SIZE = 4;
  let currentFindings = [];
  let currentFindingsPage = 1;
  let currentFilterStats = null;

  function renderFilterStats(stats, ctx) {
    const { filterStatsEl, translate } = ctx;
    if (!filterStatsEl) return;
    if (typeof stats !== "undefined") currentFilterStats = stats;
    if (!currentFilterStats) {
      filterStatsEl.textContent = translate("idleFilters");
      return;
    }
    filterStatsEl.textContent = translate("filtersLabel", {
      returned: currentFilterStats.returned,
      total: currentFilterStats.total_fetched,
      old: currentFilterStats.discarded_old_date,
      nodate: currentFilterStats.discarded_missing_date,
    });
  }

  function renderFindings(findings, ctx) {
    const {
      findingsEl,
      findingsPrevEl,
      findingsNextEl,
      findingsPageInfoEl,
      translate,
    } = ctx;
    if (!findingsEl) return;
    if (typeof findings !== "undefined") currentFindings = Array.isArray(findings) ? findings : [];
    const totalPages = Math.max(1, Math.ceil(currentFindings.length / FINDINGS_PAGE_SIZE));
    currentFindingsPage = Math.min(currentFindingsPage, totalPages);
    currentFindingsPage = Math.max(1, currentFindingsPage);
    findingsEl.innerHTML = "";
    if (!currentFindings.length) {
      findingsEl.innerHTML = `<p class="muted">${translate("emptyFindings")}</p>`;
      if (findingsPageInfoEl) findingsPageInfoEl.textContent = translate("findingsPage", { current: 0, total: 0 });
      if (findingsPrevEl) findingsPrevEl.disabled = true;
      if (findingsNextEl) findingsNextEl.disabled = true;
      return;
    }
    const start = (currentFindingsPage - 1) * FINDINGS_PAGE_SIZE;
    const pageItems = currentFindings.slice(start, start + FINDINGS_PAGE_SIZE);
    for (const finding of pageItems) {
      const item = document.createElement("article");
      item.className = "finding-item";
      const severityBadge = finding.severity
        ? `<span class="severity-badge severity-${String(finding.severity).toLowerCase()}">${String(finding.severity).toUpperCase()}</span>`
        : "";
      item.innerHTML = `
        <h3>${finding.source}: ${finding.title} ${severityBadge}</h3>
        <p>${translate("priorityPrefix", { label: finding.priority_label || translate("nd"), score: finding.priority_score ?? "0" })}</p>
        <p>${finding.snippet || ""}</p>
        <p>${finding.published_at ? translate("datePrefix", { date: finding.published_at }) : translate("dateMissing")}</p>
        <a href="${finding.url || "#"}" target="_blank" rel="noopener noreferrer">${translate("openSource")}</a>
      `;
      findingsEl.appendChild(item);
    }
    if (findingsPageInfoEl) findingsPageInfoEl.textContent = translate("findingsPage", { current: currentFindingsPage, total: totalPages });
    if (findingsPrevEl) findingsPrevEl.disabled = currentFindingsPage <= 1;
    if (findingsNextEl) findingsNextEl.disabled = currentFindingsPage >= totalPages;
  }

  function prevPage(ctx) {
    if (currentFindingsPage > 1) {
      currentFindingsPage -= 1;
      renderFindings(undefined, ctx);
    }
  }

  function nextPage(ctx) {
    const totalPages = Math.max(1, Math.ceil(currentFindings.length / FINDINGS_PAGE_SIZE));
    if (currentFindingsPage < totalPages) {
      currentFindingsPage += 1;
      renderFindings(undefined, ctx);
    }
  }

  function reset(ctx) {
    currentFindings = [];
    currentFindingsPage = 1;
    currentFilterStats = null;
    renderFindings(undefined, ctx);
    renderFilterStats(undefined, ctx);
  }

  function setPage(page, ctx) {
    currentFindingsPage = Math.max(1, Number(page || 1));
    renderFindings(undefined, ctx);
  }

  window.MultiIntModules.findingsView = {
    renderFindings,
    renderFilterStats,
    prevPage,
    nextPage,
    reset,
    setPage,
  };
})();
