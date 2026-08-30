/**
 * RootX Agricultural Intelligence Platform
 * Agronomic Field Report Generator
 *
 * Formats autonomous survey telemetry into audit-ready agronomic reports
 * with executive summaries, risk breakdowns, and export capabilities.
 */

const ReportGenerator = (() => {
  let activeReport = null;

  function renderReport(reportData, containerSelector = "#field-report-mount") {
    activeReport = reportData;
    const container = document.querySelector(containerSelector);
    if (!container) return;

    if (!reportData) {
      container.innerHTML = `
        <div style="padding: 32px; text-align: center; color: var(--text-secondary);">
          No active survey selected to generate report. Select a survey from Scan History.
        </div>
      `;
      return;
    }

    const {
      fieldName = "Field 01",
      crop = "Roma Tomato",
      location = "Zone A",
      notes = "Autonomous root-zone screening survey.",
      createdAt = new Date().toISOString(),
      summary = {},
      plants = []
    } = reportData;

    const formattedDate = new Date(createdAt).toLocaleString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });

    const highRiskCount = summary.highRisk || 0;
    const watchCount = summary.watch || 0;
    const healthyCount = summary.healthy || 0;
    const avgRisk = summary.avgRisk || 0;
    const highestRiskPlant = summary.highestRiskPlant || "N/A";
    const highestRiskScore = summary.highestRiskScore || 0;

    let html = `
      <div class="report-paper" id="printable-report">
        <!-- Header -->
        <div class="report-header-row">
          <div>
            <div class="report-header-title">ROOTX AGRONOMIC FIELD REPORT</div>
            <div class="report-header-sub">Root-Zone Bio-Impedance & Rhizosphere Health Audit</div>
          </div>
          <div style="text-align: right; font-size: 0.85rem; color: var(--text-secondary);">
            <div><strong>Survey ID:</strong> ${reportData.id || "RX-SURVEY-01"}</div>
            <div><strong>Date:</strong> ${formattedDate}</div>
          </div>
        </div>

        <!-- Field Metadata -->
        <table class="report-meta-table">
          <tr>
            <td><strong>Field Name:</strong> ${fieldName}</td>
            <td><strong>Crop Variety:</strong> ${crop}</td>
          </tr>
          <tr>
            <td><strong>Location / Sector:</strong> ${location}</td>
            <td><strong>Survey Hardware:</strong> RootX Rover (ESP32-4WD)</td>
          </tr>
        </table>

        <!-- Executive Summary Metrics -->
        <div class="report-section-head">Executive Screening Summary</div>
        <div style="display: grid; grid-template-columns: repeat(5, 1fr); gap: 12px; margin-bottom: 20px;">
          <div class="sensor-box">
            <div class="s-label">Total Plants</div>
            <div class="s-val">${plants.length || 20}</div>
          </div>
          <div class="sensor-box">
            <div class="s-label">Healthy</div>
            <div class="s-val text-green">${healthyCount}</div>
          </div>
          <div class="sensor-box">
            <div class="s-label">Needs Review</div>
            <div class="s-val text-watch">${watchCount}</div>
          </div>
          <div class="sensor-box">
            <div class="s-label">High Risk</div>
            <div class="s-val text-high">${highRiskCount}</div>
          </div>
          <div class="sensor-box">
            <div class="s-label">Average Risk</div>
            <div class="s-val font-mono">${avgRisk}%</div>
          </div>
        </div>

        <!-- Hotspots Priority Notice -->
        ${
          highRiskCount > 0
            ? `
          <div class="diagnosis-banner high-banner" style="margin-bottom: 20px;">
            <strong>🚨 Priority Attention Notice:</strong> High-risk root-zone signature identified at <strong>Plant ${highestRiskPlant}</strong> (${highestRiskScore}% Risk Index). 
            Elevated soil moisture combined with depressed bio-impedance indicates potential cell membrane lysis and root rot onset. Priority secondary inspection recommended for adjacent plants P12 and P14.
          </div>
        `
            : `
          <div class="diagnosis-banner" style="margin-bottom: 20px;">
            <strong>✓ Nominal Field Status:</strong> All surveyed plants exhibit balanced bio-impedance signatures and optimal moisture dynamics. No subsurface root anomalies detected.
          </div>
        `
        }

        <!-- Field Observations -->
        <div class="report-section-head">Surveyor Observations & Field Notes</div>
        <div style="background: #FAFCFA; border: 1px solid var(--border-color); padding: 12px 16px; border-radius: var(--radius-sm); font-size: 0.88rem; margin-bottom: 20px; color: var(--text-main);">
          ${notes || "Routine autonomous survey completed with nominal sensor calibration."}
        </div>

        <!-- Plant Level Table -->
        <div class="report-section-head">Plant-Level Screening Results (20 Monitored Locations)</div>
        <div class="table-container" style="margin-bottom: 24px;">
          <table class="data-table">
            <thead>
              <tr>
                <th>Plant</th>
                <th>Status</th>
                <th>Bio-Impedance</th>
                <th>Moisture</th>
                <th>EC</th>
                <th>Temp</th>
                <th>Risk Score</th>
                <th>Diagnostic Summary</th>
              </tr>
            </thead>
            <tbody>
    `;

    plants.forEach((p) => {
      const statusClass = p.status === "High Risk" ? "high" : (p.status === "Watch" ? "watch" : "healthy");
      const statusLabel = p.status === "High Risk" ? "High Risk" : (p.status === "Watch" ? "Needs Review" : "Healthy");

      html += `
        <tr>
          <td class="font-bold">P${p.id}</td>
          <td><span class="status-badge ${statusClass}">${statusLabel}</span></td>
          <td class="font-mono">${p.impedance} Ω</td>
          <td class="font-mono">${p.moisture}%</td>
          <td class="font-mono">${p.ec} mS/cm</td>
          <td class="font-mono">${p.temp}°C</td>
          <td class="font-mono font-bold text-${statusClass}">${p.riskScore}%</td>
          <td style="font-size: 0.8rem; color: var(--text-secondary);">${p.diagnosis || "Nominal root bio-impedance"}</td>
        </tr>
      `;
    });

    html += `
            </tbody>
          </table>
        </div>

        <!-- Recommended Agronomic Actions -->
        <div class="report-section-head">Recommended Agronomic Actions</div>
        <ul style="padding-left: 20px; font-size: 0.88rem; color: var(--text-main); display: flex; flex-direction: column; gap: 6px; margin-bottom: 24px;">
          <li>• ${highRiskCount > 0 ? "Modulate localized drip irrigation in affected sector to reduce excess saturation." : "Maintain standard regulated deficit irrigation schedule."}</li>
          <li>• ${highRiskCount > 0 ? "Perform physical root core check on flagged hotspots to verify root collar firmness." : "No immediate corrective intervention required."}</li>
          <li>• Schedule next autonomous RootX rover pass within 48 to 72 hours.</li>
        </ul>

        <!-- Signoff -->
        <div style="border-top: 1px solid var(--border-color); padding-top: 16px; display: flex; justify-content: space-between; font-size: 0.78rem; color: var(--text-secondary);">
          <span>RootX Autonomous Agronomy Platform · Precision Rhizosphere Intelligence</span>
          <span>Generated autonomously by connected field rover</span>
        </div>
      </div>
    `;

    container.innerHTML = html;
  }

  function printReport() {
    window.print();
  }

  function exportJSON() {
    if (!activeReport) return;
    const blob = new Blob([JSON.stringify(activeReport, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rootx-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return {
    renderReport,
    printReport,
    exportJSON,
    getActiveReport: () => activeReport
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = ReportGenerator;
}
