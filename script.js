/**
 * ============================================================================
 * TOLL MASTER – THE SMART TOLL PUZZLE
 * ============================================================================
 * Data Structures & Algorithms Implemented:
 *   1. Queue (FIFO)      : Vehicle arrival & gate queue (enqueue, dequeue, peek, isEmpty)
 *   2. Stack (LIFO)      : Complete round-by-round Undo history (push, pop, isEmpty)
 *   3. Array / List      : Vehicle objects tracking id, type, remainingPasses, status, position
 *   4. Greedy Algorithm  : Minimum-rounds solver for Free Selection and Strict FIFO modes
 * ============================================================================
 */

'use strict';

/* ============================================================================
 * 1. DATA STRUCTURE: REAL FIFO QUEUE
 * ============================================================================ */
class Queue {
  constructor(initialItems = []) {
    this._items = initialItems.map((item) => ({ ...item }));
    this._syncPositions();
  }

  /**
   * Add a vehicle to the REAR of the queue.
   * @param {Object} vehicle
   */
  enqueue(vehicle) {
    this._items.push({ ...vehicle, status: 'QUEUED' });
    this._syncPositions();
  }

  /**
   * Remove and return the vehicle at the FRONT of the queue.
   * @returns {Object|null}
   */
  dequeue() {
    if (this.isEmpty()) return null;
    const removed = this._items.shift();
    this._syncPositions();
    return removed;
  }

  /**
   * Inspect the FRONT vehicle without removing it.
   * @returns {Object|null}
   */
  peek() {
    return this._items.length > 0 ? this._items[0] : null;
  }

  /**
   * Check whether the queue has no vehicles.
   * @returns {boolean}
   */
  isEmpty() {
    return this._items.length === 0;
  }

  /**
   * Number of vehicles currently in the queue.
   * @returns {number}
   */
  size() {
    return this._items.length;
  }

  /**
   * Remove a specific vehicle by ID (used in Free-Selection Levels 1 & 2,
   * or front removal in Level 3 after strict FIFO validation).
   * @param {string} vehicleId
   * @returns {Object|null}
   */
  removeById(vehicleId) {
    const idx = this._items.findIndex((v) => v.id === vehicleId);
    if (idx === -1) return null;
    const [removed] = this._items.splice(idx, 1);
    this._syncPositions();
    return removed;
  }

  /**
   * Find index of vehicle by ID (0 = FRONT, size - 1 = REAR).
   * @param {string} vehicleId
   * @returns {number}
   */
  indexOfId(vehicleId) {
    return this._items.findIndex((v) => v.id === vehicleId);
  }

  /**
   * Replace internal array (used when restoring Undo snapshots).
   * @param {Array<Object>} items
   */
  replaceAll(items) {
    this._items = items.map((v) => ({ ...v }));
    this._syncPositions();
  }

  /**
   * Return a shallow-cloned array of vehicles for rendering/inspection.
   * @returns {Array<Object>}
   */
  toArray() {
    return this._items.map((v) => ({ ...v }));
  }

  _syncPositions() {
    this._items.forEach((v, idx) => {
      v.position = idx;
    });
  }
}

/* ============================================================================
 * 2. DATA STRUCTURE: REAL LIFO STACK (UNDO)
 * ============================================================================ */
class Stack {
  constructor() {
    this._frames = [];
  }

  /**
   * Push a complete game-state snapshot onto the top of the stack.
   * @param {Object} previousState
   */
  push(previousState) {
    this._frames.push(previousState);
  }

  /**
   * Pop and return the most recent saved game-state snapshot.
   * @returns {Object|null}
   */
  pop() {
    if (this.isEmpty()) return null;
    return this._frames.pop();
  }

  /**
   * Inspect the top frame without popping it.
   * @returns {Object|null}
   */
  peek() {
    return this._frames.length > 0 ? this._frames[this._frames.length - 1] : null;
  }

  /**
   * Check whether the undo stack is empty.
   * @returns {boolean}
   */
  isEmpty() {
    return this._frames.length === 0;
  }

  /**
   * Return number of saved states.
   * @returns {number}
   */
  size() {
    return this._frames.length;
  }

  /**
   * Clear all saved states.
   */
  clear() {
    this._frames = [];
  }

  /**
   * Return frames bottom-to-top for stack visualization.
   * @returns {Array<Object>}
   */
  toArray() {
    return [...this._frames];
  }
}

/* ============================================================================
 * 3. LEVEL DEFINITIONS & GREEDY OPTIMAL SOLVER
 * ============================================================================ */
const GATE_MAX_CAPACITY = 2;

const SMALL_CAR_COLORS = ['#3b82f6', '#22c55e', '#ec4899', '#f97316', '#06b6d4', '#8b5cf6'];

const LEVELS = {
  1: {
    id: 1,
    name: 'BASIC',
    label: 'LEVEL 1 • BASIC',
    strictFIFO: false,
    waitingCapacity: Infinity,
    description: 'Select any vehicle. Small = 1 unit (1 pass). Long = 2 units (2 passes).',
    vehicles: ['SMALL', 'SMALL', 'LONG', 'SMALL', 'LONG'],
  },
  2: {
    id: 2,
    name: 'STRATEGY',
    label: 'LEVEL 2 • STRATEGY',
    strictFIFO: false,
    waitingCapacity: Infinity,
    description: 'Free selection — pair Small cars wisely to match the Greedy optimal rounds!',
    // Classic benchmark example from specification: S#1, L#2, S#3, L#4, S#5, S#6 (Best = 6)
    vehicles: ['SMALL', 'LONG', 'SMALL', 'LONG', 'SMALL', 'SMALL'],
  },
  3: {
    id: 3,
    name: 'ADVANCED',
    label: 'LEVEL 3 • ADVANCED',
    strictFIFO: true,
    waitingCapacity: 2,
    description: 'Strict FIFO: only FRONT vehicle(s), adjacent Small pairing, Waiting limit = 2.',
    // S#1, L#2, S#3, L#4, S#5, S#6, L#7, S#8 -> Free = 9, Strict FIFO = 10, tests Waiting limit = 2
    vehicles: ['SMALL', 'LONG', 'SMALL', 'LONG', 'SMALL', 'SMALL', 'LONG', 'SMALL'],
  },
};

/**
 * Greedy / Optimal Minimum Rounds Calculator.
 * - Free Selection (Levels 1 & 2): ceil(S / 2) + 2*L_queued + L_waiting
 * - Strict FIFO (Level 3): simulates queue order, adjacent SMALL pairing,
 *   LONG second-pass scheduling, and limited waiting area capacity.
 *
 * @param {Array<Object>} queueList
 * @param {Array<Object>} waitingList
 * @param {Object} levelConfig
 * @returns {number}
 */
function calculateOptimalRounds(queueList, waitingList, levelConfig) {
  if (!levelConfig.strictFIFO) {
    const smallCount = queueList.filter((v) => v.type === 'SMALL').length;
    const queuedLongCount = queueList.filter((v) => v.type === 'LONG').length;
    const waitingLongCount = waitingList.length;
    return Math.ceil(smallCount / 2) + 2 * queuedLongCount + waitingLongCount;
  }

  // Strict FIFO Greedy Simulation
  const types = queueList.map((v) => v.type);
  let idx = 0;
  let waitingCount = waitingList.length;
  let rounds = 0;
  const maxWait = levelConfig.waitingCapacity;

  while (idx < types.length || waitingCount > 0) {
    if (idx >= types.length) {
      // Only waiting long vehicles remain; each requires 1 dedicated round for Pass 2
      rounds += waitingCount;
      waitingCount = 0;
      break;
    }

    const frontType = types[idx];
    if (frontType === 'SMALL') {
      // Pair adjacent SMALL vehicles at the front greedily
      if (idx + 1 < types.length && types[idx + 1] === 'SMALL') {
        idx += 2;
      } else {
        idx += 1;
      }
      rounds += 1;
    } else {
      // Front is LONG: requires Pass 1 into waiting area (enforce capacity)
      if (waitingCount >= maxWait) {
        // Must clear one waiting vehicle (Pass 2) before admitting another LONG vehicle
        waitingCount -= 1;
        rounds += 1;
      }
      idx += 1;
      waitingCount += 1;
      rounds += 1;
    }
  }

  return rounds;
}

/* ============================================================================
 * 4. WEB AUDIO SOUND SYNTHESIZER (NO EXTERNAL ASSETS NEEDED)
 * ============================================================================ */
class SoundFX {
  constructor() {
    this.enabled = true;
    this.ctx = null;
  }

  _ensureCtx() {
    if (!this.enabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq, duration = 0.09, type = 'sine', gainVal = 0.08, delay = 0) {
    const ctx = this._ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  select() {
    this.playTone(540, 0.07, 'triangle', 0.07);
  }

  deselect() {
    this.playTone(380, 0.06, 'triangle', 0.05);
  }

  error() {
    this.playTone(210, 0.12, 'sawtooth', 0.06);
    this.playTone(170, 0.14, 'sawtooth', 0.06, 0.1);
  }

  pass() {
    this.playTone(440, 0.08, 'triangle', 0.08);
    this.playTone(660, 0.12, 'triangle', 0.08, 0.07);
  }

  undo() {
    this.playTone(520, 0.07, 'sine', 0.06);
    this.playTone(360, 0.1, 'sine', 0.06, 0.06);
  }

  win() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.playTone(f, 0.18, 'triangle', 0.09, idx * 0.09);
    });
  }
}

/* ============================================================================
 * 5. GAME STATE & CONTROLLER
 * ============================================================================ */
const sound = new SoundFX();

const gameState = {
  currentLevelId: 1,
  queue: new Queue(),
  waitingArea: [],      // Array<Vehicle> holding long vehicles after Pass 1
  completed: [],        // Array<Vehicle> that finished all required passes
  undoStack: new Stack(),
  selectedIds: [],      // Array<string> of currently selected vehicle IDs
  round: 1,             // Current round counter (1-based display; roundsUsed = round - 1 on win)
  optimalRounds: 0,     // Initial optimal rounds for the level
  totalVehicles: 0,
  totalRequiredPasses: 0,
  undosUsed: 0,
  isAnimating: false,
  justEnteredIds: new Set(),
};

/* ============================================================================
 * 6. DOM ELEMENT REFERENCES
 * ============================================================================ */
const dom = {
  screens: {
    home: document.getElementById('home-screen'),
    game: document.getElementById('game-screen'),
    win: document.getElementById('win-screen'),
  },
  // Home & Modals
  btnPlayGame: document.getElementById('btn-play-game'),
  btnHowToPlay: document.getElementById('btn-how-to-play'),
  helpModal: document.getElementById('help-modal'),
  btnCloseHelp: document.getElementById('btn-close-help'),
  btnHelpGotIt: document.getElementById('btn-help-got-it'),

  // Topbar
  btnHome: document.getElementById('btn-home'),
  btnSound: document.getElementById('btn-sound'),
  btnHelpIngame: document.getElementById('btn-help-ingame'),
  btnRestart: document.getElementById('btn-restart'),
  hudLevelName: document.getElementById('hud-level-name'),
  levelTabs: Array.from(document.querySelectorAll('.btn-level-tab')),

  // Status Strip
  statRemaining: document.getElementById('stat-remaining'),
  statCompleted: document.getElementById('stat-completed'),
  statRound: document.getElementById('stat-round'),
  statOptimal: document.getElementById('stat-optimal'),
  statDiff: document.getElementById('stat-diff'),
  statEfficiency: document.getElementById('stat-efficiency'),
  statProgressText: document.getElementById('stat-progress-text'),
  progressFill: document.getElementById('progress-fill'),

  // Stage
  plazaStage: document.getElementById('plaza-stage'),
  waitingAreaPanel: document.getElementById('waiting-area-panel'),
  waitingCapacityBadge: document.getElementById('waiting-capacity-badge'),
  waitingSlots: document.getElementById('waiting-slots'),
  feedbackBanner: document.getElementById('feedback-banner'),
  modeRuleHint: document.getElementById('mode-rule-hint'),
  queueTrack: document.getElementById('queue-track'),
  tollBoothStation: document.getElementById('toll-booth-station'),
  tollGateArm: document.getElementById('toll-gate-arm'),
  exitZone: document.getElementById('exit-zone'),
  exitCounterBadge: document.getElementById('exit-counter-badge'),
  completedList: document.getElementById('completed-list'),

  // Control Panel
  controlPanel: document.querySelector('.control-panel'),
  panelRoundNum: document.getElementById('panel-round-num'),
  capacityUsedBadge: document.getElementById('capacity-used-badge'),
  capacityMeterFill: document.getElementById('capacity-meter-fill'),
  slot0: document.getElementById('slot-0'),
  slot1: document.getElementById('slot-1'),
  selectionSummary: document.getElementById('selection-summary'),
  btnClearSelection: document.getElementById('btn-clear-selection'),
  undoStackList: document.getElementById('undo-stack-list'),
  btnGo: document.getElementById('btn-go'),
  btnUndo: document.getElementById('btn-undo'),
  panelBestRounds: document.getElementById('panel-best-rounds'),

  // Win Screen
  confettiLayer: document.getElementById('confetti-layer'),
  winSubtitle: document.getElementById('win-subtitle'),
  winStars: document.getElementById('win-stars'),
  winRoundsUsed: document.getElementById('win-rounds-used'),
  winBestRounds: document.getElementById('win-best-rounds'),
  winDiff: document.getElementById('win-diff'),
  winEfficiency: document.getElementById('win-efficiency'),
  winScore: document.getElementById('win-score'),
  winScoreBreakdown: document.getElementById('win-score-breakdown'),
  btnNextLevel: document.getElementById('btn-next-level'),
  btnWinRestart: document.getElementById('btn-win-restart'),
  btnWinHome: document.getElementById('btn-win-home'),
};

/* ============================================================================
 * 7. SVG VEHICLE RENDERERS (CARTOON SMALL CAR & LONG BUS)
 * ============================================================================ */
function buildSmallCarSVG(color, compact = false) {
  const width = compact ? 54 : 68;
  const height = compact ? 32 : 40;
  return `
    <svg width="${width}" height="${height}" viewBox="0 0 80 48" aria-hidden="true">
      <!-- Car Body -->
      <path d="M10 34 L10 24 Q10 18 18 18 L24 8 Q28 4 38 4 L52 4 Q60 4 64 14 L70 18 Q76 20 76 28 L76 34 Q76 38 71 38 L14 38 Q10 38 10 34 Z"
        fill="${color}" stroke="#162a4a" stroke-width="3.5" stroke-linejoin="round"/>
      <!-- Windshield with cute cartoon eyes -->
      <path d="M27 10 L50 10 Q56 10 59 18 L23 18 Z"
        fill="#e0f2fe" stroke="#162a4a" stroke-width="2.5" stroke-linejoin="round"/>
      <circle cx="38" cy="14" r="3.4" fill="#ffffff" stroke="#162a4a" stroke-width="1.5"/>
      <circle cx="38.8" cy="14" r="1.6" fill="#162a4a"/>
      <circle cx="48" cy="14" r="3.4" fill="#ffffff" stroke="#162a4a" stroke-width="1.5"/>
      <circle cx="48.8" cy="14" r="1.6" fill="#162a4a"/>
      <!-- Headlight -->
      <ellipse cx="72" cy="26" rx="3" ry="4" fill="#fef08a" stroke="#162a4a" stroke-width="1.8"/>
      <!-- Wheels -->
      <circle cx="25" cy="39" r="7.5" fill="#1e293b" stroke="#162a4a" stroke-width="2.5"/>
      <circle cx="25" cy="39" r="3.2" fill="#cbd5e1"/>
      <circle cx="59" cy="39" r="7.5" fill="#1e293b" stroke="#162a4a" stroke-width="2.5"/>
      <circle cx="59" cy="39" r="3.2" fill="#cbd5e1"/>
    </svg>
  `;
}

function buildLongBusSVG(compact = false) {
  const width = compact ? 84 : 114;
  const height = compact ? 34 : 44;
  return `
    <svg width="${width}" height="${height}" viewBox="0 0 132 52" aria-hidden="true">
      <!-- Bus Body -->
      <rect x="6" y="6" width="118" height="34" rx="9" fill="#facc15" stroke="#162a4a" stroke-width="3.5"/>
      <!-- Roof stripe -->
      <rect x="10" y="9" width="110" height="5" rx="2.5" fill="#fef08a"/>
      <!-- Passenger Windows -->
      <rect x="14" y="16" width="18" height="12" rx="3" fill="#bae6fd" stroke="#162a4a" stroke-width="2.2"/>
      <rect x="36" y="16" width="18" height="12" rx="3" fill="#bae6fd" stroke="#162a4a" stroke-width="2.2"/>
      <rect x="58" y="16" width="18" height="12" rx="3" fill="#bae6fd" stroke="#162a4a" stroke-width="2.2"/>
      <!-- Front Windshield with cute eyes -->
      <path d="M84 14 L112 14 Q118 14 118 22 L118 28 L84 28 Z"
        fill="#e0f2fe" stroke="#162a4a" stroke-width="2.4" stroke-linejoin="round"/>
      <circle cx="96" cy="21" r="3.5" fill="#ffffff" stroke="#162a4a" stroke-width="1.5"/>
      <circle cx="97" cy="21" r="1.7" fill="#162a4a"/>
      <circle cx="107" cy="21" r="3.5" fill="#ffffff" stroke="#162a4a" stroke-width="1.5"/>
      <circle cx="108" cy="21" r="1.7" fill="#162a4a"/>
      <!-- Stripe & Headlight -->
      <line x1="8" y1="33" x2="122" y2="33" stroke="#d97706" stroke-width="3"/>
      <ellipse cx="122" cy="30" rx="3" ry="4" fill="#fef08a" stroke="#162a4a" stroke-width="1.8"/>
      <!-- Wheels -->
      <circle cx="28" cy="41" r="8" fill="#1e293b" stroke="#162a4a" stroke-width="2.5"/>
      <circle cx="28" cy="41" r="3.4" fill="#cbd5e1"/>
      <circle cx="64" cy="41" r="8" fill="#1e293b" stroke="#162a4a" stroke-width="2.5"/>
      <circle cx="64" cy="41" r="3.4" fill="#cbd5e1"/>
      <circle cx="102" cy="41" r="8" fill="#1e293b" stroke="#162a4a" stroke-width="2.5"/>
      <circle cx="102" cy="41" r="3.4" fill="#cbd5e1"/>
    </svg>
  `;
}

function getVehicleSVG(vehicle, compact = false) {
  return vehicle.type === 'LONG'
    ? buildLongBusSVG(compact)
    : buildSmallCarSVG(vehicle.color, compact);
}

/* ============================================================================
 * 8. SCREEN NAVIGATION & LEVEL INITIALIZATION
 * ============================================================================ */
function showScreen(screenKey) {
  Object.entries(dom.screens).forEach(([key, el]) => {
    el.classList.toggle('screen--active', key === screenKey);
  });
}

function startLevel(levelId) {
  const config = LEVELS[levelId] || LEVELS[1];
  gameState.currentLevelId = config.id;
  gameState.isAnimating = false;
  gameState.round = 1;
  gameState.undosUsed = 0;
  gameState.selectedIds = [];
  gameState.waitingArea = [];
  gameState.completed = [];
  gameState.undoStack.clear();
  gameState.justEnteredIds = new Set();

  // Build fresh vehicle objects into Queue via real enqueue()
  gameState.queue = new Queue();
  let smallColorIdx = 0;

  config.vehicles.forEach((type, idx) => {
    const num = idx + 1;
    const isLong = type === 'LONG';
    const vehicle = {
      id: `${isLong ? 'L' : 'S'}#${num}`,
      num,
      type,
      capacityCost: isLong ? 2 : 1,
      remainingPasses: isLong ? 2 : 1,
      status: 'QUEUED',
      position: idx,
      color: isLong ? '#facc15' : SMALL_CAR_COLORS[smallColorIdx++ % SMALL_CAR_COLORS.length],
    };
    gameState.queue.enqueue(vehicle);
    gameState.justEnteredIds.add(vehicle.id);
  });

  gameState.totalVehicles = config.vehicles.length;
  gameState.totalRequiredPasses = config.vehicles.reduce(
    (sum, t) => sum + (t === 'LONG' ? 2 : 1),
    0
  );
  gameState.optimalRounds = calculateOptimalRounds(
    gameState.queue.toArray(),
    gameState.waitingArea,
    config
  );

  hideFeedback();
  showScreen('game');
  renderAll();

  // Clear entrance animation flags after initial render
  setTimeout(() => {
    gameState.justEnteredIds.clear();
  }, 500);
}

/* ============================================================================
 * 9. VEHICLE LOOKUP, SELECTION & VALIDATION LOGIC
 * ============================================================================ */
function findVehicleById(id) {
  const inQueue = gameState.queue.toArray().find((v) => v.id === id);
  if (inQueue) return { vehicle: inQueue, location: 'QUEUE' };
  const inWaiting = gameState.waitingArea.find((v) => v.id === id);
  if (inWaiting) return { vehicle: inWaiting, location: 'WAITING' };
  return null;
}

function getSelectedVehicles() {
  return gameState.selectedIds
    .map((id) => findVehicleById(id))
    .filter(Boolean);
}

function toggleVehicleSelection(vehicleId) {
  if (gameState.isAnimating) return;
  hideFeedback();

  const existingIdx = gameState.selectedIds.indexOf(vehicleId);
  if (existingIdx !== -1) {
    gameState.selectedIds.splice(existingIdx, 1);
    sound.deselect();
    renderAll();
    return;
  }

  if (gameState.selectedIds.length >= 2) {
    showFeedback(
      'You can place at most 2 vehicles in the selection slots. Deselect one first!',
      'info'
    );
    sound.error();
    return;
  }

  gameState.selectedIds.push(vehicleId);
  sound.select();
  renderAll();
}

function clearSelection() {
  if (gameState.isAnimating) return;
  gameState.selectedIds = [];
  hideFeedback();
  renderAll();
}

/**
 * Validate the current selection against all Gate, Level, FIFO, and Waiting Area rules.
 * @returns {{ valid: boolean, error?: string, selectedEntries?: Array }}
 */
function validateSelection() {
  const entries = getSelectedVehicles();
  const config = LEVELS[gameState.currentLevelId];

  if (entries.length === 0) {
    return {
      valid: false,
      error: 'Please select at least 1 vehicle before pressing GO!',
    };
  }

  const totalUnits = entries.reduce((sum, e) => sum + e.vehicle.capacityCost, 0);
  if (totalUnits > GATE_MAX_CAPACITY) {
    const longCount = entries.filter((e) => e.vehicle.type === 'LONG').length;
    if (longCount >= 2) {
      return {
        valid: false,
        error: 'Invalid combination: Two LONG vehicles require 4 units (Gate max is 2 units)!',
      };
    }
    return {
      valid: false,
      error: `Invalid combination: Selection needs ${totalUnits} units (Gate max is ${GATE_MAX_CAPACITY} units)!`,
    };
  }

  // Strict FIFO validation for Level 3 (Advanced)
  if (config.strictFIFO) {
    const queueArr = gameState.queue.toArray();
    const queuedEntries = entries.filter((e) => e.location === 'QUEUE');

    if (queuedEntries.length === 1) {
      const frontVehicle = gameState.queue.peek();
      if (!frontVehicle || queuedEntries[0].vehicle.id !== frontVehicle.id) {
        return {
          valid: false,
          error: `Strict FIFO Rule: Only the FRONT vehicle (${frontVehicle ? frontVehicle.id : 'none'}) in the queue can be selected!`,
        };
      }
    } else if (queuedEntries.length === 2) {
      // Only two ADJACENT SMALL vehicles at the very front (index 0 and index 1) can pass together
      const idx0 = gameState.queue.indexOfId(queuedEntries[0].vehicle.id);
      const idx1 = gameState.queue.indexOfId(queuedEntries[1].vehicle.id);
      const sorted = [idx0, idx1].sort((a, b) => a - b);

      if (sorted[0] !== 0 || sorted[1] !== 1) {
        return {
          valid: false,
          error:
            'Strict FIFO Rule: Two Small vehicles can pass together ONLY if both are adjacent at the FRONT of the queue!',
        };
      }
      if (queueArr[0].type !== 'SMALL' || queueArr[1].type !== 'SMALL') {
        return {
          valid: false,
          error: 'Strict FIFO Rule: Both adjacent front vehicles must be SMALL to pass together!',
        };
      }
    }
  }

  // Waiting Area Capacity validation (for LONG vehicles doing Pass 1)
  const incomingWaitingCount = entries.filter(
    (e) => e.location === 'QUEUE' && e.vehicle.type === 'LONG' && e.vehicle.remainingPasses === 2
  ).length;

  if (
    incomingWaitingCount > 0 &&
    gameState.waitingArea.length + incomingWaitingCount > config.waitingCapacity
  ) {
    return {
      valid: false,
      error: `Waiting Area FULL (${gameState.waitingArea.length}/${config.waitingCapacity} slots)! Clear a waiting LONG vehicle (Pass 2) first.`,
    };
  }

  return { valid: true, selectedEntries: entries };
}

/* ============================================================================
 * 10. ROUND EXECUTION, ANIMATION & UNDO STACK
 * ============================================================================ */
function createStateSnapshot(actionLabel) {
  return {
    queue: gameState.queue.toArray().map((v) => ({ ...v })),
    waitingArea: gameState.waitingArea.map((v) => ({ ...v })),
    completed: gameState.completed.map((v) => ({ ...v })),
    round: gameState.round,
    selectedIds: [...gameState.selectedIds],
    actionLabel,
  };
}

async function handleGo() {
  if (gameState.isAnimating) return;

  const check = validateSelection();
  if (!check.valid) {
    showFeedback(check.error, 'error');
    triggerPanelShake();
    sound.error();
    return;
  }

  const entries = check.selectedEntries;
  const actionSummary = `R${gameState.round}: ${entries.map((e) => e.vehicle.id).join('+')}`;

  // Step 5: Save complete previous game state in Undo Stack BEFORE modifying state
  const snapshot = createStateSnapshot(actionSummary);
  gameState.undoStack.push(snapshot);

  gameState.isAnimating = true;
  hideFeedback();
  renderControlsOnly();

  // Trigger vehicle animations + gate barrier lift
  sound.pass();
  await animateSelectedVehicles(entries);

  // Process state transitions for each selected vehicle
  entries.forEach(({ vehicle, location }) => {
    if (location === 'QUEUE') {
      const removed = gameState.queue.removeById(vehicle.id);
      if (!removed) return;
      removed.remainingPasses -= 1;

      if (removed.remainingPasses > 0) {
        // LONG vehicle after Pass 1 -> enters Waiting Area (never exits on Pass 1)
        removed.status = 'WAITING';
        removed.position = gameState.waitingArea.length;
        gameState.waitingArea.push(removed);
      } else {
        // SMALL vehicle after Pass 1 -> exits permanently
        removed.status = 'COMPLETED';
        removed.position = -1;
        gameState.completed.push(removed);
      }
    } else if (location === 'WAITING') {
      const wIdx = gameState.waitingArea.findIndex((v) => v.id === vehicle.id);
      if (wIdx === -1) return;
      const [removed] = gameState.waitingArea.splice(wIdx, 1);
      // Sync waiting positions
      gameState.waitingArea.forEach((v, i) => {
        v.position = i;
      });
      removed.remainingPasses -= 1;
      removed.status = 'COMPLETED';
      removed.position = -1;
      gameState.completed.push(removed);
    }
  });

  // Clear selection, advance round, unlock controls
  gameState.selectedIds = [];
  gameState.round += 1;
  gameState.isAnimating = false;

  renderAll();

  // Check win condition: both Queue and Waiting Area must be empty
  if (gameState.queue.isEmpty() && gameState.waitingArea.length === 0) {
    setTimeout(showWinScreen, 350);
  }
}

function handleUndo() {
  if (gameState.isAnimating || gameState.undoStack.isEmpty()) return;

  const prevState = gameState.undoStack.pop();
  gameState.queue.replaceAll(prevState.queue);
  gameState.waitingArea = prevState.waitingArea.map((v) => ({ ...v }));
  gameState.completed = prevState.completed.map((v) => ({ ...v }));
  gameState.round = prevState.round;
  gameState.selectedIds = [...prevState.selectedIds];
  gameState.undosUsed += 1;

  sound.undo();
  showFeedback(`Undo restored Round ${prevState.round} from Stack!`, 'info');
  renderAll();
}

/**
 * Animate vehicles smoothly driving through the toll gate (and into Waiting Area or Exit).
 */
function animateSelectedVehicles(entries) {
  return new Promise((resolve) => {
    const gateArm = dom.tollGateArm;
    const exitRect = dom.exitZone.getBoundingClientRect();
    const waitRect = dom.waitingAreaPanel.getBoundingClientRect();
    const boothRect = dom.tollBoothStation.getBoundingClientRect();

    gateArm.classList.add('is-open');

    const ghosts = [];
    entries.forEach(({ vehicle, location }) => {
      const sourceEl = document.querySelector(`[data-vehicle-id="${vehicle.id}"]`);
      if (!sourceEl) return;

      const srcRect = sourceEl.getBoundingClientRect();
      sourceEl.style.opacity = '0.2';

      const ghost = document.createElement('div');
      ghost.className = 'passing-ghost';
      ghost.innerHTML = getVehicleSVG(vehicle, false);
      ghost.style.left = `${srcRect.left}px`;
      ghost.style.top = `${srcRect.top + 16}px`;
      document.body.appendChild(ghost);
      ghosts.push(ghost);

      const goingToWaiting = location === 'QUEUE' && vehicle.type === 'LONG';

      requestAnimationFrame(() => {
        if (goingToWaiting) {
          // Pass 1 LONG vehicle drives toward gate then glides into Waiting Area
          const midX = boothRect.left - srcRect.left - 18;
          const targetX = waitRect.left + waitRect.width / 2 - srcRect.left - srcRect.width / 2;
          const targetY = waitRect.top + waitRect.height / 2 - srcRect.top - 10;

          ghost.style.transform = `translate(${midX}px, 0px)`;
          setTimeout(() => {
            ghost.style.transform = `translate(${targetX}px, ${targetY}px) scale(0.92)`;
          }, 260);
        } else {
          // Exiting vehicle (SMALL or LONG Pass 2) drives straight through gate to EXIT >>
          const targetX = exitRect.right - srcRect.left + 20;
          const targetY = boothRect.top + 38 - srcRect.top;
          ghost.style.transform = `translate(${targetX}px, ${targetY}px)`;
          setTimeout(() => {
            ghost.style.opacity = '0';
          }, 420);
        }
      });
    });

    setTimeout(() => {
      ghosts.forEach((g) => g.remove());
      gateArm.classList.remove('is-open');
      resolve();
    }, 680);
  });
}

/* ============================================================================
 * 11. SCORING & WIN SCREEN
 * ============================================================================ */
function computeFinalScore(roundsUsed, optimalRounds, levelId, undosUsed) {
  const baseCompletion = 500;
  const efficiencyBonus = Math.round(500 * (optimalRounds / Math.max(1, roundsUsed)));
  const diff = Math.max(0, roundsUsed - optimalRounds);

  let modeBonus = 0;
  if (levelId === 2) {
    modeBonus = diff === 0 ? 150 : diff === 1 ? 75 : 25;
  } else if (levelId === 3) {
    modeBonus = diff === 0 ? 300 : diff === 1 ? 150 : 60;
  }

  // Strategic undo reward / minor spam guard (never negative)
  let undoAdjustment = 0;
  if (undosUsed > 0 && undosUsed <= 2 && diff === 0) {
    undoAdjustment = 50;
  } else if (undosUsed > 2) {
    undoAdjustment = -15 * (undosUsed - 2);
  }

  const totalScore = Math.max(0, baseCompletion + efficiencyBonus + modeBonus + undoAdjustment);
  return {
    totalScore,
    baseCompletion,
    efficiencyBonus,
    modeBonus,
    undoAdjustment,
  };
}

function showWinScreen() {
  const roundsUsed = Math.max(1, gameState.round - 1);
  const optimal = gameState.optimalRounds;
  const diff = Math.max(0, roundsUsed - optimal);
  const efficiency = Math.min(100, Math.round((optimal / roundsUsed) * 100));
  const scoreInfo = computeFinalScore(
    roundsUsed,
    optimal,
    gameState.currentLevelId,
    gameState.undosUsed
  );

  let stars = '⭐';
  if (diff === 0) stars = '⭐⭐⭐';
  else if (diff <= 1) stars = '⭐⭐';

  dom.winSubtitle.textContent =
    diff === 0
      ? `Perfect Greedy Strategy on ${LEVELS[gameState.currentLevelId].label}!`
      : `All ${gameState.totalVehicles} vehicles cleared ${LEVELS[gameState.currentLevelId].label}!`;

  dom.winStars.textContent = stars;
  dom.winRoundsUsed.textContent = roundsUsed;
  dom.winBestRounds.textContent = optimal;
  dom.winDiff.textContent = diff === 0 ? '+0 (Optimal!)' : `+${diff}`;
  dom.winEfficiency.textContent = `${efficiency}%`;
  dom.winScore.textContent = scoreInfo.totalScore;
  dom.winScoreBreakdown.textContent =
    `Base: ${scoreInfo.baseCompletion} + Efficiency: ${scoreInfo.efficiencyBonus}` +
    (scoreInfo.modeBonus ? ` + Mode Bonus: ${scoreInfo.modeBonus}` : '') +
    (scoreInfo.undoAdjustment !== 0
      ? ` ${scoreInfo.undoAdjustment > 0 ? '+' : '-'} Undo: ${Math.abs(scoreInfo.undoAdjustment)}`
      : '');

  dom.btnNextLevel.style.display = gameState.currentLevelId < 3 ? 'inline-flex' : 'none';

  renderConfetti();
  sound.win();
  showScreen('win');
}

function renderConfetti() {
  dom.confettiLayer.innerHTML = '';
  const colors = ['#f97316', '#22c55e', '#3b82f6', '#facc15', '#ec4899', '#8b5cf6'];
  for (let i = 0; i < 36; i += 1) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.left = `${(i * 17) % 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${(i % 9) * 0.25}s`;
    piece.style.animationDuration = `${2.8 + (i % 4) * 0.5}s`;
    dom.confettiLayer.appendChild(piece);
  }
}

/* ============================================================================
 * 12. RENDERING FUNCTIONS
 * ============================================================================ */
function renderAll() {
  renderTopBarAndStatus();
  renderQueue();
  renderWaitingArea();
  renderCompletedTray();
  renderControlsOnly();
}

function renderTopBarAndStatus() {
  const config = LEVELS[gameState.currentLevelId];
  dom.hudLevelName.textContent = config.label;

  dom.levelTabs.forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.level) === config.id);
  });

  dom.modeRuleHint.textContent = config.strictFIFO
    ? 'Strict FIFO: Only FRONT vehicle(s) or Waiting Area buses!'
    : 'Free Selection: Click any vehicle in Queue or Waiting Area (Max 2 units)';

  const queueSize = gameState.queue.size();
  const waitingSize = gameState.waitingArea.length;
  const remainingVehicles = queueSize + waitingSize;
  const completedCount = gameState.completed.length;
  const roundsCompletedSoFar = gameState.round - 1;

  // Remaining passes calculation for smooth progress bar
  const remainingPasses =
    gameState.queue.toArray().reduce((s, v) => s + v.remainingPasses, 0) +
    gameState.waitingArea.reduce((s, v) => s + v.remainingPasses, 0);
  const passesDone = gameState.totalRequiredPasses - remainingPasses;
  const progressPct =
    gameState.totalRequiredPasses > 0
      ? Math.round((passesDone / gameState.totalRequiredPasses) * 100)
      : 0;

  // Optimal comparison based on current rounds vs remaining optimal
  const remainingOptimal = calculateOptimalRounds(
    gameState.queue.toArray(),
    gameState.waitingArea,
    config
  );
  const projectedTotal = roundsCompletedSoFar + remainingOptimal;
  const diff = Math.max(0, projectedTotal - gameState.optimalRounds);
  const efficiency =
    projectedTotal > 0 ? Math.min(100, Math.round((gameState.optimalRounds / projectedTotal) * 100)) : 100;

  dom.statRemaining.textContent = `${remainingVehicles}`;
  dom.statCompleted.textContent = `${completedCount} / ${gameState.totalVehicles}`;
  dom.statRound.textContent = `${gameState.round}`;
  dom.statOptimal.textContent = `${gameState.optimalRounds}`;
  dom.statDiff.textContent = diff === 0 ? '+0' : `+${diff}`;
  dom.statEfficiency.textContent = `${efficiency}%`;
  dom.statProgressText.textContent = `${progressPct}%`;
  dom.progressFill.style.width = `${progressPct}%`;
  dom.exitCounterBadge.textContent = `${completedCount} Exited`;
}

function renderQueue() {
  const queueArr = gameState.queue.toArray();
  const config = LEVELS[gameState.currentLevelId];
  dom.queueTrack.innerHTML = '';

  if (queueArr.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'queue-empty-msg';
    empty.textContent =
      gameState.waitingArea.length > 0
        ? 'Main queue empty — clear remaining vehicle(s) in Waiting Area!'
        : 'All vehicles cleared!';
    dom.queueTrack.appendChild(empty);
    return;
  }

  queueArr.forEach((vehicle, index) => {
    const isSelected = gameState.selectedIds.includes(vehicle.id);
    const isFront = index === 0;
    const isRear = index === queueArr.length - 1;

    // Highlight eligible FIFO vehicles in Level 3
    let isEligibleFifo = !config.strictFIFO;
    if (config.strictFIFO) {
      if (isFront) isEligibleFifo = true;
      if (index === 1 && queueArr[0].type === 'SMALL' && vehicle.type === 'SMALL') {
        isEligibleFifo = true;
      }
    }

    const card = document.createElement('button');
    card.type = 'button';
    card.className = [
      'vehicle-card',
      isSelected ? 'is-selected' : '',
      config.strictFIFO && isEligibleFifo ? 'is-eligible-fifo' : '',
      gameState.justEnteredIds.has(vehicle.id) ? 'is-entering' : '',
    ]
      .filter(Boolean)
      .join(' ');
    card.dataset.vehicleId = vehicle.id;
    card.setAttribute(
      'aria-label',
      `${vehicle.id}, ${vehicle.type}, ${vehicle.remainingPasses} passes remaining${isFront ? ', Front of queue' : ''}`
    );

    const posBadges = [];
    if (isFront) posBadges.push('<span class="queue-pos-tag queue-pos-tag--front">FRONT</span>');
    if (isRear) posBadges.push('<span class="queue-pos-tag queue-pos-tag--rear">REAR</span>');

    card.innerHTML = `
      ${isSelected ? '<span class="select-check-badge">✓</span>' : ''}
      <div class="vehicle-badges-top">
        <span class="vehicle-id-pill">${vehicle.id}</span>
        <span class="vehicle-pass-pill ${vehicle.remainingPasses === 2 ? 'two-left' : 'one-left'}">
          ${vehicle.remainingPasses} pass${vehicle.remainingPasses > 1 ? 'es' : ''}
        </span>
      </div>
      <div class="vehicle-svg-wrap">${getVehicleSVG(vehicle, false)}</div>
      <div class="vehicle-meta-bottom">
        <span class="vehicle-type-tag">${vehicle.type}</span>
        ${posBadges.join('')}
      </div>
    `;

    card.addEventListener('click', () => toggleVehicleSelection(vehicle.id));
    dom.queueTrack.appendChild(card);
  });
}

function renderWaitingArea() {
  const config = LEVELS[gameState.currentLevelId];
  const waiting = gameState.waitingArea;
  const isLimited = Number.isFinite(config.waitingCapacity);

  dom.waitingCapacityBadge.textContent = isLimited
    ? `${waiting.length} / ${config.waitingCapacity} Slots`
    : `${waiting.length} Waiting (Unlimited)`;
  dom.waitingAreaPanel.classList.toggle(
    'is-full',
    isLimited && waiting.length >= config.waitingCapacity
  );

  dom.waitingSlots.innerHTML = '';

  if (waiting.length === 0 && !isLimited) {
    const emptyMsg = document.createElement('span');
    emptyMsg.className = 'waiting-empty-msg';
    emptyMsg.textContent = 'No long vehicles waiting yet';
    dom.waitingSlots.appendChild(emptyMsg);
    return;
  }

  waiting.forEach((vehicle) => {
    const isSelected = gameState.selectedIds.includes(vehicle.id);
    const card = document.createElement('button');
    card.type = 'button';
    card.className = `vehicle-card ${isSelected ? 'is-selected' : ''}`;
    card.dataset.vehicleId = vehicle.id;
    card.setAttribute('aria-label', `Waiting vehicle ${vehicle.id}, 1 pass remaining`);

    card.innerHTML = `
      ${isSelected ? '<span class="select-check-badge">✓</span>' : ''}
      <div class="vehicle-badges-top">
        <span class="vehicle-id-pill">${vehicle.id}</span>
        <span class="vehicle-pass-pill one-left">1 pass left</span>
      </div>
      <div class="vehicle-svg-wrap">${getVehicleSVG(vehicle, false)}</div>
      <div class="vehicle-meta-bottom">
        <span class="vehicle-type-tag">PASS 2 READY</span>
      </div>
    `;

    card.addEventListener('click', () => toggleVehicleSelection(vehicle.id));
    dom.waitingSlots.appendChild(card);
  });

  if (isLimited) {
    for (let i = waiting.length; i < config.waitingCapacity; i += 1) {
      const emptySlot = document.createElement('div');
      emptySlot.className = 'waiting-slot-placeholder';
      emptySlot.textContent = `Slot ${i + 1} Empty`;
      dom.waitingSlots.appendChild(emptySlot);
    }
  }
}

function renderCompletedTray() {
  dom.completedList.innerHTML = '';
  if (gameState.completed.length === 0) {
    const span = document.createElement('span');
    span.className = 'completed-empty';
    span.textContent = 'None yet — clear vehicles through the gate!';
    dom.completedList.appendChild(span);
    return;
  }

  gameState.completed.forEach((v) => {
    const chip = document.createElement('span');
    chip.className = 'completed-chip';
    chip.textContent = `${v.id} (${v.type})`;
    dom.completedList.appendChild(chip);
  });
}

function renderControlsOnly() {
  const entries = getSelectedVehicles();
  const totalUnits = entries.reduce((sum, e) => sum + e.vehicle.capacityCost, 0);

  dom.panelRoundNum.textContent = `${gameState.round}`;
  dom.panelBestRounds.textContent = `${gameState.optimalRounds} rounds`;
  dom.capacityUsedBadge.textContent = `${totalUnits} / ${GATE_MAX_CAPACITY} used`;
  dom.capacityUsedBadge.classList.toggle('full', totalUnits === GATE_MAX_CAPACITY);

  const pct = Math.min(100, (totalUnits / GATE_MAX_CAPACITY) * 100);
  dom.capacityMeterFill.style.width = `${pct}%`;
  dom.capacityMeterFill.style.background =
    totalUnits > GATE_MAX_CAPACITY
      ? 'linear-gradient(90deg, #f87171, #dc2626)'
      : 'linear-gradient(90deg, #38bdf8, #22c55e)';

  // Render Slot 1 & Slot 2
  [dom.slot0, dom.slot1].forEach((slotEl, idx) => {
    const entry = entries[idx];
    if (!entry) {
      slotEl.className = 'vehicle-slot empty';
      slotEl.innerHTML = `<span class="slot-placeholder">Slot ${idx + 1}</span>`;
      slotEl.onclick = null;
    } else {
      slotEl.className = 'vehicle-slot filled';
      slotEl.innerHTML = `
        ${getVehicleSVG(entry.vehicle, true)}
        <span class="slot-id-label">${entry.vehicle.id} (${entry.vehicle.capacityCost}u)</span>
      `;
      slotEl.onclick = () => toggleVehicleSelection(entry.vehicle.id);
    }
  });

  // Selection description text
  if (entries.length === 0) {
    dom.selectionSummary.textContent = 'Select 1 or 2 vehicles';
    dom.selectionSummary.style.color = '#64748b';
  } else if (totalUnits > GATE_MAX_CAPACITY) {
    dom.selectionSummary.textContent = `Over capacity (${totalUnits} / 2 units)!`;
    dom.selectionSummary.style.color = '#dc2626';
  } else if (entries.length === 2) {
    dom.selectionSummary.textContent = 'Pass 2 small cars (2 units)';
    dom.selectionSummary.style.color = '#15803d';
  } else if (entries[0].vehicle.type === 'LONG') {
    const passLabel = entries[0].location === 'QUEUE' ? 'Pass 1 → Waiting Area' : 'Pass 2 → Exit!';
    dom.selectionSummary.textContent = `Long vehicle (${passLabel})`;
    dom.selectionSummary.style.color = '#b45309';
  } else {
    dom.selectionSummary.textContent = 'Pass 1 small car (1 unit)';
    dom.selectionSummary.style.color = '#15803d';
  }

  dom.btnClearSelection.hidden = entries.length === 0;

  // Render Undo Stack History
  const frames = gameState.undoStack.toArray();
  dom.undoStackList.innerHTML = '';
  if (frames.length === 0) {
    const empty = document.createElement('span');
    empty.className = 'stack-empty';
    empty.textContent = 'Empty (0 moves)';
    dom.undoStackList.appendChild(empty);
  } else {
    frames.forEach((frame, idx) => {
      const chip = document.createElement('span');
      chip.className = `stack-frame-chip ${idx === frames.length - 1 ? 'is-top' : ''}`;
      chip.textContent = `R${frame.round}`;
      chip.title = frame.actionLabel;
      dom.undoStackList.appendChild(chip);
    });
  }

  dom.btnGo.disabled = gameState.isAnimating;
  dom.btnUndo.disabled = gameState.isAnimating || gameState.undoStack.isEmpty();
}

/* ============================================================================
 * 13. FEEDBACK & MODAL HELPERS
 * ============================================================================ */
let feedbackTimer = null;

function showFeedback(message, type = 'info') {
  if (feedbackTimer) clearTimeout(feedbackTimer);
  dom.feedbackBanner.textContent = message;
  dom.feedbackBanner.className = `feedback-banner ${type}`;
  feedbackTimer = setTimeout(hideFeedback, 4500);
}

function hideFeedback() {
  dom.feedbackBanner.className = 'feedback-banner hidden';
  dom.feedbackBanner.textContent = '';
}

function triggerPanelShake() {
  dom.controlPanel.classList.remove('shake');
  void dom.controlPanel.offsetWidth;
  dom.controlPanel.classList.add('shake');
}

function openHelpModal() {
  dom.helpModal.classList.remove('hidden');
}

function closeHelpModal() {
  dom.helpModal.classList.add('hidden');
}

/* ============================================================================
 * 14. EVENT LISTENERS & INITIALIZATION
 * ============================================================================ */
function bindEvents() {
  dom.btnPlayGame.addEventListener('click', () => startLevel(1));
  dom.btnHowToPlay.addEventListener('click', openHelpModal);
  dom.btnHelpIngame.addEventListener('click', openHelpModal);
  dom.btnCloseHelp.addEventListener('click', closeHelpModal);
  dom.btnHelpGotIt.addEventListener('click', closeHelpModal);

  dom.helpModal.addEventListener('click', (e) => {
    if (e.target === dom.helpModal) closeHelpModal();
  });

  document.querySelectorAll('.btn-start-level').forEach((btn) => {
    btn.addEventListener('click', () => startLevel(Number(btn.dataset.level)));
  });

  dom.levelTabs.forEach((btn) => {
    btn.addEventListener('click', () => startLevel(Number(btn.dataset.level)));
  });

  dom.btnHome.addEventListener('click', () => showScreen('home'));
  dom.btnWinHome.addEventListener('click', () => showScreen('home'));

  dom.btnRestart.addEventListener('click', () => startLevel(gameState.currentLevelId));
  dom.btnWinRestart.addEventListener('click', () => startLevel(gameState.currentLevelId));
  dom.btnNextLevel.addEventListener('click', () => {
    const nextId = Math.min(3, gameState.currentLevelId + 1);
    startLevel(nextId);
  });

  dom.btnClearSelection.addEventListener('click', clearSelection);
  dom.btnGo.addEventListener('click', handleGo);
  dom.btnUndo.addEventListener('click', handleUndo);

  dom.btnSound.addEventListener('click', () => {
    sound.enabled = !sound.enabled;
    dom.btnSound.textContent = sound.enabled ? '🔊' : '🔇';
  });

  // Keyboard convenience: Enter -> GO, Z / Ctrl+Z -> Undo, Escape -> Close modal or clear selection
  document.addEventListener('keydown', (e) => {
    if (!dom.helpModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closeHelpModal();
      return;
    }
    if (!dom.screens.game.classList.contains('screen--active')) return;

    if (e.key === 'Enter') {
      handleGo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      handleUndo();
    } else if (e.key === 'Escape') {
      clearSelection();
    }
  });
}

// Expose deterministic helpers for testing/inspection without polluting global logic
window.TollMasterDebug = {
  getState: () => ({
    level: gameState.currentLevelId,
    round: gameState.round,
    optimalRounds: gameState.optimalRounds,
    queue: gameState.queue.toArray(),
    waitingArea: [...gameState.waitingArea],
    completed: [...gameState.completed],
    selectedIds: [...gameState.selectedIds],
    undoStackSize: gameState.undoStack.size(),
  }),
  calculateOptimalRounds,
  LEVELS,
};

bindEvents();