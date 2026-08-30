/**
 * RootX Agricultural Intelligence Platform
 * Field Map & Rhizosphere Spatial Grid Component
 *
 * Handles 4x5 Field Grid rendering, Rover location tracking,
 * plant selection diagnostics, and risk heatmap interpolation.
 */

const FieldMap = (() => {
  let containerEl = null;
  let currentPlants = [];
  let selectedPlantId = 1;
  let isHeatmapActive = false;
  let onPlantSelectCallback = null;

  function init(containerSelector, onPlantSelect) {
    containerEl = document.querySelector(containerSelector);
    onPlantSelectCallback = onPlantSelect;
  }

  function setPlants(plants) {
    currentPlants = plants;
    render();
  }

  function toggleHeatmap(showHeatmap) {
    isHeatmapActive = showHeatmap;
    render();
  }

  function setSelectedPlant(id) {
    selectedPlantId = id;
    render();
    if (onPlantSelectCallback) {
      const plant = currentPlants.find(p => p.id === id);
      if (plant) onPlantSelectCallback(plant);
    }
  }

  function getStatusClass(status) {
    if (status === "High Risk") return "high";
    if (status === "Watch") return "watch";
    return "healthy";
  }

  function getStatusLabel(status) {
    if (typeof I18n !== "undefined" && I18n.t) {
      if (status === "High Risk") return I18n.t("highRisk");
      if (status === "Watch") return I18n.t("needsReview");
      return I18n.t("healthy");
    }
    if (status === "High Risk") return "High Risk";
    if (status === "Watch") return "Needs Review";
    return "Healthy";
  }

  function render() {
    if (!containerEl) return;

    if (!currentPlants || currentPlants.length === 0) {
      containerEl.innerHTML = `<div style="padding: 24px; text-align: center; color: #6B7280;">No plant survey data available.</div>`;
      return;
    }

    let html = `
      <div class="field-grid-wrapper">
        <div class="field-grid-4x5">
    `;

    currentPlants.forEach((plant) => {
      const isSelected = plant.id === selectedPlantId;
      const statusClass = getStatusClass(plant.status);
      const statusLabel = getStatusLabel(plant.status);

      let heatmapStyle = "";
      if (isHeatmapActive) {
        if (plant.riskScore >= 70) {
          heatmapStyle = "background-color: #FFEBEE; border-color: #EF5350;";
        } else if (plant.riskScore >= 35) {
          heatmapStyle = "background-color: #FFF8E1; border-color: #FFCA28;";
        } else {
          heatmapStyle = "background-color: #E8F5E9; border-color: #81C784;";
        }
      }

      html += `
        <div 
          class="plant-box ${isSelected ? 'selected' : ''}" 
          data-id="${plant.id}"
          style="${heatmapStyle}"
        >
          <div class="plant-box-top">
            <span class="plant-num">P${plant.id}</span>
            <span class="status-badge ${statusClass}">${statusLabel}</span>
          </div>

          <div class="plant-box-data">
            <div class="data-row">
              <span data-i18n="impedance">Impedance:</span>
              <span class="font-mono font-semibold">${plant.impedance} Ω</span>
            </div>
            <div class="data-row">
              <span data-i18n="moisture">Moisture:</span>
              <span class="font-mono font-semibold">${plant.moisture}%</span>
            </div>
            <div class="data-row">
              <span data-i18n="highRisk">Root Risk:</span>
              <span class="font-mono font-semibold text-${statusClass}">${plant.riskScore}%</span>
            </div>
          </div>
        </div>
      `;
    });

    html += `
        </div>
        <div id="rover-sprite" class="rover-tag">
          <div class="rover-box-badge" id="rover-badge-label">🚜 ROOTX</div>
        </div>
      </div>
    `;

    containerEl.innerHTML = html;

    const cards = containerEl.querySelectorAll(".plant-box");
    cards.forEach((card) => {
      card.addEventListener("click", () => {
        const id = parseInt(card.getAttribute("data-id"), 10);
        setSelectedPlant(id);
      });
    });

    updateRoverPosition();
  }

  function updateRoverPosition(plantId, status = "idle") {
    const targetId = plantId || selectedPlantId;
    const targetCard = containerEl ? containerEl.querySelector(`.plant-box[data-id="${targetId}"]`) : null;
    const roverSprite = document.getElementById("rover-sprite");
    const roverLabel = document.getElementById("rover-badge-label");

    if (!targetCard || !roverSprite) return;

    roverSprite.style.display = "block";
    const left = targetCard.offsetLeft + (targetCard.offsetWidth / 2) - 35;
    const top = targetCard.offsetTop - 14;

    roverSprite.style.transform = `translate(${left}px, ${top}px)`;

    if (roverLabel) {
      if (status === "probing") {
        roverLabel.textContent = "📍 PROBING";
        roverLabel.style.backgroundColor = "#C62828";
      } else if (status === "analyzing") {
        roverLabel.textContent = "⚙️ ANALYZING";
        roverLabel.style.backgroundColor = "#C58A00";
      } else {
        roverLabel.textContent = "🚜 ROOTX";
        roverLabel.style.backgroundColor = "#2E7D32";
      }
    }
  }

  return {
    init,
    setPlants,
    toggleHeatmap,
    setSelectedPlant,
    updateRoverPosition,
    getSelectedPlantId: () => selectedPlantId
  };
})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = FieldMap;
}
