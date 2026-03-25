(function () {
  window.MultiIntModules = window.MultiIntModules || {};

  function renderImintOverview(payload, ctx) {
    const {
      currentLanguage,
      translate,
      imintOverviewEl,
      imintStatusEl,
    } = ctx;

    if (!imintOverviewEl || !imintStatusEl) return;
    imintOverviewEl.innerHTML = "";
    if (!payload) {
      imintStatusEl.textContent = "idle";
      imintOverviewEl.innerHTML = `<p class="muted">${currentLanguage() === "en" ? "No image analysis yet." : "Sin analisis de imagen."}</p>`;
      return;
    }

    imintStatusEl.textContent = payload.status || "accepted";
    const metadata = payload.metadata || {};
    const analysis = payload.analysis || {};
    const gps = payload.gps || {};
    const exif = payload.exif || {};
    const hashes = payload.hashes || {};
    const sceneLabels = Array.isArray(payload.scene_labels) ? payload.scene_labels : [];
    const objectCues = Array.isArray(payload.object_cues) ? payload.object_cues : [];
    const keywords = Array.isArray(payload.detected_keywords) ? payload.detected_keywords : [];
    const analystNotes = Array.isArray(payload.analyst_notes) ? payload.analyst_notes : [];

    const metaCard = document.createElement("article");
    metaCard.className = "imint-card";
    metaCard.innerHTML = `
      <h3>${currentLanguage() === "en" ? "Metadata" : "Metadatos"}</h3>
      <p>${currentLanguage() === "en" ? "Format" : "Formato"}: ${metadata.format || translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Dimensions" : "Dimensiones"}: ${metadata.width || "?"} x ${metadata.height || "?"}</p>
      <p>MP: ${metadata.megapixels ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Aspect ratio" : "Relacion de aspecto"}: ${metadata.aspect_ratio ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Orientation" : "Orientacion"}: ${analysis.orientation_hint || translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Brightness" : "Brillo"}: ${analysis.brightness ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Contrast" : "Contraste"}: ${analysis.contrast_estimate ?? translate("nd")}</p>
    `;

    const sceneCard = document.createElement("article");
    sceneCard.className = "imint-card";
    sceneCard.innerHTML = `<h3>${currentLanguage() === "en" ? "Scene and cues" : "Escena y senales"}</h3>`;
    const sceneRow = document.createElement("div");
    sceneRow.className = "imint-chip-row";
    for (const item of [...sceneLabels, ...objectCues]) {
      const chip = document.createElement("span");
      chip.className = "imint-chip";
      chip.textContent = `${item.label} (${item.confidence})`;
      sceneRow.appendChild(chip);
    }
    sceneCard.appendChild(sceneRow);

    const gpsCard = document.createElement("article");
    gpsCard.className = "imint-card";
    gpsCard.innerHTML = `<h3>${currentLanguage() === "en" ? "EXIF and GPS" : "EXIF y GPS"}</h3>`;
    if (gps.lat != null && gps.lon != null) {
      gpsCard.innerHTML += `
        <p>Lat: ${gps.lat}</p>
        <p>Lon: ${gps.lon}</p>
        <p><a class="map-link" href="https://www.openstreetmap.org/?mlat=${gps.lat}&mlon=${gps.lon}#map=15/${gps.lat}/${gps.lon}" target="_blank" rel="noopener noreferrer">OpenStreetMap</a></p>
      `;
    } else {
      gpsCard.innerHTML += `<p>${currentLanguage() === "en" ? "No GPS EXIF detected." : "No se detecto GPS EXIF."}</p>`;
    }
    const exifPairs = Object.entries(exif).filter(([key]) => key !== "GPSInfo").slice(0, 5);
    for (const [key, value] of exifPairs) {
      gpsCard.innerHTML += `<p>${key}: ${value}</p>`;
    }

    const hashCard = document.createElement("article");
    hashCard.className = "imint-card";
    hashCard.innerHTML = `
      <h3>${currentLanguage() === "en" ? "Integrity and fingerprints" : "Integridad y huellas"}</h3>
      <p>MD5: ${hashes.md5 || translate("nd")}</p>
      <p>SHA1: ${hashes.sha1 || translate("nd")}</p>
      <p>SHA256: ${hashes.sha256 || translate("nd")}</p>
      <p>dHash: ${analysis.difference_hash || translate("nd")}</p>
    `;

    const qualityCard = document.createElement("article");
    qualityCard.className = "imint-card";
    qualityCard.innerHTML = `
      <h3>${currentLanguage() === "en" ? "Quality and visual metrics" : "Calidad y metricas visuales"}</h3>
      <p>${currentLanguage() === "en" ? "Edge density" : "Densidad de bordes"}: ${analysis.edge_density ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Saturation" : "Saturacion"}: ${analysis.saturation_estimate ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Dominant channel" : "Canal dominante"}: ${analysis.dominant_channel || translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Entropy hint" : "Pista de entropia"}: ${analysis.entropy_hint ?? translate("nd")}</p>
    `;
    if (analysis.channel_means && Object.keys(analysis.channel_means).length) {
      qualityCard.innerHTML += `<p>RGB: R ${analysis.channel_means.red} / G ${analysis.channel_means.green} / B ${analysis.channel_means.blue}</p>`;
    }

    const ocrCard = document.createElement("article");
    ocrCard.className = "imint-card";
    ocrCard.innerHTML = `
      <h3>${currentLanguage() === "en" ? "OCR and text" : "OCR y texto"}</h3>
      <p>${currentLanguage() === "en" ? "OCR status" : "Estado OCR"}: ${payload.ocr_status || translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Detected lines" : "Lineas detectadas"}: ${payload.text_line_count ?? 0}</p>
    `;
    if (keywords.length) {
      const keyRow = document.createElement("div");
      keyRow.className = "imint-chip-row";
      for (const kw of keywords) {
        const chip = document.createElement("span");
        chip.className = "imint-chip";
        chip.textContent = kw;
        keyRow.appendChild(chip);
      }
      ocrCard.appendChild(keyRow);
    }
    const ocrPreview = document.createElement("div");
    ocrPreview.className = "imint-ocr";
    ocrPreview.textContent = payload.ocr_text || (currentLanguage() === "en" ? "No OCR text extracted." : "No se extrajo texto OCR.");
    ocrCard.appendChild(ocrPreview);

    const notesCard = document.createElement("article");
    notesCard.className = "imint-card";
    notesCard.innerHTML = `<h3>${currentLanguage() === "en" ? "Analyst notes" : "Notas para analista"}</h3>`;
    const notesList = document.createElement("ul");
    for (const note of analystNotes) {
      const li = document.createElement("li");
      li.textContent = note;
      notesList.appendChild(li);
    }
    if (!analystNotes.length) {
      const li = document.createElement("li");
      li.textContent = currentLanguage() === "en" ? "No additional notes." : "Sin notas adicionales.";
      notesList.appendChild(li);
    }
    notesCard.appendChild(notesList);

    imintOverviewEl.append(metaCard, sceneCard, gpsCard, hashCard, qualityCard, ocrCard, notesCard);
  }

  function updateImintPreview(fileInputEl, previewEl) {
    if (!previewEl) return;
    const file = fileInputEl?.files?.[0];
    if (!file) {
      previewEl.removeAttribute("src");
      previewEl.style.display = "none";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      previewEl.src = String(reader.result || "");
      previewEl.style.display = "block";
    };
    reader.readAsDataURL(file);
  }

  function renderImintCompare(payload, ctx) {
    const {
      currentLanguage,
      translate,
      imintCompareOverviewEl,
      imintCompareStatusEl,
    } = ctx;

    if (!imintCompareOverviewEl || !imintCompareStatusEl) return;
    imintCompareOverviewEl.innerHTML = "";
    if (!payload) {
      imintCompareStatusEl.textContent = "idle";
      imintCompareOverviewEl.innerHTML = `<p class="muted">${currentLanguage() === "en" ? "No comparison loaded." : "Sin comparacion cargada."}</p>`;
      return;
    }
    imintCompareStatusEl.textContent = payload.status || "accepted";
    const comparison = payload.comparison || {};
    const card = document.createElement("article");
    card.className = "imint-card";
    card.innerHTML = `
      <h3>${currentLanguage() === "en" ? "Similarity" : "Similitud"}</h3>
      <p>Score: ${comparison.similarity_score ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "dHash distance" : "Distancia dHash"}: ${comparison.difference_hash_distance ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Width delta" : "Delta ancho"}: ${comparison.width_delta ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Height delta" : "Delta alto"}: ${comparison.height_delta ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Brightness delta" : "Delta brillo"}: ${comparison.brightness_delta ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Contrast delta" : "Delta contraste"}: ${comparison.contrast_delta ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Saturation delta" : "Delta saturacion"}: ${comparison.saturation_delta ?? translate("nd")}</p>
      <p>${currentLanguage() === "en" ? "Entropy delta" : "Delta entropia"}: ${comparison.entropy_delta ?? translate("nd")}</p>
    `;
    const shared = document.createElement("article");
    shared.className = "imint-card";
    shared.innerHTML = `<h3>${currentLanguage() === "en" ? "Shared scene labels" : "Etiquetas compartidas"}</h3>`;
    const row = document.createElement("div");
    row.className = "imint-chip-row";
    for (const label of comparison.shared_scene_labels || []) {
      const chip = document.createElement("span");
      chip.className = "imint-chip";
      chip.textContent = label;
      row.appendChild(chip);
    }
    if (!row.children.length) {
      const p = document.createElement("p");
      p.textContent = currentLanguage() === "en" ? "No shared labels." : "Sin etiquetas compartidas.";
      shared.appendChild(p);
    } else {
      shared.appendChild(row);
    }
    const notes = document.createElement("article");
    notes.className = "imint-card";
    notes.innerHTML = `<h3>${currentLanguage() === "en" ? "Comparison notes" : "Notas de comparacion"}</h3>`;
    const list = document.createElement("ul");
    for (const note of comparison.notes || []) {
      const li = document.createElement("li");
      li.textContent = note;
      list.appendChild(li);
    }
    if (!list.children.length) {
      const li = document.createElement("li");
      li.textContent = currentLanguage() === "en" ? "No comparison notes." : "Sin notas de comparacion.";
      list.appendChild(li);
    }
    notes.appendChild(list);
    imintCompareOverviewEl.append(card, shared, notes);
  }

  window.MultiIntModules.imintView = {
    renderImintOverview,
    updateImintPreview,
    renderImintCompare,
  };
})();
