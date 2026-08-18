const $ = id => document.getElementById(id);

const zoomSlider  = $('zoom');
const panXSlider  = $('panX');
const panYSlider  = $('panY');
const zoomVal     = $('zoomVal');
const panXVal     = $('panXVal');
const panYVal     = $('panYVal');
const toggleEl    = $('toggleEnabled');
const controls    = $('controls');
const noVideoEl   = $('no-video');
const smartFillBtn = $('smartFill');
const resetBtn    = $('resetBtn');
const presetBtns  = document.querySelectorAll('.preset');

let activeTabId = null;

// ── helpers ─────────────────────────────────────────────────────────────────

function fmtZoom(v)  { return `${parseFloat(v).toFixed(2)}×`; }
function fmtPan(v)   { return `${v > 0 ? '+' : ''}${v}%`; }

function updateLabels() {
  zoomVal.textContent = fmtZoom(zoomSlider.value);
  panXVal.textContent = fmtPan(panXSlider.value);
  panYVal.textContent = fmtPan(panYSlider.value);
  markActivePreset();
}

function markActivePreset() {
  const z = parseFloat(zoomSlider.value);
  presetBtns.forEach(btn => {
    btn.classList.toggle('active', Math.abs(parseFloat(btn.dataset.zoom) - z) < 0.01);
  });
}

// ── messaging ────────────────────────────────────────────────────────────────

async function send(msg) {
  if (!activeTabId) return null;
  try {
    return await chrome.tabs.sendMessage(activeTabId, msg);
  } catch {
    return null;
  }
}

async function push() {
  const enabled = toggleEl.checked;
  const payload = {
    enabled,
    zoom: parseFloat(zoomSlider.value),
    panX: parseInt(panXSlider.value, 10),
    panY: parseInt(panYSlider.value, 10)
  };
  const res = await send({ type: 'SET_STATE', payload });

  if (res && res.hasVideo) {
    noVideoEl.classList.add('hidden');
  } else {
    noVideoEl.classList.remove('hidden');
  }
}

// ── init ─────────────────────────────────────────────────────────────────────

async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab) return;
  activeTabId = tab.id;

  // Ensure content script is injected (handles cases where the page loaded
  // before the extension was installed, or for unknown sites)
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    });
  } catch { /* already injected or restricted page */ }

  const res = await send({ type: 'GET_STATE' });
  if (!res) {
    noVideoEl.textContent = 'Cannot access this page (restricted URL).';
    noVideoEl.classList.remove('hidden');
    return;
  }

  // Restore state from content script
  toggleEl.checked   = res.enabled;
  zoomSlider.value   = res.zoom;
  panXSlider.value   = res.panX;
  panYSlider.value   = res.panY;

  if (!res.hasVideo) noVideoEl.classList.remove('hidden');

  updateLabels();
}

// ── events ───────────────────────────────────────────────────────────────────

toggleEl.addEventListener('change', push);

zoomSlider.addEventListener('input', () => {
  updateLabels();
  push();
});

panXSlider.addEventListener('input', () => {
  updateLabels();
  push();
});

panYSlider.addEventListener('input', () => {
  updateLabels();
  push();
});

presetBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    zoomSlider.value = btn.dataset.zoom;
    updateLabels();
    toggleEl.checked = true;
    push();
  });
});

smartFillBtn.addEventListener('click', async () => {
  const res = await send({ type: 'SMART_FILL' });
  if (!res) return;

  if (res.zoom) {
    zoomSlider.value = Math.min(parseFloat(res.zoom), parseFloat(zoomSlider.max));
  }
  panXSlider.value  = 0;
  panYSlider.value  = 0;
  toggleEl.checked  = true;
  updateLabels();

  if (res.hasVideo) noVideoEl.classList.add('hidden');
  else              noVideoEl.classList.remove('hidden');
});

resetBtn.addEventListener('click', async () => {
  zoomSlider.value  = 1.5;
  panXSlider.value  = 0;
  panYSlider.value  = 0;
  toggleEl.checked  = false;
  updateLabels();
  await send({ type: 'RESET' });
});

// ── run ──────────────────────────────────────────────────────────────────────

init();
