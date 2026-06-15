"use strict";

const STRUCTURE_TYPES = [
  "主体面板",
  "背景板",
  "底座",
  "地台 / 地贴",
  "顶牌",
  "门头",
  "立柱",
  "侧板",
  "层板",
  "开槽",
  "支撑板",
  "花艺装饰",
  "灯箱 / 发光字",
  "拍照区",
  "非生产装饰件",
  "其他"
];
const HANDLE_SIZE = 9;
const MIN_STRUCTURE_SIZE = 14;
const STORAGE_KEY = "adAnnotationMvpProjectState";
const DECORATIVE_TYPES = ["花艺装饰", "灯箱 / 发光字", "拍照区", "非生产装饰件", "装饰件", "其他"];
const VERTICAL_TYPES = ["侧板", "立柱", "背景板", "主体面板", "门头", "顶牌", "支撑板"];
const BASE_TYPES = ["底座", "地台 / 地贴", "地台", "地贴"];
const SHELF_TYPES = ["层板"];

let previewScale = 1;

const projectState = {
  image: {
    src: "",
    naturalWidth: 0,
    naturalHeight: 0,
    displayWidth: 0,
    displayHeight: 0
  },
  materialType: "堆头",
  dimensions: {
    totalWidth: 1000,
    totalHeight: 1800,
    totalDepth: 400,
    boardThickness: 5
  },
  annotationSettings: {
    unit: "mm",
    displayFormat: "编号 + 名称 + 尺寸",
    showTotalDimensions: true,
    showStructureDimensions: true,
    showStructureNames: true,
    showStructureNumbers: true
  },
  structures: [],
  measurements: [],
  activeTool: "structure",
  selectedStructureId: null,
  selectedMeasurementId: null
};

const elements = {
  imageInput: document.getElementById("imageInput"),
  clearProjectBtn: document.getElementById("clearProjectBtn"),
  undoBtn: document.getElementById("undoBtn"),
  clearStructuresBtn: document.getElementById("clearStructuresBtn"),
  generateBtn: document.getElementById("generateBtn"),
  exportPngBtn: document.getElementById("exportPngBtn"),
  exportSvgBtn: document.getElementById("exportSvgBtn"),
  exportPdfBtn: document.getElementById("exportPdfBtn"),
  aiAssistBtn: document.getElementById("aiAssistBtn"),
  toolStructure: document.getElementById("toolStructure"),
  toolMeasurement: document.getElementById("toolMeasurement"),
  toolText: document.getElementById("toolText"),
  canvasStage: document.getElementById("canvasStage"),
  mainCanvas: document.getElementById("mainCanvas"),
  emptyCanvasHint: document.getElementById("emptyCanvasHint"),
  canvasStatus: document.getElementById("canvasStatus"),
  materialType: document.getElementById("materialType"),
  totalWidth: document.getElementById("totalWidth"),
  totalHeight: document.getElementById("totalHeight"),
  totalDepth: document.getElementById("totalDepth"),
  boardThickness: document.getElementById("boardThickness"),
  annotationControls: document.getElementById("annotationControls"),
  annotationUnit: document.getElementById("annotationUnit"),
  annotationFormat: document.getElementById("annotationFormat"),
  showTotalDimensions: document.getElementById("showTotalDimensions"),
  showStructureDimensions: document.getElementById("showStructureDimensions"),
  showStructureNames: document.getElementById("showStructureNames"),
  showStructureNumbers: document.getElementById("showStructureNumbers"),
  structureCount: document.getElementById("structureCount"),
  structureList: document.getElementById("structureList"),
  measurementCount: document.getElementById("measurementCount"),
  measurementList: document.getElementById("measurementList"),
  editorPanel: document.getElementById("editorPanel"),
  editorFields: document.getElementById("editorFields"),
  editName: document.getElementById("editName"),
  editType: document.getElementById("editType"),
  editNote: document.getElementById("editNote"),
  editLocked: document.getElementById("editLocked"),
  editVisible: document.getElementById("editVisible"),
  measurementEditorPanel: document.getElementById("measurementEditorPanel"),
  editMeasurementName: document.getElementById("editMeasurementName"),
  editMeasurementValue: document.getElementById("editMeasurementValue"),
  editMeasurementUnit: document.getElementById("editMeasurementUnit"),
  editMeasurementNote: document.getElementById("editMeasurementNote"),
  editMeasurementVisible: document.getElementById("editMeasurementVisible"),
  annotatedCanvas: document.getElementById("annotatedCanvas"),
  frontCanvas: document.getElementById("frontCanvas"),
  sideCanvas: document.getElementById("sideCanvas"),
  topCanvas: document.getElementById("topCanvas"),
  resultsGrid: document.getElementById("resultsGrid"),
  zoomOutBtn: document.getElementById("zoomOutBtn"),
  zoomInBtn: document.getElementById("zoomInBtn"),
  zoomResetBtn: document.getElementById("zoomResetBtn"),
  zoomFitBtn: document.getElementById("zoomFitBtn"),
  zoomValue: document.getElementById("zoomValue"),
  previewModal: document.getElementById("previewModal"),
  previewModalTitle: document.getElementById("previewModalTitle"),
  previewModalImage: document.getElementById("previewModalImage"),
  closePreviewModal: document.getElementById("closePreviewModal"),
  typePopover: document.getElementById("typePopover"),
  newStructureType: document.getElementById("newStructureType"),
  confirmTypeBtn: document.getElementById("confirmTypeBtn")
};

const mainContext = elements.mainCanvas.getContext("2d");
const imageElement = new Image();

let interaction = {
  mode: "idle",
  startX: 0,
  startY: 0,
  lastX: 0,
  lastY: 0,
  activeHandle: null,
  draftStructure: null,
  pendingStructure: null,
  measurementStart: null,
  measurementPreviewPoint: null,
  snapHintPoint: null,
  activeMeasurementHandle: null
};

function initializeApp() {
  populateTypeSelects();
  bindEvents();
  if (restoreProjectState()) return;
  resizeMainCanvas();
  renderAnnotationControls();
  applyPreviewZoom();
  renderCanvas();
  renderStructureList();
  renderMeasurementList();
  renderEditor();
  renderMeasurementEditor();
  generateAllViews();
}

function populateTypeSelects() {
  [elements.editType, elements.newStructureType].forEach((select) => {
    select.innerHTML = "";
    STRUCTURE_TYPES.forEach((type) => {
      const option = document.createElement("option");
      option.value = type;
      option.textContent = type;
      select.appendChild(option);
    });
  });
}

function bindEvents() {
  elements.imageInput.addEventListener("change", handleImageUpload);
  elements.clearProjectBtn.addEventListener("click", clearProject);
  elements.undoBtn.addEventListener("click", undoLastStructure);
  elements.clearStructuresBtn.addEventListener("click", clearStructures);
  elements.generateBtn.addEventListener("click", handleGenerateClick);
  elements.exportPngBtn.addEventListener("click", exportPNG);
  elements.exportSvgBtn.addEventListener("click", exportSVG);
  elements.exportPdfBtn.addEventListener("click", exportPDF);
  elements.aiAssistBtn.addEventListener("click", () => {
    alert("AI 辅助识别已预留，第一版先使用手动框选，保证结果可控。");
  });

  [elements.toolStructure, elements.toolMeasurement, elements.toolText].forEach((button) => {
    button.addEventListener("click", () => setActiveTool(button.dataset.tool));
  });

  elements.materialType.addEventListener("change", (event) => {
    projectState.materialType = event.target.value;
    generateAllViews();
  });

  [elements.totalWidth, elements.totalHeight, elements.totalDepth, elements.boardThickness].forEach((input) => {
    input.addEventListener("input", handleDimensionInput);
  });

  [
    elements.annotationUnit,
    elements.annotationFormat,
    elements.showTotalDimensions,
    elements.showStructureDimensions,
    elements.showStructureNames,
    elements.showStructureNumbers
  ].forEach((control) => {
    control.addEventListener("change", updateAnnotationSettings);
  });

  elements.zoomOutBtn.addEventListener("click", () => setPreviewScale(previewScale - 0.25));
  elements.zoomInBtn.addEventListener("click", () => setPreviewScale(previewScale + 0.25));
  elements.zoomResetBtn.addEventListener("click", () => setPreviewScale(1));
  elements.zoomFitBtn.addEventListener("click", fitPreviewToWidth);
  document.querySelectorAll(".preview-open").forEach((button) => {
    button.addEventListener("click", () => openPreviewModal(button.dataset.view));
  });
  elements.closePreviewModal.addEventListener("click", closePreviewModal);
  elements.previewModal.addEventListener("click", (event) => {
    if (event.target === elements.previewModal) closePreviewModal();
  });

  elements.mainCanvas.addEventListener("mousedown", handleCanvasMouseDown);
  elements.mainCanvas.addEventListener("mousemove", handleCanvasMouseMove);
  window.addEventListener("mouseup", handleCanvasMouseUp);
  window.addEventListener("resize", () => {
    resizeMainCanvas();
    normalizeAllStructures();
    updateAllStructureDimensions();
    renderCanvas();
    generateAllViews();
  });
  window.addEventListener("keydown", handleKeyDown);

  elements.confirmTypeBtn.addEventListener("click", confirmPendingStructure);
  elements.editName.addEventListener("input", updateSelectedFromEditor);
  elements.editType.addEventListener("change", updateSelectedFromEditor);
  elements.editNote.addEventListener("input", updateSelectedFromEditor);
  elements.editLocked.addEventListener("change", updateSelectedFromEditor);
  elements.editVisible.addEventListener("change", updateSelectedFromEditor);
  elements.editMeasurementName.addEventListener("input", updateMeasurementFromEditor);
  elements.editMeasurementValue.addEventListener("input", updateMeasurementFromEditor);
  elements.editMeasurementUnit.addEventListener("change", updateMeasurementFromEditor);
  elements.editMeasurementNote.addEventListener("input", updateMeasurementFromEditor);
  elements.editMeasurementVisible.addEventListener("change", updateMeasurementFromEditor);
}

function setActiveTool(tool) {
  if (tool === "text") {
    alert("文字注释工具已预留，当前版本先使用结构框选和尺寸线标注。");
    return;
  }

  projectState.activeTool = tool;
  interaction.mode = "idle";
  interaction.measurementStart = null;
  interaction.measurementPreviewPoint = null;
  interaction.snapHintPoint = null;
  [elements.toolStructure, elements.toolMeasurement, elements.toolText].forEach((button) => {
    button.classList.toggle("is-active", button.dataset.tool === tool);
  });
  renderCanvas();
}

function handleGenerateClick() {
  if (!projectState.structures.length) {
    generateAllViews();
    alert("请先至少框选一个结构区域，再生成三视图。");
    return;
  }

  generateAllViews();
}

function saveProjectState() {
  try {
    if (typeof localStorage === "undefined") return;
    const snapshot = {
      image: {
        src: projectState.image.src,
        naturalWidth: projectState.image.naturalWidth,
        naturalHeight: projectState.image.naturalHeight
      },
      materialType: projectState.materialType,
      dimensions: projectState.dimensions,
      annotationSettings: projectState.annotationSettings,
      structures: projectState.structures,
      measurements: projectState.measurements,
      activeTool: projectState.activeTool
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch (error) {
    console.warn("项目自动保存失败，可能是图片文件过大。", error);
  }
}

function restoreProjectState() {
  try {
    if (typeof localStorage === "undefined") return false;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;

    const saved = JSON.parse(raw);
    if (!saved?.image?.src) return false;

    Object.assign(projectState.image, {
      src: saved.image.src,
      naturalWidth: saved.image.naturalWidth || 0,
      naturalHeight: saved.image.naturalHeight || 0,
      displayWidth: 0,
      displayHeight: 0
    });
    projectState.materialType = saved.materialType || "堆头";
    projectState.dimensions = { ...projectState.dimensions, ...(saved.dimensions || {}) };
    projectState.annotationSettings = { ...projectState.annotationSettings, ...(saved.annotationSettings || {}) };
    projectState.structures = Array.isArray(saved.structures) ? saved.structures : [];
    projectState.measurements = Array.isArray(saved.measurements) ? saved.measurements : [];
    projectState.activeTool = saved.activeTool || "structure";
    projectState.selectedStructureId = null;
    projectState.selectedMeasurementId = null;

    imageElement.onload = () => {
      projectState.image.naturalWidth = imageElement.naturalWidth;
      projectState.image.naturalHeight = imageElement.naturalHeight;
      syncControlsFromState();
      resizeMainCanvas();
      normalizeAllStructures();
      updateAllStructureDimensions();
      updateAllMeasurementLengths();
      renderAnnotationControls();
      applyPreviewZoom();
      renderCanvas();
      renderStructureList();
      renderMeasurementList();
      renderEditor();
      renderMeasurementEditor();
      generateAllViews();
    };
    imageElement.src = projectState.image.src;
    return true;
  } catch (error) {
    console.warn("恢复项目失败，已忽略旧缓存。", error);
    localStorage.removeItem(STORAGE_KEY);
    return false;
  }
}

function syncControlsFromState() {
  elements.materialType.value = projectState.materialType;
  elements.totalWidth.value = projectState.dimensions.totalWidth;
  elements.totalHeight.value = projectState.dimensions.totalHeight;
  elements.totalDepth.value = projectState.dimensions.totalDepth;
  elements.boardThickness.value = projectState.dimensions.boardThickness;
  setActiveTool(projectState.activeTool);
}

function refreshAfterStructureChange(structure) {
  if (structure) syncRatiosFromCanvas(structure);
  updateAllStructureDimensions();
  renderCanvas();
  renderStructureList();
  renderEditor();
  generateAllViews();
  if (structure) logStructureDebug(structure);
}

function handleImageUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = () => {
    imageElement.onload = () => {
      projectState.image.src = reader.result;
      projectState.image.naturalWidth = imageElement.naturalWidth;
      projectState.image.naturalHeight = imageElement.naturalHeight;
      projectState.structures = [];
      projectState.measurements = [];
      projectState.selectedStructureId = null;
      projectState.selectedMeasurementId = null;
      resizeMainCanvas();
      updateAllStructureDimensions();
      renderCanvas();
      renderStructureList();
      renderMeasurementList();
      renderEditor();
      renderMeasurementEditor();
      generateAllViews();
    };
    imageElement.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function resizeMainCanvas() {
  const stageRect = elements.canvasStage.getBoundingClientRect();
  const maxWidth = Math.max(320, stageRect.width - 36);
  const maxHeight = Math.max(260, stageRect.height - 36);

  if (!projectState.image.src) {
    elements.mainCanvas.width = Math.floor(maxWidth);
    elements.mainCanvas.height = Math.floor(maxHeight);
    projectState.image.displayWidth = 0;
    projectState.image.displayHeight = 0;
    return;
  }

  const imageRatio = projectState.image.naturalWidth / projectState.image.naturalHeight;
  let displayWidth = maxWidth;
  let displayHeight = displayWidth / imageRatio;

  if (displayHeight > maxHeight) {
    displayHeight = maxHeight;
    displayWidth = displayHeight * imageRatio;
  }

  elements.mainCanvas.width = Math.round(displayWidth);
  elements.mainCanvas.height = Math.round(displayHeight);
  projectState.image.displayWidth = elements.mainCanvas.width;
  projectState.image.displayHeight = elements.mainCanvas.height;
}

function handleDimensionInput() {
  projectState.dimensions.totalWidth = readPositiveNumber(elements.totalWidth, 1000);
  projectState.dimensions.totalHeight = readPositiveNumber(elements.totalHeight, 1800);
  projectState.dimensions.totalDepth = readPositiveNumber(elements.totalDepth, 400);
  projectState.dimensions.boardThickness = readPositiveNumber(elements.boardThickness, 5);
  updateAllStructureDimensions();
  updateAllMeasurementLengths();
  renderCanvas();
  renderStructureList();
  renderMeasurementList();
  renderEditor();
  renderMeasurementEditor();
  generateAllViews();
  if (getSelectedStructure()) logStructureDebug(getSelectedStructure());
}

function readPositiveNumber(input, fallback) {
  const value = Number(input.value);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function formatDimension(valueInMm) {
  const unit = projectState.annotationSettings.unit;
  if (unit === "cm") return `${(valueInMm / 10).toFixed(1)} cm`;
  if (unit === "m") return `${(valueInMm / 1000).toFixed(2)} m`;
  return `${Math.round(valueInMm)} mm`;
}

function formatSize(widthMm, heightMm) {
  return `${formatDimension(widthMm)} x ${formatDimension(heightMm)}`;
}

function getStructureLabel(structure, index) {
  const settings = projectState.annotationSettings;
  const parts = [];
  const numberText = `${index}.`;
  const nameText = structure.name || structure.type || "未命名结构";
  const sizeText = formatSize(structure.realWidth, structure.realHeight);

  if (settings.displayFormat === "只显示尺寸") return settings.showStructureDimensions ? sizeText : "";
  if (settings.displayFormat === "名称 + 尺寸" || settings.displayFormat === "显示名称 + 尺寸") {
    if (settings.showStructureNames) parts.push(nameText);
    if (settings.showStructureDimensions) parts.push(sizeText);
    return parts.join("  ");
  }

  if (settings.showStructureNumbers) parts.push(numberText);
  if (settings.showStructureNames) parts.push(nameText);
  if (settings.showStructureDimensions) parts.push(sizeText);
  return parts.join("  ");
}

function updateAnnotationSettings() {
  projectState.annotationSettings.unit = elements.annotationUnit.value;
  projectState.annotationSettings.displayFormat = elements.annotationFormat.value;
  projectState.annotationSettings.showTotalDimensions = elements.showTotalDimensions.checked;
  projectState.annotationSettings.showStructureDimensions = elements.showStructureDimensions.checked;
  projectState.annotationSettings.showStructureNames = elements.showStructureNames.checked;
  projectState.annotationSettings.showStructureNumbers = elements.showStructureNumbers.checked;
  renderCanvas();
  renderStructureList();
  generateAllViews();
}

function renderAnnotationControls() {
  elements.annotationUnit.value = projectState.annotationSettings.unit;
  elements.annotationFormat.value = projectState.annotationSettings.displayFormat;
  elements.showTotalDimensions.checked = projectState.annotationSettings.showTotalDimensions;
  elements.showStructureDimensions.checked = projectState.annotationSettings.showStructureDimensions;
  elements.showStructureNames.checked = projectState.annotationSettings.showStructureNames;
  elements.showStructureNumbers.checked = projectState.annotationSettings.showStructureNumbers;
}

function calculateScale() {
  const image = projectState.image;
  if (!image.displayWidth || !image.displayHeight) {
    return { scaleX: 0, scaleY: 0 };
  }

  return {
    scaleX: projectState.dimensions.totalWidth / image.displayWidth,
    scaleY: projectState.dimensions.totalHeight / image.displayHeight
  };
}

function calculateStructureRealSize(structure) {
  normalizeStructureRatiosIfNeeded(structure);
  if (!hasValidRatios(structure)) syncRatiosFromCanvas(structure);
  return {
    realWidth: Math.round((structure.widthRatio || 0) * projectState.dimensions.totalWidth),
    realHeight: Math.round((structure.heightRatio || 0) * projectState.dimensions.totalHeight)
  };
}

function updateAllStructureDimensions() {
  projectState.structures.forEach((structure) => {
    const realSize = calculateStructureRealSize(structure);
    structure.realWidth = realSize.realWidth;
    structure.realHeight = realSize.realHeight;
  });
}

function syncRatiosFromCanvas(structure) {
  const imageBox = getMainCanvasImageBox();
  if (!imageBox.width || !imageBox.height) return;

  structure.xRatio = clamp((structure.x - imageBox.x) / imageBox.width, 0, 1);
  structure.yRatio = clamp((structure.y - imageBox.y) / imageBox.height, 0, 1);
  structure.widthRatio = clamp(structure.width / imageBox.width, 0, 1 - structure.xRatio);
  structure.heightRatio = clamp(structure.height / imageBox.height, 0, 1 - structure.yRatio);
}

function syncCanvasFromRatios(structure) {
  if (!hasValidRatios(structure)) return;
  const rect = getRectFromRatios(structure, getMainCanvasImageBox());
  structure.x = Math.round(rect.x);
  structure.y = Math.round(rect.y);
  structure.width = Math.round(rect.width);
  structure.height = Math.round(rect.height);
}

function getRectFromRatios(structure, targetImageBox) {
  normalizeStructureRatiosIfNeeded(structure);
  const boxWidth = targetImageBox.width ?? targetImageBox.w;
  const boxHeight = targetImageBox.height ?? targetImageBox.h;
  return {
    x: targetImageBox.x + structure.xRatio * boxWidth,
    y: targetImageBox.y + structure.yRatio * boxHeight,
    width: structure.widthRatio * boxWidth,
    height: structure.heightRatio * boxHeight
  };
}

function updateStructureRatios(structure) {
  syncRatiosFromCanvas(structure);
}

function applyStructureRatios(structure, targetImageBox) {
  return getRectFromRatios(structure, targetImageBox);
}

function normalizeAllStructures() {
  projectState.structures.forEach((structure) => {
    if (!hasValidRatios(structure)) {
      syncRatiosFromCanvas(structure);
    } else {
      syncCanvasFromRatios(structure);
    }
    const realSize = calculateStructureRealSize(structure);
    structure.realWidth = realSize.realWidth;
    structure.realHeight = realSize.realHeight;
  });
}

function normalizeStructureRatiosIfNeeded(structure) {
  if (hasValidRatios(structure)) return;
  syncRatiosFromCanvas(structure);
}

function hasValidRatios(structure) {
  return ["xRatio", "yRatio", "widthRatio", "heightRatio"].every((key) => Number.isFinite(structure[key]))
    && structure.widthRatio > 0
    && structure.heightRatio > 0;
}

function applyRatiosToWorkspaceStructure(structure) {
  syncCanvasFromRatios(structure);
}

function getMainCanvasImageBox() {
  return {
    x: 0,
    y: 0,
    width: elements.mainCanvas.width,
    height: elements.mainCanvas.height
  };
}

function logStructureDebug(structure) {
  console.log({
    name: structure.name,
    x: structure.x,
    y: structure.y,
    width: structure.width,
    height: structure.height,
    xRatio: structure.xRatio,
    yRatio: structure.yRatio,
    widthRatio: structure.widthRatio,
    heightRatio: structure.heightRatio,
    realWidth: structure.realWidth,
    realHeight: structure.realHeight
  });
}

function calculateMeasurementLength(measurement) {
  const dxMm = (measurement.endXRatio - measurement.startXRatio) * projectState.dimensions.totalWidth;
  const dyMm = (measurement.endYRatio - measurement.startYRatio) * projectState.dimensions.totalHeight;
  return Math.round(Math.sqrt(dxMm * dxMm + dyMm * dyMm));
}

function getMeasurementDisplayValue(measurement) {
  const valueMm = Number.isFinite(measurement.manualValueMm) && measurement.manualValueMm > 0
    ? measurement.manualValueMm
    : measurement.estimatedValueMm;
  return {
    valueMm,
    isManual: Number.isFinite(measurement.manualValueMm) && measurement.manualValueMm > 0
  };
}

function formatMeasurementValue(valueMm, unit) {
  if (unit === "cm") return `${(valueMm / 10).toFixed(1)} cm`;
  if (unit === "m") return `${(valueMm / 1000).toFixed(2)} m`;
  return `${Math.round(valueMm)} mm`;
}

function formatMeasurementLabel(measurement) {
  const display = getMeasurementDisplayValue(measurement);
  const prefix = display.isManual ? "" : "约 ";
  const name = measurement.name ? `${measurement.name} ` : "";
  return `${name}${prefix}${formatMeasurementValue(display.valueMm, measurement.unit || projectState.annotationSettings.unit)}`;
}

function getMeasurementPoints(measurement, imageBox) {
  const boxWidth = imageBox.width ?? imageBox.w;
  const boxHeight = imageBox.height ?? imageBox.h;
  return {
    startX: imageBox.x + measurement.startXRatio * boxWidth,
    startY: imageBox.y + measurement.startYRatio * boxHeight,
    endX: imageBox.x + measurement.endXRatio * boxWidth,
    endY: imageBox.y + measurement.endYRatio * boxHeight
  };
}

function drawMeasurementLine(context, measurement, imageBox, options = {}) {
  if (!measurement.visible) return;

  const points = getMeasurementPoints(measurement, imageBox);
  const selected = options.selected || measurement.id === projectState.selectedMeasurementId;
  const dx = points.endX - points.startX;
  const dy = points.endY - points.startY;
  const length = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  const nx = -dy / length;
  const ny = dx / length;
  const tick = 8;
  const label = formatMeasurementLabel(measurement);
  const midX = (points.startX + points.endX) / 2;
  const midY = (points.startY + points.endY) / 2;

  context.save();
  context.strokeStyle = "#cc3344";
  context.fillStyle = "#cc3344";
  context.lineWidth = selected ? 3 : 2;
  context.beginPath();
  context.moveTo(points.startX, points.startY);
  context.lineTo(points.endX, points.endY);
  context.moveTo(points.startX - nx * tick, points.startY - ny * tick);
  context.lineTo(points.startX + nx * tick, points.startY + ny * tick);
  context.moveTo(points.endX - nx * tick, points.endY - ny * tick);
  context.lineTo(points.endX + nx * tick, points.endY + ny * tick);
  context.stroke();

  context.font = "700 12px Microsoft YaHei, Arial";
  const textWidth = context.measureText(label).width;
  const labelX = midX - textWidth / 2 - 5;
  const labelY = midY - 22;
  context.fillStyle = "rgba(255, 255, 255, 0.86)";
  context.fillRect(labelX, labelY, textWidth + 10, 18);
  context.strokeStyle = "rgba(204, 51, 68, 0.35)";
  context.strokeRect(labelX, labelY, textWidth + 10, 18);
  context.fillStyle = "#cc3344";
  context.fillText(label, labelX + 5, labelY + 13);

  if (selected && options.handles !== false) {
    drawMeasurementHandle(context, points.startX, points.startY);
    drawMeasurementHandle(context, points.endX, points.endY);
  }
  context.restore();
}

function drawMeasurementHandle(context, x, y) {
  context.fillStyle = "#ffffff";
  context.strokeStyle = "#cc3344";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(x, y, 5, 0, Math.PI * 2);
  context.fill();
  context.stroke();
}

function createMeasurementFromPoints(startPoint, endPoint) {
  const imageBox = getMainCanvasImageBox();
  const order = projectState.measurements.length + 1;
  const startRatios = getPointRatios(startPoint, imageBox);
  const endRatios = getPointRatios(endPoint, imageBox);
  const measurement = {
    id: `measurement-${Date.now()}-${order}`,
    name: `尺寸线 ${order}`,
    startXRatio: startRatios.xRatio,
    startYRatio: startRatios.yRatio,
    endXRatio: endRatios.xRatio,
    endYRatio: endRatios.yRatio,
    estimatedValueMm: 0,
    manualValueMm: null,
    unit: projectState.annotationSettings.unit,
    note: "",
    visible: true,
    selected: false
  };
  measurement.estimatedValueMm = calculateMeasurementLength(measurement);
  return measurement;
}

function updateMeasurementEndpointFromCanvas(measurement, handle, point) {
  const imageBox = getMainCanvasImageBox();
  const ratios = getPointRatios(point, imageBox);
  const xRatio = ratios.xRatio;
  const yRatio = ratios.yRatio;
  if (handle === "start") {
    measurement.startXRatio = xRatio;
    measurement.startYRatio = yRatio;
  } else {
    measurement.endXRatio = xRatio;
    measurement.endYRatio = yRatio;
  }
  measurement.estimatedValueMm = calculateMeasurementLength(measurement);
}

function getPointRatios(point, imageBox = getMainCanvasImageBox()) {
  if (Number.isFinite(point.xRatio) && Number.isFinite(point.yRatio)) {
    return { xRatio: point.xRatio, yRatio: point.yRatio };
  }
  return {
    xRatio: clamp((point.x - imageBox.x) / imageBox.width, 0, 1),
    yRatio: clamp((point.y - imageBox.y) / imageBox.height, 0, 1)
  };
}

function findNearestMeasurementEndpoint(point, threshold = 10) {
  const imageBox = getMainCanvasImageBox();
  let nearest = null;

  projectState.measurements.forEach((measurement) => {
    const points = getMeasurementPoints(measurement, imageBox);
    [
      {
        handle: "start",
        x: points.startX,
        y: points.startY,
        xRatio: measurement.startXRatio,
        yRatio: measurement.startYRatio
      },
      {
        handle: "end",
        x: points.endX,
        y: points.endY,
        xRatio: measurement.endXRatio,
        yRatio: measurement.endYRatio
      }
    ].forEach((endpoint) => {
      const distance = distanceBetweenPoints(point.x, point.y, endpoint.x, endpoint.y);
      if (distance <= threshold && (!nearest || distance < nearest.distance)) {
        nearest = { measurement, distance, ...endpoint };
      }
    });
  });

  return nearest;
}

function getSnappedPoint(point) {
  const nearest = findNearestMeasurementEndpoint(point, 10);
  if (!nearest) return point;
  return {
    x: nearest.x,
    y: nearest.y,
    xRatio: nearest.xRatio,
    yRatio: nearest.yRatio,
    snapped: true
  };
}

function drawSnapHint(context, point) {
  if (!point) return;
  context.save();
  context.strokeStyle = "#cc3344";
  context.fillStyle = "rgba(255, 255, 255, 0.92)";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(point.x, point.y, 9, 0, Math.PI * 2);
  context.stroke();
  context.font = "12px Microsoft YaHei, Arial";
  const text = "吸附到已有端点";
  const textWidth = context.measureText(text).width;
  context.fillRect(point.x + 12, point.y - 24, textWidth + 10, 18);
  context.fillStyle = "#cc3344";
  context.fillText(text, point.x + 17, point.y - 11);
  context.restore();
}

function getSelectedMeasurement() {
  return projectState.measurements.find((measurement) => measurement.id === projectState.selectedMeasurementId) || null;
}

function selectMeasurement(id) {
  projectState.selectedMeasurementId = id;
  projectState.selectedStructureId = null;
  projectState.measurements.forEach((measurement) => {
    measurement.selected = measurement.id === id;
  });
  renderCanvas();
  renderStructureList();
  renderMeasurementList();
  renderEditor();
  renderMeasurementEditor();
  generateAllViews();
}

function handleCanvasMouseDown(event) {
  if (!projectState.image.src || interaction.pendingStructure) return;

  const point = getCanvasPoint(event);

  if (projectState.activeTool === "measurement") {
    handleMeasurementMouseDown(point, event);
    return;
  }

  const hit = hitTest(point.x, point.y);

  if (hit.structure) {
    selectStructure(hit.structure.id);
    if (hit.structure.locked) return;

    interaction.mode = hit.handle ? "resize" : "move";
    interaction.activeHandle = hit.handle;
    interaction.startX = point.x;
    interaction.startY = point.y;
    interaction.lastX = point.x;
    interaction.lastY = point.y;
    return;
  }

  projectState.selectedStructureId = null;
  projectState.selectedMeasurementId = null;
  renderStructureList();
  renderMeasurementList();
  renderEditor();
  renderMeasurementEditor();
  interaction.mode = "draw";
  interaction.startX = point.x;
  interaction.startY = point.y;
  interaction.lastX = point.x;
  interaction.lastY = point.y;
  interaction.draftStructure = {
    x: point.x,
    y: point.y,
    width: 0,
    height: 0
  };
  renderCanvas();
}

function handleCanvasMouseMove(event) {
  const point = getCanvasPoint(event);
  if (projectState.activeTool === "measurement" && interaction.mode !== "measurement-resize") {
    const snappedPoint = event.shiftKey ? point : getSnappedPoint(point);
    interaction.snapHintPoint = snappedPoint.snapped ? snappedPoint : null;
    interaction.measurementPreviewPoint = interaction.measurementStart ? snappedPoint : null;
    renderCanvas();
  }

  if (interaction.mode === "idle") return;

  const selected = getSelectedStructure();

  if (interaction.mode === "measurement-resize") {
    const measurement = getSelectedMeasurement();
    if (!measurement) return;
    updateMeasurementEndpointFromCanvas(measurement, interaction.activeMeasurementHandle, point);
    renderCanvas();
    renderMeasurementList();
    renderMeasurementEditor();
    generateAllViews();
    return;
  }

  if (interaction.mode === "draw") {
    interaction.lastX = clamp(point.x, 0, elements.mainCanvas.width);
    interaction.lastY = clamp(point.y, 0, elements.mainCanvas.height);
    interaction.draftStructure = normalizeRect(interaction.startX, interaction.startY, interaction.lastX, interaction.lastY);
    renderCanvas();
    return;
  }

  if (interaction.mode === "move" && selected) {
    const dx = point.x - interaction.lastX;
    const dy = point.y - interaction.lastY;
    selected.x = clamp(selected.x + dx, 0, elements.mainCanvas.width - selected.width);
    selected.y = clamp(selected.y + dy, 0, elements.mainCanvas.height - selected.height);
    interaction.lastX = point.x;
    interaction.lastY = point.y;
    refreshAfterStructureChange(selected);
    return;
  }

  if (interaction.mode === "resize" && selected) {
    resizeStructure(selected, point.x, point.y, interaction.activeHandle);
    refreshAfterStructureChange(selected);
  }
}

function handleCanvasMouseUp() {
  if (interaction.mode === "measurement-resize") {
    interaction.mode = "idle";
    interaction.activeMeasurementHandle = null;
    return;
  }

  if (interaction.mode === "draw" && interaction.draftStructure) {
    const rect = interaction.draftStructure;
    if (rect.width >= MIN_STRUCTURE_SIZE && rect.height >= MIN_STRUCTURE_SIZE) {
      interaction.pendingStructure = createStructureFromRect(rect);
      showTypePopover(rect.x + rect.width, rect.y + rect.height);
    }
  }

  interaction.mode = "idle";
  interaction.activeHandle = null;
  interaction.draftStructure = null;
  renderCanvas();
}

function handleMeasurementMouseDown(point, event) {
  if (event.altKey) {
    const hit = hitTestMeasurement(point.x, point.y);
    if (!hit.measurement) return;
    selectMeasurement(hit.measurement.id);
    if (hit.handle) {
      interaction.mode = "measurement-resize";
      interaction.activeMeasurementHandle = hit.handle;
    }
    return;
  }

  const activePoint = event.shiftKey ? point : getSnappedPoint(point);
  interaction.snapHintPoint = activePoint.snapped ? activePoint : null;

  if (!interaction.measurementStart) {
    interaction.measurementStart = activePoint;
    interaction.measurementPreviewPoint = null;
    renderCanvas();
    return;
  }

  const distance = Math.sqrt(
    (activePoint.x - interaction.measurementStart.x) ** 2
    + (activePoint.y - interaction.measurementStart.y) ** 2
  );
  if (distance < 8) return;

  const measurement = createMeasurementFromPoints(interaction.measurementStart, activePoint);
  projectState.measurements.push(measurement);
  projectState.selectedMeasurementId = measurement.id;
  projectState.selectedStructureId = null;
  interaction.measurementStart = null;
  interaction.measurementPreviewPoint = null;
  selectMeasurement(measurement.id);
}

function createStructureFromRect(rect) {
  const order = projectState.structures.length + 1;
  const structure = {
    id: `structure-${Date.now()}-${order}`,
    name: `结构 ${order}`,
    type: STRUCTURE_TYPES[0],
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height),
    xRatio: 0,
    yRatio: 0,
    widthRatio: 0,
    heightRatio: 0,
    realWidth: 0,
    realHeight: 0,
    note: "",
    locked: false,
    visible: true
  };
  syncRatiosFromCanvas(structure);
  const realSize = calculateStructureRealSize(structure);
  structure.realWidth = realSize.realWidth;
  structure.realHeight = realSize.realHeight;
  return structure;
}

function showTypePopover(canvasX, canvasY) {
  const canvasRect = elements.mainCanvas.getBoundingClientRect();
  elements.newStructureType.value = STRUCTURE_TYPES[0];
  elements.typePopover.hidden = false;
  elements.typePopover.style.left = `${Math.min(window.innerWidth - 240, canvasRect.left + canvasX + 10)}px`;
  elements.typePopover.style.top = `${Math.min(window.innerHeight - 140, canvasRect.top + canvasY + 10)}px`;
}

function confirmPendingStructure() {
  if (!interaction.pendingStructure) return;

  interaction.pendingStructure.type = elements.newStructureType.value;
  interaction.pendingStructure.name = `${interaction.pendingStructure.type} ${projectState.structures.length + 1}`;
  projectState.structures.push(interaction.pendingStructure);
  projectState.selectedStructureId = interaction.pendingStructure.id;
  interaction.pendingStructure = null;
  elements.typePopover.hidden = true;
  refreshAfterStructureChange(getSelectedStructure());
}

function resizeStructure(structure, pointerX, pointerY, handle) {
  const right = structure.x + structure.width;
  const bottom = structure.y + structure.height;
  let nextX = structure.x;
  let nextY = structure.y;
  let nextRight = right;
  let nextBottom = bottom;

  if (handle.includes("w")) nextX = clamp(pointerX, 0, right - MIN_STRUCTURE_SIZE);
  if (handle.includes("e")) nextRight = clamp(pointerX, structure.x + MIN_STRUCTURE_SIZE, elements.mainCanvas.width);
  if (handle.includes("n")) nextY = clamp(pointerY, 0, bottom - MIN_STRUCTURE_SIZE);
  if (handle.includes("s")) nextBottom = clamp(pointerY, structure.y + MIN_STRUCTURE_SIZE, elements.mainCanvas.height);

  structure.x = Math.round(nextX);
  structure.y = Math.round(nextY);
  structure.width = Math.round(nextRight - nextX);
  structure.height = Math.round(nextBottom - nextY);
  syncRatiosFromCanvas(structure);
}

function renderCanvas() {
  const canvas = elements.mainCanvas;
  mainContext.clearRect(0, 0, canvas.width, canvas.height);
  mainContext.fillStyle = "#ffffff";
  mainContext.fillRect(0, 0, canvas.width, canvas.height);

  if (projectState.image.src) {
    mainContext.drawImage(imageElement, 0, 0, canvas.width, canvas.height);
    elements.emptyCanvasHint.style.display = "none";
    elements.canvasStatus.textContent = `图片显示尺寸：${canvas.width} x ${canvas.height} px`;
  } else {
    elements.emptyCanvasHint.style.display = "grid";
    elements.canvasStatus.textContent = "未上传图片";
  }

  projectState.structures.forEach((structure, index) => drawStructureBox(mainContext, structure, index + 1));
  projectState.measurements.forEach((measurement) => {
    drawMeasurementLine(mainContext, measurement, getMainCanvasImageBox());
  });

  if (interaction.measurementStart) {
    mainContext.save();
    mainContext.fillStyle = "#cc3344";
    mainContext.beginPath();
    mainContext.arc(interaction.measurementStart.x, interaction.measurementStart.y, 5, 0, Math.PI * 2);
    mainContext.fill();
    mainContext.font = "12px Microsoft YaHei, Arial";
    mainContext.fillText("点击终点生成尺寸线", interaction.measurementStart.x + 10, interaction.measurementStart.y - 8);
    mainContext.restore();
  }

  if (interaction.measurementStart && interaction.measurementPreviewPoint) {
    drawDraftMeasurementLine(mainContext, interaction.measurementStart, interaction.measurementPreviewPoint);
  }

  if (projectState.activeTool === "measurement") {
    drawSnapHint(mainContext, interaction.snapHintPoint);
  }

  if (interaction.draftStructure) {
    drawDashedRect(mainContext, interaction.draftStructure, "#14805e");
  }
}

function drawDraftMeasurementLine(context, startPoint, endPoint) {
  context.save();
  context.strokeStyle = "rgba(204, 51, 68, 0.75)";
  context.lineWidth = 2;
  context.setLineDash([6, 5]);
  context.beginPath();
  context.moveTo(startPoint.x, startPoint.y);
  context.lineTo(endPoint.x, endPoint.y);
  context.stroke();
  context.setLineDash([]);
  drawMeasurementHandle(context, endPoint.x, endPoint.y);
  context.restore();
}

function drawStructureBox(context, structure, index) {
  const selected = structure.id === projectState.selectedStructureId;
  context.save();
  context.lineWidth = selected ? 3 : 2;
  context.strokeStyle = selected ? "#1769e0" : "#0f766e";
  context.fillStyle = selected ? "rgba(23, 105, 224, 0.10)" : "rgba(15, 118, 110, 0.08)";
  context.fillRect(structure.x, structure.y, structure.width, structure.height);
  context.strokeRect(structure.x, structure.y, structure.width, structure.height);

  context.fillStyle = selected ? "#1769e0" : "#0f766e";
  context.fillRect(structure.x, Math.max(0, structure.y - 24), Math.min(190, Math.max(80, structure.name.length * 13)), 24);
  context.fillStyle = "#fff";
  context.font = "13px Microsoft YaHei, Arial";
  context.fillText(`${index}. ${structure.name}`, structure.x + 7, Math.max(16, structure.y - 8));

  context.fillStyle = "#1f2933";
  context.font = "12px Microsoft YaHei, Arial";
  context.fillText(formatSize(structure.realWidth, structure.realHeight), structure.x + 7, structure.y + structure.height - 9);

  if (selected) {
    drawResizeHandles(context, structure);
  }

  context.restore();
}

function drawResizeHandles(context, structure) {
  getHandles(structure).forEach((handle) => {
    context.fillStyle = "#ffffff";
    context.strokeStyle = "#1769e0";
    context.lineWidth = 2;
    context.fillRect(handle.x - HANDLE_SIZE / 2, handle.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
    context.strokeRect(handle.x - HANDLE_SIZE / 2, handle.y - HANDLE_SIZE / 2, HANDLE_SIZE, HANDLE_SIZE);
  });
}

function drawDashedRect(context, rect, color) {
  context.save();
  context.setLineDash([7, 5]);
  context.lineWidth = 2;
  context.strokeStyle = color;
  context.strokeRect(rect.x, rect.y, rect.width, rect.height);
  context.restore();
}

function renderStructureList() {
  elements.structureCount.textContent = projectState.structures.length;
  elements.structureList.innerHTML = "";

  if (!projectState.structures.length) {
    const empty = document.createElement("div");
    empty.className = "editor-empty";
    empty.textContent = "还没有结构区域，请在图片上拖拽框选。";
    elements.structureList.appendChild(empty);
    return;
  }

  projectState.structures.forEach((structure, index) => {
    const item = document.createElement("div");
    item.className = `structure-item${structure.id === projectState.selectedStructureId ? " is-selected" : ""}`;
    item.addEventListener("click", () => selectStructure(structure.id));
    item.innerHTML = `
      <div class="structure-main">
        <div>
          <div class="structure-name">${index + 1}. ${escapeHTML(structure.name)}</div>
          <div class="structure-meta">${escapeHTML(structure.type)} · ${escapeHTML(formatSize(structure.realWidth, structure.realHeight))}</div>
        </div>
        <div class="structure-actions">
          <button class="icon-btn" type="button" title="编辑">编</button>
          <button class="icon-btn delete-btn" type="button" title="删除">删</button>
        </div>
      </div>
    `;
    item.querySelector(".delete-btn").addEventListener("click", (event) => {
      event.stopPropagation();
      deleteStructure(structure.id);
    });
    item.querySelector(".icon-btn").addEventListener("click", (event) => {
      event.stopPropagation();
      selectStructure(structure.id);
    });
    elements.structureList.appendChild(item);
  });
}

function renderMeasurementList() {
  elements.measurementCount.textContent = projectState.measurements.length;
  elements.measurementList.innerHTML = "";

  if (!projectState.measurements.length) {
    const empty = document.createElement("div");
    empty.className = "editor-empty";
    empty.textContent = "还没有尺寸线，请切换到尺寸线标注工具后点击起点和终点。";
    elements.measurementList.appendChild(empty);
    return;
  }

  projectState.measurements.forEach((measurement, index) => {
    const item = document.createElement("div");
    item.className = `structure-item${measurement.id === projectState.selectedMeasurementId ? " is-selected" : ""}`;
    item.addEventListener("click", () => selectMeasurement(measurement.id));
    item.innerHTML = `
      <div class="structure-main">
        <div>
          <div class="structure-name">${index + 1}. ${escapeHTML(measurement.name)}</div>
          <div class="structure-meta">${escapeHTML(formatMeasurementLabel(measurement))}</div>
        </div>
        <div class="structure-actions">
          <button class="icon-btn" type="button" title="编辑">编</button>
          <button class="icon-btn delete-btn" type="button" title="删除">删</button>
        </div>
      </div>
    `;
    item.querySelector(".delete-btn").addEventListener("click", (event) => {
      event.stopPropagation();
      deleteMeasurement(measurement.id);
    });
    item.querySelector(".icon-btn").addEventListener("click", (event) => {
      event.stopPropagation();
      selectMeasurement(measurement.id);
    });
    elements.measurementList.appendChild(item);
  });
}

function renderEditor() {
  const selected = getSelectedStructure();
  elements.editorPanel.classList.toggle("is-disabled", !selected);
  if (!selected) return;

  ensureSelectOption(elements.editType, selected.type);
  elements.editName.value = selected.name;
  elements.editType.value = selected.type;
  elements.editNote.value = selected.note;
  elements.editLocked.checked = selected.locked;
  elements.editVisible.checked = selected.visible;
}

function renderMeasurementEditor() {
  const selected = getSelectedMeasurement();
  elements.measurementEditorPanel.classList.toggle("is-disabled", !selected);
  if (!selected) return;

  elements.editMeasurementName.value = selected.name;
  elements.editMeasurementValue.value = Number.isFinite(selected.manualValueMm) && selected.manualValueMm > 0
    ? convertMmToUnitValue(selected.manualValueMm, selected.unit)
    : "";
  elements.editMeasurementUnit.value = selected.unit || projectState.annotationSettings.unit;
  elements.editMeasurementNote.value = selected.note || "";
  elements.editMeasurementVisible.checked = selected.visible;
}

function updateMeasurementFromEditor() {
  const selected = getSelectedMeasurement();
  if (!selected) return;

  selected.name = elements.editMeasurementName.value.trim() || selected.name;
  selected.unit = elements.editMeasurementUnit.value;
  selected.note = elements.editMeasurementNote.value;
  selected.visible = elements.editMeasurementVisible.checked;
  const manualValue = Number(elements.editMeasurementValue.value);
  selected.manualValueMm = Number.isFinite(manualValue) && manualValue > 0
    ? convertUnitValueToMm(manualValue, selected.unit)
    : null;
  selected.estimatedValueMm = calculateMeasurementLength(selected);
  renderCanvas();
  renderMeasurementList();
  renderMeasurementEditor();
  generateAllViews();
}

function convertUnitValueToMm(value, unit) {
  if (unit === "cm") return value * 10;
  if (unit === "m") return value * 1000;
  return value;
}

function convertMmToUnitValue(valueMm, unit) {
  if (unit === "cm") return Number((valueMm / 10).toFixed(1));
  if (unit === "m") return Number((valueMm / 1000).toFixed(2));
  return Math.round(valueMm);
}

function ensureSelectOption(select, value) {
  if (!value || [...select.options].some((option) => option.value === value)) return;
  const option = document.createElement("option");
  option.value = value;
  option.textContent = value;
  select.appendChild(option);
}

function updateSelectedFromEditor() {
  const selected = getSelectedStructure();
  if (!selected) return;

  selected.name = elements.editName.value.trim() || selected.name;
  selected.type = elements.editType.value;
  selected.note = elements.editNote.value;
  selected.locked = elements.editLocked.checked;
  selected.visible = elements.editVisible.checked;
  refreshAfterStructureChange(selected);
}

function selectStructure(id) {
  projectState.selectedStructureId = id;
  projectState.selectedMeasurementId = null;
  projectState.measurements.forEach((measurement) => {
    measurement.selected = false;
  });
  renderCanvas();
  renderStructureList();
  renderMeasurementList();
  renderEditor();
  renderMeasurementEditor();
  if (getSelectedStructure()) logStructureDebug(getSelectedStructure());
}

function deleteStructure(id) {
  projectState.structures = projectState.structures.filter((structure) => structure.id !== id);
  if (projectState.selectedStructureId === id) projectState.selectedStructureId = null;
  normalizeAllStructures();
  renderCanvas();
  renderStructureList();
  renderEditor();
  generateAllViews();
}

function deleteMeasurement(id) {
  projectState.measurements = projectState.measurements.filter((measurement) => measurement.id !== id);
  if (projectState.selectedMeasurementId === id) projectState.selectedMeasurementId = null;
  renderCanvas();
  renderMeasurementList();
  renderMeasurementEditor();
  generateAllViews();
}

function undoLastStructure() {
  projectState.structures.pop();
  const lastStructure = projectState.structures[projectState.structures.length - 1];
  projectState.selectedStructureId = lastStructure ? lastStructure.id : null;
  renderCanvas();
  renderStructureList();
  renderEditor();
  generateAllViews();
}

function clearStructures() {
  projectState.structures = [];
  projectState.measurements = [];
  projectState.selectedStructureId = null;
  projectState.selectedMeasurementId = null;
  interaction.measurementStart = null;
  interaction.measurementPreviewPoint = null;
  interaction.snapHintPoint = null;
  renderCanvas();
  renderStructureList();
  renderMeasurementList();
  renderEditor();
  renderMeasurementEditor();
  generateAllViews();
}

function clearProject() {
  projectState.image = {
    src: "",
    naturalWidth: 0,
    naturalHeight: 0,
    displayWidth: 0,
    displayHeight: 0
  };
  projectState.materialType = "堆头";
  projectState.dimensions = {
    totalWidth: 1000,
    totalHeight: 1800,
    totalDepth: 400,
    boardThickness: 5
  };
  projectState.annotationSettings = {
    unit: "mm",
    displayFormat: "编号 + 名称 + 尺寸",
    showTotalDimensions: true,
    showStructureDimensions: true,
    showStructureNames: true,
    showStructureNumbers: true
  };
  projectState.structures = [];
  projectState.measurements = [];
  projectState.activeTool = "structure";
  projectState.selectedStructureId = null;
  projectState.selectedMeasurementId = null;
  imageElement.removeAttribute("src");
  if (typeof localStorage !== "undefined") localStorage.removeItem(STORAGE_KEY);
  elements.imageInput.value = "";
  elements.materialType.value = "堆头";
  elements.totalWidth.value = 1000;
  elements.totalHeight.value = 1800;
  elements.totalDepth.value = 400;
  elements.boardThickness.value = 5;
  renderAnnotationControls();
  setActiveTool("structure");
  resizeMainCanvas();
  renderCanvas();
  renderStructureList();
  renderMeasurementList();
  renderEditor();
  renderMeasurementEditor();
  generateAllViews();
}

function handleKeyDown(event) {
  if (event.key === "Escape" && interaction.measurementStart) {
    interaction.measurementStart = null;
    interaction.measurementPreviewPoint = null;
    interaction.snapHintPoint = null;
    renderCanvas();
    return;
  }

  if ((event.key === "Delete" || event.key === "Backspace") && (projectState.selectedStructureId || projectState.selectedMeasurementId)) {
    const targetTag = document.activeElement?.tagName?.toLowerCase();
    if (["input", "textarea", "select"].includes(targetTag)) return;
    if (projectState.selectedMeasurementId) {
      deleteMeasurement(projectState.selectedMeasurementId);
    } else {
      deleteStructure(projectState.selectedStructureId);
    }
  }
}

function getSelectedStructure() {
  return projectState.structures.find((structure) => structure.id === projectState.selectedStructureId) || null;
}

function getCanvasPoint(event) {
  const rect = elements.mainCanvas.getBoundingClientRect();
  const scaleX = elements.mainCanvas.width / rect.width;
  const scaleY = elements.mainCanvas.height / rect.height;
  return {
    x: clamp((event.clientX - rect.left) * scaleX, 0, elements.mainCanvas.width),
    y: clamp((event.clientY - rect.top) * scaleY, 0, elements.mainCanvas.height)
  };
}

function hitTest(x, y) {
  for (let index = projectState.structures.length - 1; index >= 0; index -= 1) {
    const structure = projectState.structures[index];
    const handle = getHandleAtPoint(structure, x, y);
    if (handle) return { structure, handle };
    if (pointInRect(x, y, structure)) return { structure, handle: null };
  }
  return { structure: null, handle: null };
}

function hitTestMeasurement(x, y) {
  const imageBox = getMainCanvasImageBox();
  for (let index = projectState.measurements.length - 1; index >= 0; index -= 1) {
    const measurement = projectState.measurements[index];
    const points = getMeasurementPoints(measurement, imageBox);
    if (distanceBetweenPoints(x, y, points.startX, points.startY) <= 10) {
      return { measurement, handle: "start" };
    }
    if (distanceBetweenPoints(x, y, points.endX, points.endY) <= 10) {
      return { measurement, handle: "end" };
    }
    if (distanceToSegment(x, y, points.startX, points.startY, points.endX, points.endY) <= 7) {
      return { measurement, handle: null };
    }
  }
  return { measurement: null, handle: null };
}

function distanceBetweenPoints(x1, y1, x2, y2) {
  return Math.sqrt((x1 - x2) ** 2 + (y1 - y2) ** 2);
}

function distanceToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return distanceBetweenPoints(px, py, x1, y1);
  const t = clamp(((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy), 0, 1);
  return distanceBetweenPoints(px, py, x1 + t * dx, y1 + t * dy);
}

function getHandleAtPoint(structure, x, y) {
  if (structure.id !== projectState.selectedStructureId) return null;
  return getHandles(structure).find((handle) => {
    return Math.abs(x - handle.x) <= HANDLE_SIZE && Math.abs(y - handle.y) <= HANDLE_SIZE;
  })?.name || null;
}

function getHandles(structure) {
  const x = structure.x;
  const y = structure.y;
  const right = structure.x + structure.width;
  const bottom = structure.y + structure.height;
  const midX = structure.x + structure.width / 2;
  const midY = structure.y + structure.height / 2;
  return [
    { name: "nw", x, y },
    { name: "n", x: midX, y },
    { name: "ne", x: right, y },
    { name: "e", x: right, y: midY },
    { name: "se", x: right, y: bottom },
    { name: "s", x: midX, y: bottom },
    { name: "sw", x, y: bottom },
    { name: "w", x, y: midY }
  ];
}

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.width && y >= rect.y && y <= rect.y + rect.height;
}

function normalizeRect(startX, startY, endX, endY) {
  return {
    x: Math.min(startX, endX),
    y: Math.min(startY, endY),
    width: Math.abs(endX - startX),
    height: Math.abs(endY - startY)
  };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function generateAllViews() {
  normalizeAllStructures();
  updateAllStructureDimensions();
  updateAllMeasurementLengths();
  generateAnnotatedImage();
  generateFrontView();
  generateSideView();
  generateTopView();
  saveProjectState();
}

function updateAllMeasurementLengths() {
  projectState.measurements.forEach((measurement) => {
    measurement.estimatedValueMm = calculateMeasurementLength(measurement);
  });
}

function generateAnnotatedImage() {
  const canvas = elements.annotatedCanvas;
  const context = canvas.getContext("2d");
  clearOutputCanvas(context, canvas, "标注后的原图");

  if (!projectState.image.src) {
    drawEmptyOutput(context, canvas, "上传图片后生成标注原图");
    return;
  }

  const box = getFitBox(canvas.width, canvas.height, projectState.image.naturalWidth, projectState.image.naturalHeight, 54);
  context.drawImage(imageElement, box.x, box.y, box.width, box.height);
  if (projectState.annotationSettings.showTotalDimensions) {
    drawDimensionLine(context, box.x, box.y - 22, box.x + box.width, box.y - 22, formatDimension(projectState.dimensions.totalWidth));
    drawVerticalDimension(context, box.x - 24, box.y, box.x - 24, box.y + box.height, formatDimension(projectState.dimensions.totalHeight));
  }

  getVisibleStructures().forEach((structure, index) => {
    const rect = getRectFromRatios(structure, box);
    drawOutputStructure(context, rect, structure, index + 1);
  });
  getVisibleMeasurements().forEach((measurement) => {
    drawMeasurementLine(context, measurement, box, { handles: false });
  });
}

function generateFrontView() {
  const canvas = elements.frontCanvas;
  const context = canvas.getContext("2d");
  clearOutputCanvas(context, canvas, "正视图");

  const box = getDrawingBox(canvas.width, canvas.height, projectState.dimensions.totalWidth, projectState.dimensions.totalHeight);
  drawReferenceFrame(context, box, formatDimension(projectState.dimensions.totalWidth), formatDimension(projectState.dimensions.totalHeight));

  if (!getVisibleStructures().length) {
    drawEmptyOutput(context, canvas, "请先在原图中框选结构区域，再生成视图。");
    return;
  }

  getVisibleStructures().forEach((structure, index) => {
    const rect = getRectFromRatios(structure, box);
    drawOutputStructure(context, rect, structure, index + 1);
  });
  getVisibleMeasurements().forEach((measurement) => {
    drawMeasurementLine(context, measurement, box, { handles: false });
  });
}

function generateSideView() {
  const canvas = elements.sideCanvas;
  const context = canvas.getContext("2d");
  clearOutputCanvas(context, canvas, "侧视图");

  const box = getDrawingBox(canvas.width, canvas.height, projectState.dimensions.totalDepth, projectState.dimensions.totalHeight);
  drawReferenceFrame(context, box, formatDimension(projectState.dimensions.totalDepth), formatDimension(projectState.dimensions.totalHeight));

  const structures = getVisibleStructures();
  if (!structures.length) {
    drawEmptyOutput(context, canvas, "请先在原图中框选结构区域，再生成视图。");
    return;
  }

  structures.forEach((structure, index) => {
    const rect = getSideViewRect(structure, box);
    drawOutputStructure(context, rect, structure, index + 1, { dashed: isDecorativeStructure(structure) });
  });
}

function generateTopView() {
  const canvas = elements.topCanvas;
  const context = canvas.getContext("2d");
  clearOutputCanvas(context, canvas, "俯视图");

  const box = getDrawingBox(canvas.width, canvas.height, projectState.dimensions.totalWidth, projectState.dimensions.totalDepth);
  drawReferenceFrame(context, box, formatDimension(projectState.dimensions.totalWidth), formatDimension(projectState.dimensions.totalDepth));

  const structures = getVisibleStructures();
  if (!structures.length) {
    drawEmptyOutput(context, canvas, "请先在原图中框选结构区域，再生成视图。");
    return;
  }

  structures.forEach((structure, index) => {
    const rect = getTopViewRect(structure, box);
    drawOutputStructure(context, rect, structure, index + 1, { dashed: isDecorativeStructure(structure) });
  });
}

function clearOutputCanvas(context, canvas, title) {
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "#1f2933";
  context.font = "700 18px Microsoft YaHei, Arial";
  context.fillText(title, 22, 32);
  context.fillStyle = "#64748b";
  context.font = "12px Microsoft YaHei, Arial";
  context.fillText(`物料：${projectState.materialType}  总尺寸：${formatDimension(projectState.dimensions.totalWidth)} x ${formatDimension(projectState.dimensions.totalHeight)} x ${formatDimension(projectState.dimensions.totalDepth)}  单位：${projectState.annotationSettings.unit}`, 22, 52);
}

function drawEmptyOutput(context, canvas, text) {
  context.fillStyle = "#64748b";
  context.font = "15px Microsoft YaHei, Arial";
  context.textAlign = "center";
  context.fillText(text, canvas.width / 2, canvas.height / 2);
  context.textAlign = "start";
}

function drawReferenceFrame(context, box, widthText, heightText) {
  context.save();
  context.strokeStyle = "#b8c0cc";
  context.fillStyle = "#7b8794";
  context.lineWidth = 1.5;
  context.setLineDash([8, 6]);
  context.strokeRect(box.x, box.y, box.width, box.height);
  context.setLineDash([]);
  context.font = "12px Microsoft YaHei, Arial";
  context.fillText("总尺寸参考框", box.x + 10, box.y + 18);
  if (projectState.annotationSettings.showTotalDimensions) {
    drawDimensionLine(context, box.x, box.y + box.height + 26, box.x + box.width, box.y + box.height + 26, widthText);
    drawVerticalDimension(context, box.x - 28, box.y, box.x - 28, box.y + box.height, heightText);
  }
  context.restore();
}

function drawOutputStructure(context, rect, structure, index, options = {}) {
  context.save();
  context.fillStyle = "rgba(23, 105, 224, 0.08)";
  context.strokeStyle = options.dashed || isDecorativeStructure(structure) ? "#64748b" : "#1769e0";
  context.lineWidth = 2;
  if (options.dashed || isDecorativeStructure(structure)) context.setLineDash([7, 5]);
  context.fillRect(rect.x, rect.y, rect.width, rect.height);
  context.strokeRect(rect.x, rect.y, rect.width, rect.height);
  context.setLineDash([]);

  const label = getStructureLabel(structure, index);
  context.fillStyle = "#1f2933";
  context.font = "700 12px Microsoft YaHei, Arial";
  wrapCanvasText(context, label, rect.x + 5, rect.y + 15, Math.max(70, rect.width - 10), 14);
  context.fillStyle = "#1f2933";

  if (projectState.annotationSettings.showStructureDimensions && rect.width > 34) {
    const y = rect.y > 92 ? rect.y - 14 : rect.y + rect.height + 18;
    drawDimensionLine(context, rect.x, y, rect.x + rect.width, y, formatDimension(structure.realWidth), 10);
  }
  if (projectState.annotationSettings.showStructureDimensions && rect.height > 34) {
    drawVerticalDimension(context, rect.x + rect.width + 16, rect.y, rect.x + rect.width + 16, rect.y + rect.height, formatDimension(structure.realHeight), 10);
  }
  context.restore();
}

function drawDimensionLine(context, x1, y1, x2, y2, label, tick = 7) {
  context.save();
  context.strokeStyle = "#cc3344";
  context.fillStyle = "#cc3344";
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.moveTo(x1, y1 - tick);
  context.lineTo(x1, y1 + tick);
  context.moveTo(x2, y2 - tick);
  context.lineTo(x2, y2 + tick);
  context.stroke();
  context.font = "700 12px Microsoft YaHei, Arial";
  context.textAlign = "center";
  context.fillText(label, (x1 + x2) / 2, y1 - 5);
  context.restore();
}

function drawVerticalDimension(context, x1, y1, x2, y2, label, tick = 7) {
  context.save();
  context.strokeStyle = "#cc3344";
  context.fillStyle = "#cc3344";
  context.lineWidth = 1.6;
  context.beginPath();
  context.moveTo(x1, y1);
  context.lineTo(x2, y2);
  context.moveTo(x1 - tick, y1);
  context.lineTo(x1 + tick, y1);
  context.moveTo(x2 - tick, y2);
  context.lineTo(x2 + tick, y2);
  context.stroke();
  context.translate(x1 - 8, (y1 + y2) / 2);
  context.rotate(-Math.PI / 2);
  context.font = "700 12px Microsoft YaHei, Arial";
  context.textAlign = "center";
  context.fillText(label, 0, 0);
  context.restore();
}

function getSideViewRect(structure, box) {
  const boxWidth = box.width ?? box.w;
  const boxHeight = box.height ?? box.h;
  normalizeStructureRatiosIfNeeded(structure);
  const yBySource = box.y + structure.yRatio * boxHeight;
  const hBySource = Math.max(12, structure.heightRatio * boxHeight);

  if (isBaseStructure(structure)) {
    const height = clamp(hBySource, 18, boxHeight * 0.22);
    return {
      x: box.x + boxWidth * 0.05,
      y: box.y + boxHeight - height,
      width: boxWidth * 0.9,
      height
    };
  }

  if (isShelfStructure(structure)) {
    return {
      x: box.x + boxWidth * 0.12,
      y: clamp(yBySource, box.y + 28, box.y + boxHeight - 34),
      width: boxWidth * 0.76,
      height: Math.max(10, Math.min(18, hBySource * 0.35))
    };
  }

  if (isDecorativeStructure(structure)) {
    return {
      x: box.x + boxWidth * 0.18,
      y: clamp(yBySource, box.y + 16, box.y + boxHeight - hBySource),
      width: boxWidth * 0.55,
      height: Math.min(hBySource, boxHeight * 0.28)
    };
  }

  const width = isVerticalStructure(structure) ? boxWidth * 0.18 : boxWidth * 0.28;
  return {
    x: box.x + boxWidth * 0.5 - width / 2,
    y: clamp(yBySource, box.y + 4, box.y + boxHeight - hBySource),
    width,
    height: hBySource
  };
}

function getTopViewRect(structure, box) {
  const boxWidth = box.width ?? box.w;
  const boxHeight = box.height ?? box.h;
  normalizeStructureRatiosIfNeeded(structure);
  const xBySource = box.x + structure.xRatio * boxWidth;
  const wBySource = Math.max(12, structure.widthRatio * boxWidth);

  if (isBaseStructure(structure)) {
    return {
      x: box.x + boxWidth * 0.04,
      y: box.y + boxHeight * 0.08,
      width: boxWidth * 0.92,
      height: boxHeight * 0.84
    };
  }

  if (["主体面板", "背景板", "门头", "顶牌"].includes(structure.type)) {
    return {
      x: clamp(xBySource, box.x + 6, box.x + boxWidth - wBySource),
      y: box.y + boxHeight * 0.1,
      width: wBySource,
      height: boxHeight * 0.16
    };
  }

  if (["侧板", "立柱", "支撑板"].includes(structure.type)) {
    const width = Math.max(14, Math.min(wBySource, boxWidth * 0.12));
    const isLeft = structure.xRatio + structure.widthRatio / 2 < 0.5;
    return {
      x: isLeft ? Math.max(box.x + 10, xBySource) : Math.min(box.x + boxWidth - width - 10, xBySource),
      y: box.y + boxHeight * 0.18,
      width,
      height: boxHeight * 0.64
    };
  }

  if (isShelfStructure(structure)) {
    return {
      x: clamp(xBySource, box.x + 8, box.x + boxWidth - wBySource),
      y: box.y + boxHeight * 0.42,
      width: wBySource,
      height: boxHeight * 0.14
    };
  }

  return {
    x: clamp(xBySource, box.x + 8, box.x + boxWidth - wBySource),
    y: box.y + boxHeight * 0.34,
    width: wBySource,
    height: boxHeight * 0.28
  };
}

function isVerticalStructure(structure) {
  return VERTICAL_TYPES.includes(structure.type);
}

function isBaseStructure(structure) {
  return BASE_TYPES.includes(structure.type);
}

function isShelfStructure(structure) {
  return SHELF_TYPES.includes(structure.type);
}

function isDecorativeStructure(structure) {
  return DECORATIVE_TYPES.includes(structure.type);
}

function wrapCanvasText(context, text, x, y, maxWidth, lineHeight) {
  if (!text) return;
  const chars = [...String(text)];
  let line = "";
  let lineY = y;
  chars.forEach((char) => {
    const testLine = line + char;
    if (context.measureText(testLine).width > maxWidth && line) {
      context.fillText(line, x, lineY);
      line = char;
      lineY += lineHeight;
    } else {
      line = testLine;
    }
  });
  if (line) context.fillText(line, x, lineY);
}

function getFitBox(canvasWidth, canvasHeight, sourceWidth, sourceHeight, padding) {
  const availableWidth = canvasWidth - padding * 2;
  const availableHeight = canvasHeight - padding * 2 - 28;
  const ratio = sourceWidth / sourceHeight;
  let width = availableWidth;
  let height = width / ratio;

  if (height > availableHeight) {
    height = availableHeight;
    width = height * ratio;
  }

  return {
    x: (canvasWidth - width) / 2,
    y: padding + 24,
    width,
    height
  };
}

function getDrawingBox(canvasWidth, canvasHeight, realWidth, realHeight) {
  return getFitBox(canvasWidth, canvasHeight, realWidth, realHeight, 74);
}

function getVisibleStructures() {
  return projectState.structures.filter((structure) => structure.visible);
}

function getVisibleMeasurements() {
  return projectState.measurements.filter((measurement) => measurement.visible);
}

function setPreviewScale(nextScale) {
  previewScale = clamp(nextScale, 0.5, 2.5);
  applyPreviewZoom();
}

function applyPreviewZoom() {
  elements.resultsGrid.style.transform = `scale(${previewScale})`;
  elements.resultsGrid.style.marginBottom = `${Math.max(0, (previewScale - 1) * elements.resultsGrid.offsetHeight)}px`;
  elements.resultsGrid.style.marginRight = `${Math.max(0, (previewScale - 1) * elements.resultsGrid.offsetWidth)}px`;
  elements.zoomValue.textContent = `${Math.round(previewScale * 100)}%`;
}

function fitPreviewToWidth() {
  const viewport = elements.resultsGrid.parentElement;
  if (!viewport) return;
  const targetScale = (viewport.clientWidth - 28) / 1460;
  setPreviewScale(targetScale);
}

function openPreviewModal(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const title = canvas.closest(".result-card")?.querySelector("h3")?.textContent || "预览大图";
  elements.previewModalTitle.textContent = title;
  elements.previewModalImage.src = canvas.toDataURL("image/png");
  elements.previewModal.hidden = false;
}

function closePreviewModal() {
  elements.previewModal.hidden = true;
  elements.previewModalImage.removeAttribute("src");
}

function exportPNG() {
  generateAllViews();
  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = 1440;
  exportCanvas.height = 1060;
  const context = exportCanvas.getContext("2d");
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  context.fillStyle = "#1f2933";
  context.font = "700 26px Microsoft YaHei, Arial";
  context.fillText("广告物料结构尺寸标注图", 36, 44);
  context.font = "14px Microsoft YaHei, Arial";
  context.fillStyle = "#64748b";
  context.fillText(getParameterSummary(), 36, 72);

  const views = [elements.annotatedCanvas, elements.frontCanvas, elements.sideCanvas, elements.topCanvas];
  const positions = [
    [36, 96],
    [734, 96],
    [36, 574],
    [734, 574]
  ];
  views.forEach((canvas, index) => {
    context.drawImage(canvas, positions[index][0], positions[index][1], 670, 430);
  });

  downloadDataUrl(exportCanvas.toDataURL("image/png"), "广告物料结构尺寸标注图.png");
}

function exportSVG() {
  const svg = buildExportSVG();
  const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  downloadBlob(blob, "广告物料结构尺寸标注图.svg");
}

function exportPDF() {
  generateAllViews();
  const printWindow = window.open("", "_blank");
  if (!printWindow) {
    alert("浏览器阻止了打印窗口，请允许弹窗后重试。");
    return;
  }

  const imageUrls = [
    elements.annotatedCanvas.toDataURL("image/png"),
    elements.frontCanvas.toDataURL("image/png"),
    elements.sideCanvas.toDataURL("image/png"),
    elements.topCanvas.toDataURL("image/png")
  ];

  printWindow.document.write(`
    <!doctype html>
    <html lang="zh-CN">
      <head>
        <meta charset="UTF-8" />
        <title>广告物料结构尺寸标注图</title>
        <style>
          body { margin: 24px; font-family: "Microsoft YaHei", Arial, sans-serif; color: #1f2933; }
          h1 { margin: 0 0 8px; font-size: 24px; }
          p { margin: 0 0 18px; color: #64748b; }
          .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
          .card { border: 1px solid #d8dee6; padding: 10px; break-inside: avoid; }
          .card h2 { margin: 0 0 8px; font-size: 15px; }
          img { width: 100%; display: block; }
          @media print { body { margin: 12mm; } }
        </style>
      </head>
      <body>
        <h1>广告物料结构尺寸标注图</h1>
        <p>${escapeHTML(getParameterSummary())}</p>
        <div class="grid">
          ${["标注后的原图", "正视图", "侧视图", "俯视图"].map((title, index) => `
            <section class="card"><h2>${title}</h2><img src="${imageUrls[index]}" /></section>
          `).join("")}
        </div>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  setTimeout(() => printWindow.print(), 300);
}

function buildExportSVG() {
  const width = 1440;
  const height = 1060;
  const viewBoxes = [
    { title: "标注后的原图", x: 36, y: 96, w: 670, h: 430, mode: "image" },
    { title: "正视图", x: 734, y: 96, w: 670, h: 430, mode: "front" },
    { title: "侧视图", x: 36, y: 574, w: 670, h: 430, mode: "side" },
    { title: "俯视图", x: 734, y: 574, w: 670, h: 430, mode: "top" }
  ];

  return `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="#ffffff"/>
  <text x="36" y="44" font-size="26" font-weight="700" fill="#1f2933">广告物料结构尺寸标注图</text>
  <text x="36" y="72" font-size="14" fill="#64748b">${escapeXML(getParameterSummary())}</text>
  ${viewBoxes.map(buildSvgView).join("")}
</svg>`.trim();
}

function buildSvgView(view) {
  const drawing = getSvgDrawingArea(view);
  const structures = getVisibleStructures();
  const horizontalDimension = view.mode === "side"
    ? formatDimension(projectState.dimensions.totalDepth)
    : formatDimension(projectState.dimensions.totalWidth);
  const verticalDimension = view.mode === "top"
    ? formatDimension(projectState.dimensions.totalDepth)
    : formatDimension(projectState.dimensions.totalHeight);
  let body = `
    <rect x="${view.x}" y="${view.y}" width="${view.w}" height="${view.h}" fill="#f8fafc" stroke="#d8dee6"/>
    <text x="${view.x + 18}" y="${view.y + 30}" font-size="18" font-weight="700" fill="#1f2933">${view.title}</text>
    <text x="${view.x + 18}" y="${view.y + 52}" font-size="12" fill="#64748b">物料：${escapeXML(projectState.materialType)}  单位：${escapeXML(projectState.annotationSettings.unit)}</text>
    <rect x="${drawing.x}" y="${drawing.y}" width="${drawing.w}" height="${drawing.h}" fill="#ffffff" stroke="#b8c0cc" stroke-width="1.5" stroke-dasharray="8 6"/>
    <text x="${drawing.x + 10}" y="${drawing.y + 18}" font-size="12" fill="#7b8794">总尺寸参考框</text>
    ${projectState.annotationSettings.showTotalDimensions ? svgDimensionLine(drawing.x, drawing.y + drawing.h + 24, drawing.x + drawing.w, drawing.y + drawing.h + 24, horizontalDimension) : ""}
    ${projectState.annotationSettings.showTotalDimensions ? svgVerticalDimensionLine(drawing.x - 24, drawing.y, drawing.x - 24, drawing.y + drawing.h, verticalDimension) : ""}
  `;

  if (!structures.length) {
    body += `<text x="${view.x + view.w / 2}" y="${view.y + view.h / 2}" text-anchor="middle" font-size="16" fill="#64748b">请先在原图中框选结构区域，再生成视图。</text>`;
    return `<g>${body}</g>`;
  }

  if (view.mode === "front" || view.mode === "image") {
    body += structures.map((structure, index) => {
      const rect = getRectFromRatios(structure, drawing);
      return svgStructure(rect.x, rect.y, rect.width, rect.height, structure, index + 1);
    }).join("");
    body += getVisibleMeasurements().map((measurement) => svgMeasurementLine(measurement, drawing)).join("");
  }

  if (view.mode === "side") {
    body += structures.map((structure, index) => {
      const rect = getSideViewRect(structure, drawing);
      return svgStructure(rect.x, rect.y, rect.width, rect.height, structure, index + 1);
    }).join("");
  }

  if (view.mode === "top") {
    body += structures.map((structure, index) => {
      const rect = getTopViewRect(structure, drawing);
      return svgStructure(rect.x, rect.y, rect.width, rect.height, structure, index + 1);
    }).join("");
  }

  return `<g>${body}</g>`;
}

function getSvgDrawingArea(view) {
  return {
    x: view.x + 68,
    y: view.y + 72,
    w: view.w - 122,
    h: view.h - 134
  };
}

function svgStructure(x, y, w, h, structure, index) {
  const dash = isDecorativeStructure(structure) ? ' stroke-dasharray="7 5"' : "";
  const stroke = isDecorativeStructure(structure) ? "#64748b" : "#1769e0";
  const label = escapeXML(getStructureLabel(structure, index));
  return `
    <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="rgba(23,105,224,0.08)" stroke="${stroke}" stroke-width="2"${dash}/>
    <text x="${(x + 5).toFixed(1)}" y="${(y + 16).toFixed(1)}" font-size="12" font-weight="700" fill="#1f2933">${label}</text>
  `;
}

function svgMeasurementLine(measurement, drawing) {
  const points = getMeasurementPoints(measurement, drawing);
  const dx = points.endX - points.startX;
  const dy = points.endY - points.startY;
  const length = Math.max(1, Math.sqrt(dx * dx + dy * dy));
  const nx = -dy / length;
  const ny = dx / length;
  const tick = 8;
  const label = escapeXML(formatMeasurementLabel(measurement));
  const midX = (points.startX + points.endX) / 2;
  const midY = (points.startY + points.endY) / 2;
  return `
    <line x1="${points.startX.toFixed(1)}" y1="${points.startY.toFixed(1)}" x2="${points.endX.toFixed(1)}" y2="${points.endY.toFixed(1)}" stroke="#cc3344" stroke-width="2"/>
    <line x1="${(points.startX - nx * tick).toFixed(1)}" y1="${(points.startY - ny * tick).toFixed(1)}" x2="${(points.startX + nx * tick).toFixed(1)}" y2="${(points.startY + ny * tick).toFixed(1)}" stroke="#cc3344" stroke-width="2"/>
    <line x1="${(points.endX - nx * tick).toFixed(1)}" y1="${(points.endY - ny * tick).toFixed(1)}" x2="${(points.endX + nx * tick).toFixed(1)}" y2="${(points.endY + ny * tick).toFixed(1)}" stroke="#cc3344" stroke-width="2"/>
    <rect x="${(midX - 70).toFixed(1)}" y="${(midY - 24).toFixed(1)}" width="140" height="18" fill="rgba(255,255,255,0.86)" stroke="rgba(204,51,68,0.35)"/>
    <text x="${midX.toFixed(1)}" y="${(midY - 11).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="#cc3344">${label}</text>
  `;
}

function svgDimensionLine(x1, y1, x2, y2, label) {
  return `
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#cc3344" stroke-width="1.6"/>
    <line x1="${x1}" y1="${y1 - 7}" x2="${x1}" y2="${y1 + 7}" stroke="#cc3344" stroke-width="1.6"/>
    <line x1="${x2}" y1="${y2 - 7}" x2="${x2}" y2="${y2 + 7}" stroke="#cc3344" stroke-width="1.6"/>
    <text x="${(x1 + x2) / 2}" y="${y1 - 6}" text-anchor="middle" font-size="12" font-weight="700" fill="#cc3344">${escapeXML(label)}</text>
  `;
}

function svgVerticalDimensionLine(x1, y1, x2, y2, label) {
  return `
    <line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#cc3344" stroke-width="1.6"/>
    <line x1="${x1 - 7}" y1="${y1}" x2="${x1 + 7}" y2="${y1}" stroke="#cc3344" stroke-width="1.6"/>
    <line x1="${x2 - 7}" y1="${y2}" x2="${x2 + 7}" y2="${y2}" stroke="#cc3344" stroke-width="1.6"/>
    <text x="${x1 - 8}" y="${(y1 + y2) / 2}" text-anchor="middle" font-size="12" font-weight="700" fill="#cc3344" transform="rotate(-90 ${x1 - 8} ${(y1 + y2) / 2})">${escapeXML(label)}</text>
  `;
}

function getParameterSummary() {
  return `物料类型：${projectState.materialType}；总宽 ${formatDimension(projectState.dimensions.totalWidth)}；总高 ${formatDimension(projectState.dimensions.totalHeight)}；总深 ${formatDimension(projectState.dimensions.totalDepth)}；板厚 ${formatDimension(projectState.dimensions.boardThickness)}；结构 ${projectState.structures.length} 个`;
}

function downloadDataUrl(dataUrl, filename) {
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  link.click();
}

function downloadBlob(blob, filename) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 300);
}

function escapeHTML(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeXML(value) {
  return escapeHTML(value);
}

window.projectState = projectState;
initializeApp();
