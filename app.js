/**
 * RootX Agricultural Intelligence Platform
 * Client-side State Manager & Screen Router
 *
 * Coordinates multi-role portals (Farmer & Field Officer), live rover telemetry,
 * real-time rhizosphere risk visualization, and localized multilingual interactions.
 */

const AppState = {
  currentRole: null, // "farmer" | "officer" | null
  activeScreen: null,
  activeSurvey: null,
  isScanning: false,
  selectedPlant: null
};

const AppRouter = (() => {
  function init() {
    // 1. Initialize Internationalization & Voice Assistant
    I18n.init();
    VoiceAssistant.init();

    // 2. Main Entry: Always start directly on the Role Selection / Main Portal Page
    showLandingPortal();

    // 3. Attach interactive UI listeners
    setupEventListeners();
  }

  function showLandingPortal() {
    AppState.currentRole = null;
    const landingEl = document.getElementById("screen-landing");
    const shellEl = document.getElementById("app-shell");

    if (landingEl) {
      landingEl.style.display = "flex";
      landingEl.classList.add("active");
    }
    if (shellEl) {
      shellEl.style.display = "none";
    }
  }

  function setRole(role) {
    if (role !== "farmer" && role !== "officer") {
      role = "farmer";
    }

    AppState.currentRole = role;
    localStorage.setItem("rootx_user_role", role);

    const landingEl = document.getElementById("screen-landing");
    const shellEl = document.getElementById("app-shell");

    if (landingEl) landingEl.style.display = "none";
    if (shellEl) shellEl.style.display = "flex";

    const sidebarTitle = document.getElementById("sidebar-role-title");
    const farmerNav = document.getElementById("nav-farmer-group");
    const officerNav = document.getElementById("nav-officer-group");
    const headerPill = document.getElementById("header-role-pill");

    if (role === "farmer") {
      if (sidebarTitle) sidebarTitle.textContent = "Farmer";
      if (headerPill) headerPill.textContent = "Farmer Portal";
      if (farmerNav) farmerNav.style.display = "flex";
      if (officerNav) officerNav.style.display = "none";
      navigate("farmer-overview");
    } else {
      if (sidebarTitle) sidebarTitle.textContent = "Field Officer";
      if (headerPill) headerPill.textContent = "Field Officer Portal";
      if (farmerNav) farmerNav.style.display = "none";
      if (officerNav) officerNav.style.display = "flex";
      navigate("officer-overview");
    }

    // Refresh voice dialect display in settings
    const dialectDisplay = document.getElementById("active-speech-code-display");
    if (dialectDisplay) {
      const meta = I18n.getLanguageMeta();
      dialectDisplay.value = `${meta.speechCode} (${meta.name} - ${meta.englishName})`;
    }

    I18n.applyTranslations();
  }

  function switchRole() {
    showLandingPortal();
    showToast("Returned to RootX Main Portal Selection.", "info");
  }

  function navigate(screenId) {
    if (!screenId) return;

    if (screenId === "landing" || screenId === "start" || screenId === "main") {
      switchRole();
      return;
    }

    AppState.activeScreen = screenId;

    // Ensure main dashboard shell is visible
    const landingEl = document.getElementById("screen-landing");
    const shellEl = document.getElementById("app-shell");
    if (landingEl) landingEl.style.display = "none";
    if (shellEl) shellEl.style.display = "flex";

    // 1. Hide all screen views
    document.querySelectorAll(".screen-view").forEach((view) => {
      view.classList.remove("active");
    });

    // 2. Highlight active sidebar button
    document.querySelectorAll(".nav-link-btn").forEach((btn) => {
      const target = btn.getAttribute("data-screen");
      btn.classList.toggle("active", target === screenId);
    });

    // 3. Display target screen smoothly
    const targetScreen = document.getElementById("screen-" + screenId);
    if (targetScreen) {
      targetScreen.classList.add("active");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    // 4. Mount screen-specific data
    try {
      onScreenMounted(screenId);
    } catch (e) {
      console.warn("Screen mount notice:", e);
    }

    try {
      I18n.applyTranslations();
    } catch (e) {
      console.warn("Translation notice:", e);
    }
  }

  function onScreenMounted(screenId) {
    if (!AppState.activeSurvey) return;

    if (screenId === "farmer-overview") {
      FieldMap.init("#field-grid-mount-overview", onPlantSelected);
      FieldMap.setPlants(AppState.activeSurvey.plants);
      updateFarmerOverviewMetrics();
    } else if (screenId === "farmer-myfield") {
      FieldMap.init("#field-grid-mount-myfield", onPlantSelected);
      FieldMap.setPlants(AppState.activeSurvey.plants);
    } else if (screenId === "scan-history") {
      renderScanHistoryTable();
    } else if (screenId === "field-reports") {
      ReportGenerator.renderReport(AppState.activeSurvey, "#field-report-mount");
    } else if (screenId === "farmer-alerts") {
      renderAlertsList();
    } else if (screenId === "officer-overview") {
      updateOfficerOverviewMetrics();
    } else if (screenId === "officer-fields") {
      FieldMap.init("#field-grid-mount-officer", onPlantSelected);
      FieldMap.setPlants(AppState.activeSurvey.plants);
    } else if (screenId === "officer-hotspots") {
      renderHotspotsTable();
    }
  }

  function setupEventListeners() {
    // Portal selection buttons on landing page
    const btnFarmer = document.getElementById("btn-select-farmer");
    const btnOfficer = document.getElementById("btn-select-officer");
    const btnChange = document.getElementById("btn-change-role");

    if (btnFarmer) btnFarmer.addEventListener("click", () => setRole("farmer"));
    if (btnOfficer) btnOfficer.addEventListener("click", () => setRole("officer"));
    if (btnChange) btnChange.addEventListener("click", () => switchRole());

    // Navigation buttons
    document.querySelectorAll(".nav-link-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetScreen = btn.getAttribute("data-screen");
        if (targetScreen) navigate(targetScreen);
      });
    });

    // Rover Operation Controls (Field Officer)
    const btnStartScan = document.getElementById("btn-start-field-scan");
    const btnPauseScan = document.getElementById("btn-pause-scan");
    const btnStopDock = document.getElementById("btn-stop-dock");
    const officerFieldSelect = document.getElementById("officer-field-select");
    const btnToggleHeatmap = document.getElementById("btn-toggle-heatmap");

    if (btnStartScan) {
      btnStartScan.addEventListener("click", () => {
        if (!AppState.activeSurvey || !AppState.activeSurvey.plants) return;
        showToast("Starting autonomous RootX field scan...", "info");
        RoverController.startAutonomousScan(AppState.activeSurvey.plants);
      });
    }

    if (btnPauseScan) {
      btnPauseScan.addEventListener("click", () => {
        RoverController.stopScan();
        showToast("Rover field scan paused.", "info");
      });
    }

    if (btnStopDock) {
      btnStopDock.addEventListener("click", () => {
        RoverController.returnToDock();
        showToast("RootX Rover returning to base station.", "info");
      });
    }

    if (officerFieldSelect) {
      officerFieldSelect.addEventListener("change", (e) => {
        loadDemoScenario(e.target.value);
      });
    }

    let heatmapActive = false;
    if (btnToggleHeatmap) {
      btnToggleHeatmap.addEventListener("click", () => {
        heatmapActive = !heatmapActive;
        FieldMap.toggleHeatmap(heatmapActive);
        btnToggleHeatmap.classList.toggle("active", heatmapActive);
        btnToggleHeatmap.textContent = heatmapActive ? "🗺️ Normal Grid View" : "🔥 Risk Heatmap Layer";
      });
    }

    // Diagnostic Detail Modal
    const closePlantModal = document.getElementById("close-plant-modal");
    const plantModal = document.getElementById("plant-detail-modal");
    if (closePlantModal) closePlantModal.addEventListener("click", () => plantModal.classList.remove("open"));
    if (plantModal) {
      plantModal.addEventListener("click", (e) => {
        if (e.target === plantModal) plantModal.classList.remove("open");
      });
    }
  }

  return {
    init,
    setRole,
    switchRole,
    navigate
  };
})();

// Global Window Helpers
window.AppRouter = AppRouter;
window.navigateTo = (screenId) => AppRouter.navigate(screenId);
window.goToStartPage = () => AppRouter.switchRole();
window.setAppRole = (role) => AppRouter.setRole(role);

// Plant Inspection Modal Handler
function onPlantSelected(plant) {
  AppState.selectedPlant = plant;
  openPlantModal(plant);
  FieldMap.updateRoverPosition(plant.id, "idle");
}

function openPlantModal(plant) {
  const modal = document.getElementById("plant-detail-modal");
  if (!modal) return;

  document.getElementById("modal-plant-title").textContent = `Plant ${plant.id} — Diagnostic Health Inspection`;

  const badge = document.getElementById("modal-plant-badge");
  const isHigh = plant.status === "High Risk";
  const isWatch = plant.status === "Watch";
  badge.textContent = isHigh ? I18n.t("highRisk") : (isWatch ? I18n.t("needsReview") : I18n.t("healthy"));
  badge.className = `status-badge ${isHigh ? "high" : (isWatch ? "watch" : "healthy")}`;

  document.getElementById("modal-val-impedance").textContent = `${plant.impedance} Ω`;
  document.getElementById("modal-val-moisture").textContent = `${plant.moisture}%`;
  document.getElementById("modal-val-ec").textContent = `${plant.ec} mS/cm`;
  document.getElementById("modal-val-temp").textContent = `${plant.temp}°C`;
  document.getElementById("modal-val-humidity").textContent = `${plant.humidity}%`;
  
  const riskEl = document.getElementById("modal-val-risk");
  riskEl.textContent = `${plant.riskScore}%`;
  riskEl.className = `s-val font-mono font-bold text-${isHigh ? "high" : (isWatch ? "watch" : "green")}`;

  const diagBanner = document.getElementById("modal-diag-banner");
  diagBanner.className = `diagnosis-banner ${isHigh ? "high-banner" : (isWatch ? "warning-banner" : "")}`;
  document.getElementById("modal-val-diagnosis").textContent = plant.diagnosis || "Nominal root-zone bio-impedance and balanced rhizosphere.";

  const recList = document.getElementById("modal-rec-list");
  if (recList) {
    if (plant.recommendations && plant.recommendations.length > 0) {
      recList.innerHTML = plant.recommendations.map(r => `<li>• ${r}</li>`).join("");
    } else {
      recList.innerHTML = `<li>• Maintain standard regulated irrigation schedule.</li>`;
    }
  }

  modal.classList.add("open");
}

// Live Rover Telemetry Listener
function onTelemetryUpdate(telemetry) {
  const stepLabel = document.getElementById("rover-scan-step-label");
  const progressPct = document.getElementById("rover-scan-progress-pct");
  const progressBar = document.getElementById("rover-scan-progress-bar");
  const plantBadge = document.getElementById("rover-active-plant-badge");
  const needle = document.getElementById("officer-probe-needle");
  const depthVal = document.getElementById("officer-probe-depth-val");
  const forceVal = document.getElementById("officer-probe-force-val");
  const obstructionBanner = document.getElementById("probe-obstruction-banner");

  const depthMm = telemetry.probeDepthMm || 0;
  const forceN = telemetry.probeForceN || 0.0;
  const depthPct = Math.min(100, Math.round((depthMm / 75) * 100));

  if (stepLabel) {
    if (telemetry.status === "probing") {
      stepLabel.textContent = `Scanning Plant ${telemetry.currentPlant}...`;
    } else if (telemetry.status === "analyzing") {
      stepLabel.textContent = `Analyzing Plant ${telemetry.currentPlant}...`;
    } else if (telemetry.status === "moving") {
      stepLabel.textContent = `Rover traveling to Plant ${telemetry.currentPlant}...`;
    } else {
      stepLabel.textContent = "RootX Rover Standby";
    }
  }

  if (progressPct) progressPct.textContent = `${telemetry.progress}%`;
  if (progressBar) progressBar.style.width = `${telemetry.progress}%`;
  if (plantBadge) plantBadge.textContent = `P${telemetry.currentPlant}`;

  if (needle) needle.style.height = `${depthPct}%`;
  if (depthVal) depthVal.textContent = `${depthMm} mm`;
  if (forceVal) forceVal.textContent = `Probe Force: ${forceN} N (Safe < 9.5 N)`;

  // Update live sensor metrics
  if (telemetry.liveReadings) {
    const r = telemetry.liveReadings;
    const impEl = document.getElementById("live-sensor-impedance");
    const mstEl = document.getElementById("live-sensor-moisture");
    const ecEl = document.getElementById("live-sensor-ec");
    const tmpEl = document.getElementById("live-sensor-temp");
    const humEl = document.getElementById("live-sensor-humidity");

    if (impEl) impEl.textContent = `${r.impedance || 1240} Ω`;
    if (mstEl) mstEl.textContent = `${r.moisture || 62}%`;
    if (ecEl) ecEl.textContent = `${r.ec || 1.25} mS/cm`;
    if (tmpEl) tmpEl.textContent = `${r.temp || 23.2}°C`;
    if (humEl) humEl.textContent = `${r.humidity || 61}%`;
  }

  // Safety Obstruction Watchdog
  if (obstructionBanner) {
    obstructionBanner.classList.toggle("visible", forceN > 9.5);
  }

  FieldMap.updateRoverPosition(telemetry.currentPlant, telemetry.status);
}

function onPlantScanCompleted(plantData) {
  showToast(`Plant ${plantData.id} Surveyed: ${plantData.status} (${plantData.riskScore}% Risk)`, "info");
  FieldMap.setSelectedPlant(plantData.id);
}

// Summary Metrics Updates
function updateFarmerOverviewMetrics() {
  if (!AppState.activeSurvey) return;
  const s = AppState.activeSurvey.summary || {};
  document.getElementById("farmer-stat-total").textContent = s.plants || 20;
  document.getElementById("farmer-stat-healthy").textContent = s.healthy || 0;
  document.getElementById("farmer-stat-watch").textContent = s.watch || 0;
  document.getElementById("farmer-stat-high").textContent = s.highRisk || 0;

  const alertCard = document.getElementById("farmer-overview-alert-card");
  const alertText = document.getElementById("farmer-latest-alert-text");
  if (s.highRisk > 0 && alertCard) {
    alertCard.style.display = "block";
    alertText.innerHTML = `High-risk root-zone signature identified at <strong>Plant ${s.highestRiskPlant || 13}</strong> (${s.highestRiskScore || 92}% Risk Index). Soil moisture elevated with depressed bio-impedance.`;
  } else if (alertCard) {
    alertCard.style.display = "none";
  }
}

function updateOfficerOverviewMetrics() {
  if (!AppState.activeSurvey) return;
  const s = AppState.activeSurvey.summary || {};
  document.getElementById("officer-stat-total").textContent = s.plants || 20;
  document.getElementById("officer-stat-healthy").textContent = s.healthy || 0;
  document.getElementById("officer-stat-watch").textContent = s.watch || 0;
  document.getElementById("officer-stat-high").textContent = s.highRisk || 0;
}

// Data Tables Rendering
function renderScanHistoryTable() {
  const tbody = document.getElementById("scan-history-table-body");
  if (!tbody) return;

  const reports = HistoryManager.getReports();
  if (!reports || reports.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" style="text-align:center; padding:24px; color:#6B7280;">No historical scans recorded.</td></tr>`;
    return;
  }

  let html = "";
  reports.forEach((r) => {
    const s = r.summary || { plants: 20, healthy: 14, watch: 4, highRisk: 2, highestRiskScore: 92 };
    const date = new Date(r.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
    const isHigh = (s.highRisk || 0) > 0;

    html += `
      <tr>
        <td class="font-mono font-bold">${r.id || "RX-01"}</td>
        <td>${date}</td>
        <td><strong>${r.fieldName}</strong><br/><span style="font-size:0.75rem; color:#6B7280;">${r.crop}</span></td>
        <td class="font-mono">${s.plants || 20}</td>
        <td class="font-mono text-green">${s.healthy || 0}</td>
        <td class="font-mono text-watch">${s.watch || 0}</td>
        <td class="font-mono text-high">${s.highRisk || 0}</td>
        <td class="font-mono font-bold">${s.highestRiskScore || 0}%</td>
        <td><span class="status-badge ${isHigh ? 'high' : 'healthy'}">${isHigh ? 'Action Required' : 'Nominal'}</span></td>
        <td>
          <button class="btn btn-outline btn-sm action-view-report-btn" data-id="${r.id}">
            View Report
          </button>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;

  tbody.querySelectorAll(".action-view-report-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.getAttribute("data-id");
      const r = HistoryManager.getReportById(id);
      if (r) {
        AppState.activeSurvey = r;
        AppRouter.navigate("field-reports");
      }
    });
  });
}

function renderAlertsList() {
  const container = document.getElementById("alerts-container-list");
  if (!container || !AppState.activeSurvey) return;

  const highRisk = AppState.activeSurvey.plants.filter(p => p.status === "High Risk");
  const watch = AppState.activeSurvey.plants.filter(p => p.status === "Watch");

  if (highRisk.length === 0 && watch.length === 0) {
    container.innerHTML = `<div class="diagnosis-banner"><strong>✓ All Monitored Locations Nominal:</strong> No active high-risk alerts detected.</div>`;
    return;
  }

  let html = "";
  highRisk.forEach(hp => {
    html += `
      <div class="diagnosis-banner high-banner">
        <div style="font-weight: 700; font-size: 0.95rem; margin-bottom: 4px;">
          🚨 High-Risk Root-Zone Signature: Plant ${hp.id}
        </div>
        <div>Location: Row ${hp.row}, Col ${hp.col} · Risk Index: <strong>${hp.riskScore}%</strong> · Moisture: <strong>${hp.moisture}%</strong> · Bio-Impedance: <strong>${hp.impedance} Ω</strong></div>
        <div style="margin-top: 6px; font-weight: 600;">Action: Inspect root collar and adjust localized irrigation. Flagged adjacent plants P12 & P14.</div>
      </div>
    `;
  });

  watch.forEach(wp => {
    html += `
      <div class="diagnosis-banner warning-banner">
        <div style="font-weight: 700; font-size: 0.95rem; margin-bottom: 4px;">
          ⚠️ Moderate Moisture & Impedance Watch: Plant ${wp.id}
        </div>
        <div>Location: Row ${wp.row}, Col ${wp.col} · Risk Index: <strong>${wp.riskScore}%</strong> · Moisture: <strong>${wp.moisture}%</strong></div>
        <div style="margin-top: 6px;">Action: Monitor drainage trend on next rover pass.</div>
      </div>
    `;
  });

  container.innerHTML = html;
}

function renderHotspotsTable() {
  const tbody = document.getElementById("hotspots-table-body");
  if (!tbody || !AppState.activeSurvey) return;

  const hotspots = AppState.activeSurvey.plants.filter(p => p.status === "High Risk" || p.status === "Watch");
  if (hotspots.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:24px; color:#6B7280;">No high-risk hotspots detected.</td></tr>`;
    return;
  }

  let html = "";
  hotspots.forEach(p => {
    const isHigh = p.status === "High Risk";
    html += `
      <tr>
        <td class="font-bold font-mono">Plant ${p.id}</td>
        <td>Row ${p.row}, Col ${p.col}</td>
        <td class="font-mono">${p.impedance} Ω</td>
        <td class="font-mono">${p.moisture}%</td>
        <td class="font-mono font-bold text-${isHigh ? 'high' : 'watch'}">${p.riskScore}%</td>
        <td class="font-mono">94%</td>
        <td><span class="status-badge ${isHigh ? 'high' : 'watch'}">${isHigh ? 'HIGH RISK' : 'NEEDS REVIEW'}</span></td>
        <td style="font-size:0.82rem; color:#4B5563;">${isHigh ? "High-risk root signature: Inspect root zone" : "Monitor moisture trend"}</td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
}

// Preset Agricultural Scenarios
function loadDemoScenario(type) {
  let mockData = null;

  if (type === "tomatoes") {
    mockData = {
      id: "SUR-001",
      fieldName: "Field 04 - Heirloom Tomato Block",
      crop: "Roma Tomato",
      location: "West Field, Zone 3",
      notes: "Routine weekly autonomous scan. Saturated zone detected near Plant 13. Elevated root bio-impedance anomaly suggests early Phytophthora root rot onset.",
      createdAt: new Date().toISOString(),
      plants: generateGrid(13, 92, [12, 14, 8, 18])
    };
  } else if (type === "peppers") {
    mockData = {
      id: "SUR-002",
      fieldName: "Field 02 - Bell Pepper Greenhouse",
      crop: "Bell Pepper",
      location: "East Tunnel Greenhouse A",
      notes: "Optimal bio-impedance baseline across entire 20-plant block. High rhizosphere oxygenation and balanced soil moisture.",
      createdAt: new Date().toISOString(),
      plants: generateGrid(null, null, [])
    };
  } else if (type === "strawberries") {
    mockData = {
      id: "SUR-003",
      fieldName: "Field 07 - High-Density Strawberry Bed",
      crop: "Albion Strawberry",
      location: "South Ridge 2, Raised Beds",
      notes: "Peripheral desiccation stress detected at P19 and P20 due to blocked drip nozzle. High impedance signature.",
      createdAt: new Date().toISOString(),
      plants: generateGrid(19, 85, [20, 14, 15], "desiccation")
    };
  } else {
    mockData = {
      id: "SUR-004",
      fieldName: "Field 09 - Experimental Plot",
      crop: "Hydro-Soil Trial",
      location: "Central Pavilion",
      notes: "Autonomous multi-spectral bio-impedance screening run.",
      createdAt: new Date().toISOString(),
      plants: generateGrid(7, 88, [6, 8, 2, 12])
    };
  }

  const { plants, summary } = RiskEngine.summarizeGrid(mockData.plants);
  mockData.plants = plants;
  mockData.summary = summary;

  AppState.activeSurvey = mockData;

  if (AppState.activeScreen) {
    AppRouter.navigate(AppState.activeScreen);
  }
}

function generateGrid(hotspotPlant, hotspotRisk, watchPlants = [], anomalyType = "rot") {
  const plants = [];
  for (let i = 1; i <= 20; i++) {
    let impedance, moisture, ec, gasVoc, temp, humidity, probeForce;

    if (hotspotPlant && i === hotspotPlant) {
      if (anomalyType === "desiccation") {
        impedance = 2450;
        moisture = 32;
        ec = 0.9;
        gasVoc = 12;
      } else {
        impedance = 610;
        moisture = 88;
        ec = 2.8;
        gasVoc = 92;
      }
      temp = 25.8;
      humidity = 76;
      probeForce = 4.2;
    } else if (watchPlants.includes(i)) {
      if (anomalyType === "desiccation") {
        impedance = 2180;
        moisture = 38;
        ec = 1.0;
        gasVoc = 14;
        temp = 25.0;
        humidity = 68;
        probeForce = 4.3;
      } else {
        impedance = 840;
        moisture = 76;
        ec = 2.1;
        gasVoc = 44;
        temp = 24.5;
        humidity = 70;
        probeForce = 4.4;
      }
    } else {
      impedance = Math.floor(1150 + Math.random() * 300);
      moisture = Math.floor(58 + Math.random() * 12);
      ec = +(1.1 + Math.random() * 0.4).toFixed(2);
      gasVoc = Math.floor(10 + Math.random() * 14);
      temp = +(22.5 + Math.random() * 1.8).toFixed(1);
      humidity = Math.floor(58 + Math.random() * 10);
      probeForce = +(4.0 + Math.random() * 1.0).toFixed(1);
    }

    plants.push({
      id: i,
      name: `Plant ${i}`,
      row: Math.floor((i - 1) / 5) + 1,
      col: ((i - 1) % 5) + 1,
      impedance,
      moisture,
      ec,
      gasVoc,
      temp,
      humidity,
      probeForce
    });
  }
  return plants;
}

function onHistoricalReportLoaded(report) {
  AppState.activeSurvey = report;
}

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = "toast-msg";
  toast.textContent = message;

  const container = document.getElementById("toast-box");
  if (container) {
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3500);
  }
}

function testVoiceOutput() {
  const lang = I18n.getCurrentLang();
  const SAMPLES = {
    ta: "வணக்கம் விவசாய நண்பரே! ரூட்எக்ஸ் குரல் உதவியாளர் தயாராக உள்ளது. எந்த செடிக்கு தண்ணி ஊத்தணும் என்று கேளுங்கள்.",
    hi: "नमस्ते किसान भाई! रूटएक्स आवाज सहायक सक्रिय है। आप पूछ सकते हैं कि किस पौधे को पानी देना है।",
    te: "నమస్కారం రైతు మిత్రమా! రూట్‌ఎక్స్ వాయిస్ అసిస్టెంట్ సిద్ధంగా ఉంది. ఏ మొక్కకు నీళ్లు పోయాలి అని అడగండి.",
    kn: "ನಮಸ್ಕಾರ ರೈತ ಮಿತ್ರರೇ! ರೂಟ್‌ಎಕ್ಸ್ ಧ್ವನಿ ಸಹಾಯಕ ಸಿದ್ಧವಾಗಿದೆ. ಯಾವ ಗಿಡಕ್ಕೆ ನೀರು ಹಾಕಬೇಕು ಎಂದು ಕೇಳಿ.",
    ml: "നമസ്കാരം കർഷക സുഹൃത്തേ! റൂട്ട്എക്സ് ശബ്ദ സഹായി തയ്യാറാണ്. ഏത് ചെടിക്കാണ് വെള്ളം ഒഴിക്കേണ്ടത് എന്ന് ചോദിക്കൂ.",
    mr: "नमस्कार शेतकरी मित्रा! रूटएक्स व्हॉइस असिस्टंट तयार आहे. कोणत्या रोपाला पाणी द्यायचे आहे ते विचारा.",
    bn: "নমস্কার কৃষক বন্ধু! রুটএক্স ভয়েস অ্যাসিস্ট্যান্ট প্রস্তুত। কোন গাছে জল দিতে হবে তা জিজ্ঞাসা করুন।",
    gu: "નમસ્તે ખેડૂત મિત્ર! રૂટએક્સ વૉઇસ સહાયક તૈયાર છે. કયા છોડને પાણી આપવું તે પૂછો.",
    pa: "ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ ਕਿਸਾਨ ਵੀਰੋ! ਰੂਟਐਕਸ ਆਵਾਜ਼ ਸਹਾਇਕ ਤਿਆਰ ਹੈ। ਕਿਸ ਪੌਦੇ ਨੂੰ ਪਾਣੀ ਦੇਣਾ ਹੈ ਪੁੱਛੋ।",
    or: "ନମସ୍କାର କୃଷକ ବନ୍ଧୁ! ରୁଟ୍‌ଏକ୍ସ ଭଏସ୍ ସହାୟକ ପ୍ରସ୍ତୁତ ଅଛି। କେଉଁ ଗଛକୁ ପାଣି ଦେବାକୁ ପଡିବ ପଚାରନ୍ତୁ।",
    en: "Welcome Farmer! RootX Agricultural Voice Assistant is online and ready. Ask me which plant needs water."
  };

  const text = SAMPLES[lang] || SAMPLES.en;
  showToast(`🔊 Testing Voice in ${I18n.getLanguageMeta().name}...`, "info");

  if (window.speechSynthesis) {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = I18n.getSpeechCode();
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  }
}

// Global Language Change Listener
window.addEventListener("rootx_language_changed", (e) => {
  const meta = I18n.getLanguageMeta(e.detail.lang);
  const dialectDisplay = document.getElementById("active-speech-code-display");
  if (dialectDisplay) {
    dialectDisplay.value = `${meta.speechCode} (${meta.name} - ${meta.englishName})`;
  }
  showToast(`Language set to ${meta.name} (${meta.englishName})`, "info");
});

// App Initialization
document.addEventListener("DOMContentLoaded", () => {
  loadDemoScenario("tomatoes");
  RoverController.init(onTelemetryUpdate, onPlantScanCompleted);
  HistoryManager.init(onHistoricalReportLoaded);
  AppRouter.init();
});
