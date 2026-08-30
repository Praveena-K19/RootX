/**
 * RootX Agricultural Intelligence Platform
 * Field Survey History Manager
 *
 * Manages persistent storage, REST API synchronization, filtering,
 * and survey loading for multi-season agronomic field audits.
 */

const HistoryManager = (() => {
  let reports = [];
  let currentActiveReportId = null;
  let onLoadReportCallback = null;

  const DEFAULT_SEEDS = [
    {
      id: "rpt-tomatoes-20260829",
      fieldName: "Field 04 - Heirloom Tomato Block",
      crop: "Roma Tomato (Solanum lycopersicum)",
      location: "West Field, Zone 3 (Sub-irrigation Section)",
      notes: "Routine weekly autonomous scan. Heavy localized moisture detected near drainage culvert at Plant 13. Elevated root impedance anomaly suggests early Phytophthora root rot onset. Priority inspection flagged for P12, P13, and P14.",
      createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      summary: {
        plants: 20,
        healthy: 14,
        watch: 4,
        highRisk: 2,
        avgRisk: 28.5,
        highestRiskPlant: 13,
        highestRiskScore: 92
      },
      plants: generateLocalGrid(13, 92, [12, 14, 8, 18])
    },
    {
      id: "rpt-peppers-20260825",
      fieldName: "Field 02 - Bell Pepper Nursery",
      crop: "Bell Pepper (Capsicum annuum)",
      location: "East Tunnel Greenhouse A",
      notes: "Post-transplant root health baseline assessment. All 20 plants surveyed show nominal bio-impedance within 1100-1450 Ω range and optimal moisture (58-66%). No pathological root stress detected.",
      createdAt: new Date(Date.now() - 86400000 * 5).toISOString(),
      summary: {
        plants: 20,
        healthy: 19,
        watch: 1,
        highRisk: 0,
        avgRisk: 12.4,
        highestRiskPlant: 9,
        highestRiskScore: 36
      },
      plants: generateLocalGrid(null, null, [])
    },
    {
      id: "rpt-strawberries-20260818",
      fieldName: "Field 07 - High-Density Strawberry Bed",
      crop: "Albion Strawberry",
      location: "South Ridge 2, Raised Beds",
      notes: "Mid-fruiting cycle screening. Localized desiccation detected in peripheral row (Plants 19 and 20) due to blocked micro-emitter nozzle. High impedance with low moisture signature.",
      createdAt: new Date(Date.now() - 86400000 * 12).toISOString(),
      summary: {
        plants: 20,
        healthy: 15,
        watch: 3,
        highRisk: 2,
        avgRisk: 24.1,
        highestRiskPlant: 19,
        highestRiskScore: 84
      },
      plants: generateLocalGrid(19, 84, [20, 14, 15], "desiccation")
    }
  ];

  function generateLocalGrid(hotspotPlant, hotspotRisk, watchPlants = [], anomalyType = "rot") {
    const plants = [];
    for (let i = 1; i <= 20; i++) {
      let impedance, moisture, ec, gasVoc, temp, humidity, probeForce, riskScore, status, diagnosis;

      if (hotspotPlant && i === hotspotPlant) {
        impedance = anomalyType === "desiccation" ? 2450 : 590;
        moisture = anomalyType === "desiccation" ? 32 : 89;
        ec = 2.9;
        gasVoc = 94;
        temp = 25.8;
        humidity = 76;
        probeForce = 4.2;
        riskScore = hotspotRisk || 92;
        status = "High Risk";
        diagnosis = "Critical root-zone signature anomaly: Cell membrane breakdown with excessive saturation.";
      } else if (watchPlants.includes(i)) {
        impedance = 820;
        moisture = 78;
        ec = 2.1;
        gasVoc = 48;
        temp = 24.5;
        humidity = 70;
        probeForce = 4.5;
        riskScore = 52;
        status = "Watch";
        diagnosis = "Borderline impedance depression & high moisture. Secondary pathogen spread risk.";
      } else {
        impedance = Math.floor(1150 + Math.random() * 320);
        moisture = Math.floor(55 + Math.random() * 14);
        ec = 1.25;
        gasVoc = 14;
        temp = 23.0;
        humidity = 60;
        probeForce = 4.0;
        riskScore = 12;
        status = "Healthy";
        diagnosis = "Nominal root-zone bio-impedance & balanced aerobic rhizosphere.";
      }

      plants.push({
        id: i,
        name: `Plant ${i}`,
        impedance,
        moisture,
        ec,
        gasVoc,
        temp,
        humidity,
        probeForce,
        riskScore,
        status,
        diagnosis,
        inspectNeighbors: status === "High Risk" ? [12, 14, 8, 18] : []
      });
    }
    return plants;
  }

  function init(onLoadReport) {
    onLoadReportCallback = onLoadReport;
    fetchReports();
  }

  async function fetchReports() {
    try {
      const res = await fetch("/api/reports");
      if (res.ok) {
        reports = await res.json();
        localStorage.setItem("rootx_reports", JSON.stringify(reports));
        renderHistoryList();
        return;
      }
    } catch (err) {
      // In standalone / static file mode, fallback to localStorage
    }

    const savedLocal = localStorage.getItem("rootx_reports");
    if (savedLocal) {
      try {
        reports = JSON.parse(savedLocal);
      } catch (e) {
        reports = DEFAULT_SEEDS;
      }
    } else {
      reports = DEFAULT_SEEDS;
      localStorage.setItem("rootx_reports", JSON.stringify(reports));
    }
    renderHistoryList();
  }

  async function saveReport(reportData) {
    const reportToSave = {
      ...reportData,
      id: reportData.id || ("rpt-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6)),
      createdAt: reportData.createdAt || new Date().toISOString()
    };

    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(reportToSave)
      });
      if (res.ok) {
        const saved = await res.json();
        await fetchReports();
        return saved;
      }
    } catch (err) {
      // Offline / standalone fallback
    }

    reports.unshift(reportToSave);
    localStorage.setItem("rootx_reports", JSON.stringify(reports));
    renderHistoryList();
    return reportToSave;
  }

  async function deleteReport(id) {
    try {
      await fetch(`/api/reports/${id}`, { method: "DELETE" });
    } catch (err) {
      // Offline mode
    }

    reports = reports.filter(r => r.id !== id);
    localStorage.setItem("rootx_reports", JSON.stringify(reports));
    renderHistoryList();
    return true;
  }

  function renderHistoryList(filterCrop = "all", filterRisk = "all") {
    const container = document.getElementById("history-list-container");
    if (!container) return;

    let filtered = reports;
    if (filterCrop !== "all") {
      filtered = filtered.filter(r => r.crop.toLowerCase().includes(filterCrop.toLowerCase()));
    }
    if (filterRisk === "high") {
      filtered = filtered.filter(r => r.summary?.highRisk > 0);
    } else if (filterRisk === "clean") {
      filtered = filtered.filter(r => (r.summary?.highRisk || 0) === 0);
    }

    if (filtered.length === 0) {
      container.innerHTML = `
        <div class="empty-state-box">
          <span class="empty-icon">📂</span>
          <p>No historical field surveys match the selected filter.</p>
        </div>
      `;
      return;
    }

    let html = `<div class="history-cards-grid">`;

    filtered.forEach((report) => {
      const dateStr = new Date(report.createdAt).toLocaleString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit"
      });

      const summary = report.summary || { healthy: 0, watch: 0, highRisk: 0, avgRisk: 0 };
      const healthyPct = Math.round((summary.healthy / 20) * 100);
      const watchPct = Math.round((summary.watch / 20) * 100);
      const highRiskPct = Math.round((summary.highRisk / 20) * 100);

      const hasHotspot = (summary.highRisk || 0) > 0;
      const hotspotBadge = hasHotspot
        ? `<span class="badge badge-crimson">⚠️ Hotspot: P${summary.highestRiskPlant || "N/A"} (${summary.highestRiskScore || 90}%)</span>`
        : `<span class="badge badge-green">✓ Nominal Zone</span>`;

      html += `
        <div class="history-card ${hasHotspot ? 'has-hotspot' : ''}" data-id="${report.id}">
          <div class="history-card-header">
            <div>
              <h3 class="history-field-title">${report.fieldName}</h3>
              <div class="history-meta">
                <span class="history-crop">🌱 ${report.crop}</span>
                <span class="history-date">📅 ${dateStr}</span>
              </div>
            </div>
            <div>${hotspotBadge}</div>
          </div>

          <p class="history-notes">${report.notes || "No additional field notes recorded."}</p>

          <!-- Distribution Bar -->
          <div class="distribution-bar-wrapper">
            <div class="distribution-bar">
              <div class="dist-seg dist-healthy" style="width: ${healthyPct}%" title="Healthy: ${summary.healthy}"></div>
              <div class="dist-seg dist-watch" style="width: ${watchPct}%" title="Watch: ${summary.watch}"></div>
              <div class="dist-seg dist-high" style="width: ${highRiskPct}%" title="High Risk: ${summary.highRisk}"></div>
            </div>
            <div class="distribution-labels">
              <span class="text-green">${summary.healthy} Healthy</span>
              <span class="text-amber">${summary.watch} Watch</span>
              <span class="text-crimson">${summary.highRisk} High Risk</span>
            </div>
          </div>

          <div class="history-card-actions">
            <button class="btn btn-sm btn-primary load-survey-btn" data-id="${report.id}">
              📂 Load Survey to Dashboard
            </button>
            <button class="btn btn-sm btn-outline view-report-btn" data-id="${report.id}">
              📊 View Field Report
            </button>
            <button class="btn btn-sm btn-danger-outline delete-survey-btn" data-id="${report.id}">
              🗑️ Delete
            </button>
          </div>
        </div>
      `;
    });

    html += `</div>`;
    container.innerHTML = html;

    // Attach button listeners
    container.querySelectorAll(".load-survey-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const report = reports.find(r => r.id === id);
        if (report && onLoadReportCallback) {
          onLoadReportCallback(report, "overview");
        }
      });
    });

    container.querySelectorAll(".view-report-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const report = reports.find(r => r.id === id);
        if (report && onLoadReportCallback) {
          onLoadReportCallback(report, "report");
        }
      });
    });

    container.querySelectorAll(".delete-survey-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const id = btn.getAttribute("data-id");
        if (confirm("Are you sure you want to delete this historical survey report?")) {
          await deleteReport(id);
        }
      });
    });
  }

  function getReportById(id) {
    return reports.find(r => r.id === id);
  }

  return {
    init,
    fetchReports,
    saveReport,
    deleteReport,
    renderHistoryList,
    getReportById,
    getReports: () => reports
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = HistoryManager;
}
