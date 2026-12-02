import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  createBuildingModel,
  createCarModel,
  createEmergencyTriangleModel,
  createHospitalModel,
  createMotorcycleModel,
  createPedestrianModel,
  createPoliceOfficerModel,
  createRailwayCrossingModel,
  createSignPostModel,
  createSkidMarkModel,
  createStreetLampModel,
  createTrafficLightModel,
  createTrainModel,
  createTreeModel,
  createTunnelModel,
} from './models.js';
import {
  getCrosswalkTexture,
  getCurbSidewalkTexture,
  getRoadTexture,
  getSignCanvas,
  setMaxAnisotropy,
} from './textures.js';

const SEGMENT_LEN = 76;
const ROAD_WIDTH = 14.0;
const LANE_RIGHT_X = 2.4;

// متغیرهای از پیش تخصیص‌یافته برای جلوگیری از Garbage Collection در حلقه فریم
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
const _curLookAt = new THREE.Vector3(0, 1.4, -10);
const _tmpVec = new THREE.Vector3();
const _tmpActorWorld = new THREE.Vector3();

const ATMOSPHERES = [
  { name: 'روز آفتابی', sky: 0x8ec5ea, fog: 0xaad4f0, sunColor: 0xfff7e6, sunIntensity: 1.55, hemiSky: 0x9bd0ff, hemiGround: 0x475569 },
  { name: 'غروب طلایی', sky: 0xe29578, fog: 0xe6a88c, sunColor: 0xffd194, sunIntensity: 1.4, hemiSky: 0xfdba74, hemiGround: 0x334155 },
  { name: 'صبح خنک', sky: 0x94b8d7, fog: 0xb0cbe0, sunColor: 0xffffff, sunIntensity: 1.45, hemiSky: 0xbae6fd, hemiGround: 0x475569 },
];

const VEHICLE_PALETTE = [
  0xdc2626, // قرمز
  0x2563eb, // آبی متالیک
  0x059669, // سبز یشمی
  0xf59e0b, // زرد تاکسی
  0xf8fafc, // سفید صدفی
  0xcbd5e1, // نقره‌ای
  0x475569, // نوک‌مدادی
  0x0284c7, // آبی آسمانی
  0x7c3aed, // بنفش
  0x991b1b, // زرشکی
  0x0f766e, // سبز آبی
  0xea580c, // نارنجی
  0x1e293b, // سرمه‌ای
];

function pickDistinctColors(count, exclude = []) {
  const pool = VEHICLE_PALETTE.filter((c) => !exclude.includes(c));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

const NAMED_VEHICLE_COLORS = {
  red: 0xdc2626,
  blue: 0x2563eb,
  green: 0x16a34a,
  yellow: 0xf59e0b,
  white: 0xf1f5f9,
  silver: 0x64748b,
  orange: 0xf97316,
  purple: 0x7c3aed,
};

function resolveNamedColor(name, fallbackHex) {
  return NAMED_VEHICLE_COLORS[name] ?? fallbackHex;
}

function buildIntersectionActorPath(arm, turn, scenarioLocalZ, halfBox, playerExitTurn, pullOverNeeded) {
  const pts = [];
  const shoulderOff = ROAD_WIDTH / 2 - 0.85;
  const arcSteps = 12;

  let exitArm = 'west';
  if (arm === 'right') {
    exitArm = turn === 'right' ? 'north' : turn === 'left' ? 'south' : 'west';
    if (turn === 'straight') {
      pts.push({ x: -halfBox - 1.5, z: scenarioLocalZ - LANE_RIGHT_X, turnSignal: null });
    } else if (turn === 'right') {
      const r = halfBox - LANE_RIGHT_X;
      const cx = halfBox;
      const cz = scenarioLocalZ - halfBox;
      for (let s = 1; s <= arcSteps; s++) {
        const a = (s / arcSteps) * (Math.PI / 2);
        pts.push({ x: cx - r * Math.sin(a), z: cz + r * Math.cos(a), turnSignal: 'right' });
      }
      pts.push({ x: LANE_RIGHT_X, z: scenarioLocalZ - halfBox - 1.5, turnSignal: null });
    } else {
      const r = halfBox + LANE_RIGHT_X;
      const cx = halfBox;
      const cz = scenarioLocalZ + halfBox;
      for (let s = 1; s <= arcSteps; s++) {
        const a = (s / arcSteps) * (Math.PI / 2);
        pts.push({ x: cx - r * Math.sin(a), z: cz - r * Math.cos(a), turnSignal: 'left' });
      }
      pts.push({ x: -LANE_RIGHT_X, z: scenarioLocalZ + halfBox + 1.5, turnSignal: null });
    }
  } else if (arm === 'left') {
    exitArm = turn === 'right' ? 'south' : turn === 'left' ? 'north' : 'east';
    if (turn === 'straight') {
      pts.push({ x: halfBox + 1.5, z: scenarioLocalZ + LANE_RIGHT_X, turnSignal: null });
    } else if (turn === 'right') {
      const r = halfBox - LANE_RIGHT_X;
      const cx = -halfBox;
      const cz = scenarioLocalZ + halfBox;
      for (let s = 1; s <= arcSteps; s++) {
        const a = (s / arcSteps) * (Math.PI / 2);
        pts.push({ x: cx + r * Math.sin(a), z: cz - r * Math.cos(a), turnSignal: 'right' });
      }
      pts.push({ x: -LANE_RIGHT_X, z: scenarioLocalZ + halfBox + 1.5, turnSignal: null });
    } else {
      const r = halfBox + LANE_RIGHT_X;
      const cx = -halfBox;
      const cz = scenarioLocalZ - halfBox;
      for (let s = 1; s <= arcSteps; s++) {
        const a = (s / arcSteps) * (Math.PI / 2);
        pts.push({ x: cx + r * Math.sin(a), z: cz + r * Math.cos(a), turnSignal: 'left' });
      }
      pts.push({ x: LANE_RIGHT_X, z: scenarioLocalZ - halfBox - 1.5, turnSignal: null });
    }
  } else if (arm === 'front') {
    exitArm = turn === 'right' ? 'west' : turn === 'left' ? 'east' : 'south';
    if (turn === 'straight') {
      pts.push({ x: -LANE_RIGHT_X, z: scenarioLocalZ + halfBox + 1.5, turnSignal: null });
    } else if (turn === 'right') {
      const r = halfBox - LANE_RIGHT_X;
      const cx = -halfBox;
      const cz = scenarioLocalZ - halfBox;
      for (let s = 1; s <= arcSteps; s++) {
        const a = (s / arcSteps) * (Math.PI / 2);
        pts.push({ x: cx + r * Math.cos(a), z: cz + r * Math.sin(a), turnSignal: 'right' });
      }
      pts.push({ x: -halfBox - 1.5, z: scenarioLocalZ - LANE_RIGHT_X, turnSignal: null });
    } else {
      const r = halfBox + LANE_RIGHT_X;
      const cx = halfBox;
      const cz = scenarioLocalZ - halfBox;
      for (let s = 1; s <= arcSteps; s++) {
        const a = (s / arcSteps) * (Math.PI / 2);
        pts.push({ x: cx - r * Math.cos(a), z: cz + r * Math.sin(a), turnSignal: 'left' });
      }
      pts.push({ x: halfBox + 1.5, z: scenarioLocalZ + LANE_RIGHT_X, turnSignal: null });
    }
  }

  const playerTargetArm =
    playerExitTurn === 'right' ? 'east' : playerExitTurn === 'left' ? 'west' : 'north';
  const sameExitAsPlayer = pullOverNeeded && exitArm === playerTargetArm;

  // حرکت کاملاً رو به جلو و منحنی نرم به سمت حاشیه راست جاده (بدون بازگشت به عقب)
  const dStart = sameExitAsPlayer ? halfBox + 2.8 : halfBox + 6.0;
  const dEnd = sameExitAsPlayer ? halfBox + 16.5 : halfBox + 19.5;
  const dPark = sameExitAsPlayer ? halfBox + 20.5 : halfBox + 23.0;
  const pullSteps = sameExitAsPlayer ? 6 : 5;

  for (let s = 1; s <= pullSteps; s++) {
    const t = s / pullSteps;
    const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
    const d = dStart + (dEnd - dStart) * t;
    const lat = LANE_RIGHT_X + (shoulderOff - LANE_RIGHT_X) * ease;
    if (exitArm === 'north') {
      pts.push({ x: lat, z: scenarioLocalZ - d, turnSignal: 'right' });
    } else if (exitArm === 'south') {
      pts.push({ x: -lat, z: scenarioLocalZ + d, turnSignal: 'right' });
    } else if (exitArm === 'west') {
      pts.push({ x: -d, z: scenarioLocalZ - lat, turnSignal: 'right' });
    } else {
      pts.push({ x: d, z: scenarioLocalZ + lat, turnSignal: 'right' });
    }
  }

  if (exitArm === 'north') {
    pts.push({ x: shoulderOff, z: scenarioLocalZ - dPark, turnSignal: 'right', park: true });
  } else if (exitArm === 'south') {
    pts.push({ x: -shoulderOff, z: scenarioLocalZ + dPark, turnSignal: 'right', park: true });
  } else if (exitArm === 'west') {
    pts.push({ x: -dPark, z: scenarioLocalZ - shoulderOff, turnSignal: 'right', park: true });
  } else {
    pts.push({ x: dPark, z: scenarioLocalZ + shoulderOff, turnSignal: 'right', park: true });
  }

  return pts;
}

function buildRoundaboutEntryPath(arm, turn, rbZ, plazaR, armLen) {
  const pts = [];
  const r = 12.25;
  const shoulderOff = ROAD_WIDTH / 2 - 0.98;
  const parkDist = armLen + 11.5;

  let startTheta = Math.PI - 0.22;
  let exitArm = 'east';
  if (arm === 'west') {
    pts.push({ x: -plazaR - 2.0, z: rbZ + LANE_RIGHT_X, turnSignal: turn === 'right' ? 'right' : 'left' });
    startTheta = Math.PI - 0.22;
    exitArm = turn === 'right' ? 'south' : turn === 'left' ? 'north' : 'east';
  } else if (arm === 'north') {
    pts.push({ x: -LANE_RIGHT_X, z: rbZ - plazaR - 2.0, turnSignal: turn === 'right' ? 'right' : 'left' });
    startTheta = -Math.PI / 2 - 0.22;
    exitArm = turn === 'right' ? 'west' : turn === 'left' ? 'east' : 'south';
  } else {
    pts.push({ x: plazaR + 2.0, z: rbZ - LANE_RIGHT_X, turnSignal: turn === 'right' ? 'right' : 'left' });
    startTheta = -0.22;
    exitArm = turn === 'right' ? 'north' : turn === 'left' ? 'south' : 'west';
  }

  const sweep = turn === 'right' ? Math.PI * 0.36 : turn === 'left' ? Math.PI * 1.36 : Math.PI * 0.86;
  const steps = Math.max(10, Math.round((sweep / Math.PI) * 18));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const th = startTheta - sweep * t;
    pts.push({
      x: Math.cos(th) * r,
      z: rbZ + Math.sin(th) * r,
      turnSignal: t > 0.72 ? 'right' : turn === 'right' ? 'right' : 'left',
    });
  }

  if (exitArm === 'south') {
    pts.push({ x: -LANE_RIGHT_X, z: rbZ + plazaR + 2.5, turnSignal: 'right' });
    pts.push({ x: -shoulderOff, z: rbZ + parkDist, turnSignal: 'right', park: true });
  } else if (exitArm === 'east') {
    pts.push({ x: plazaR + 2.5, z: rbZ + LANE_RIGHT_X, turnSignal: 'right' });
    pts.push({ x: parkDist, z: rbZ + shoulderOff, turnSignal: 'right', park: true });
  } else if (exitArm === 'north') {
    pts.push({ x: LANE_RIGHT_X, z: rbZ - plazaR - 2.5, turnSignal: 'right' });
    pts.push({ x: shoulderOff, z: rbZ - parkDist, turnSignal: 'right', park: true });
  } else {
    pts.push({ x: -plazaR - 2.5, z: rbZ - LANE_RIGHT_X, turnSignal: 'right' });
    pts.push({ x: -parkDist, z: rbZ - shoulderOff, turnSignal: 'right', park: true });
  }

  return pts;
}

function computeIntersectionWaves(participants) {
  // participants: array of { id: 'player'|'right'|'left'|'front', isMain, isEmergency, turn }
  const beats = new Map();
  participants.forEach((p) => beats.set(p.id, new Set()));

  const clockwiseNext = {
    left: 'player',
    player: 'right',
    right: 'front',
    front: 'left',
  };
  const oppositeOf = {
    player: 'front',
    front: 'player',
    right: 'left',
    left: 'right',
  };

  for (let i = 0; i < participants.length; i++) {
    for (let j = 0; j < participants.length; j++) {
      if (i === j) continue;
      const a = participants[i];
      const b = participants[j];
      if (a.isEmergency && !b.isEmergency) {
        beats.get(a.id).add(b.id);
        continue;
      }
      if (!a.isEmergency && b.isEmergency) continue;

      if (a.isMain && !b.isMain) {
        beats.get(a.id).add(b.id);
        continue;
      }
      if (!a.isMain && b.isMain) continue;

      if (clockwiseNext[b.id] === a.id) {
        beats.get(a.id).add(b.id);
      } else if (oppositeOf[a.id] === b.id) {
        if (a.turn !== 'left' && b.turn === 'left') {
          beats.get(a.id).add(b.id);
        }
      }
    }
  }

  const inDeg = new Map();
  participants.forEach((p) => inDeg.set(p.id, 0));
  for (const [, set] of beats) {
    for (const target of set) {
      inDeg.set(target, (inDeg.get(target) || 0) + 1);
    }
  }

  const waves = new Map();
  const remaining = new Set(participants.map((p) => p.id));
  const turnRank = { straight: 0, right: 1, left: 2 };
  const armRank = { right: 0, front: 1, player: 2, left: 3 };
  const byId = new Map(participants.map((p) => [p.id, p]));
  let wave = 0;

  while (remaining.size > 0) {
    const ready = [...remaining].filter((id) => (inDeg.get(id) || 0) === 0);
    const pool = ready.length > 0 ? ready : [...remaining];
    pool.sort((idA, idB) => {
      const a = byId.get(idA);
      const b = byId.get(idB);
      if (a.isEmergency !== b.isEmergency) return a.isEmergency ? -1 : 1;
      if (a.isMain !== b.isMain) return a.isMain ? -1 : 1;
      const tDiff = (turnRank[a.turn] ?? 0) - (turnRank[b.turn] ?? 0);
      if (tDiff !== 0) return tDiff;
      return (armRank[idA] ?? 9) - (armRank[idB] ?? 9);
    });
    // انتخاب دقیقاً یک خودرو در هر نوبت تا هیچ دو خودرویی همزمان وارد تقاطع نشوند
    const chosenId = ready.length > 0 ? pool[0] : (pool.find((id) => id !== 'player') || pool[0]);
    waves.set(chosenId, wave);
    remaining.delete(chosenId);
    for (const target of beats.get(chosenId) || []) {
      if (remaining.has(target)) {
        inDeg.set(target, Math.max(0, (inDeg.get(target) || 0) - 1));
      }
    }
    wave++;
  }
  return waves;
}

function localToWorld(sx, sz, h, lx, lz) {
  const cosH = Math.cos(h);
  const sinH = Math.sin(h);
  return {
    x: sx + lx * cosH + lz * sinH,
    z: sz - lx * sinH + lz * cosH,
  };
}

function worldToLocal(sx, sz, h, wx, wz) {
  const dx = wx - sx;
  const dz = wz - sz;
  const cosH = Math.cos(h);
  const sinH = Math.sin(h);
  return {
    lx: dx * cosH - dz * sinH,
    lz: dx * sinH + dz * cosH,
  };
}

function normalizeAngleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function traceRoundedRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, w, h, r);
    return;
  }
  const rad = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
}

export class DrivingWorld {
  constructor(container, callbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = false;
    this.is2dFallback = false;
    this.canvas2d = null;
    this.ctx2d = null;
    this.cam2dPos = { x: LANE_RIGHT_X, z: -8 };
    this.cam2dYaw = 0;
    this.cam2dScale = 15;
    this.static2dRefs = [];
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.clock = new THREE.Clock();
    this.frameId = 0;
    this.disposed = false;

    this.mode = 'menu'; // 'menu' | 'driving' | 'question' | 'feedback' | 'results'
    this.deck = [];
    this.currentIdx = 0;
    this.playerCar = null;
    this.carPos = new THREE.Vector3(LANE_RIGHT_X, 0, 0);
    this.carYaw = 0;
    this.speed = 0;
    this.boostActive = false;
    this.steerInput = 0;
    this.manualLateral = 0;
    this.playerSteerAngle = 0;
    this.yieldWaitTimer = 0;
    this.lastHudSignal = null;

    this.waypoints = [];
    this.wpIndex = 0;
    this.questionMeta = [];
    this.slopeSegs = [];
    this.tunnelZones = [];

    this.dynamicGroup = new THREE.Group();
    this.animatedProps = [];
    this.trafficLights = [];
    this.railwayCrossings = [];
    this.trafficActors = [];
    this.pedestrianActors = [];
    this.obstacleVehicles = [];
    this.skidMarks2d = [];
    this.brakePitch = 0;
    this.activeEnv = 'day';
    this.skyPalette = ATMOSPHERES[0];
    this._envColor = new THREE.Color();
    this._fogColor = new THREE.Color();
    this._groundColor = new THREE.Color(0x3b4938);
    this.rainMesh = null;
    this.snowMesh = null;
    this._weatherDrops = [];

    this._initScene();
  }

  _detectSoftwareGlFromContext(gl) {
    try {
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  _createWebGLRenderer() {
    const attempts = [
      () =>
        new THREE.WebGLRenderer({
          antialias: true,
          powerPreference: 'high-performance',
        }),
      () =>
        new THREE.WebGLRenderer({
          antialias: false,
          alpha: false,
          powerPreference: 'default',
        }),
      () =>
        new THREE.WebGLRenderer({
          antialias: false,
          alpha: false,
          stencil: false,
          failIfMajorPerformanceCaveat: false,
        }),
      () => {
        const canvas = document.createElement('canvas');
        const attrsList = [
          { antialias: false, alpha: false, depth: true, stencil: false, failIfMajorPerformanceCaveat: false },
          { antialias: false, failIfMajorPerformanceCaveat: false },
          undefined,
        ];
        for (const attrs of attrsList) {
          const gl =
            (attrs ? canvas.getContext('webgl2', attrs) : canvas.getContext('webgl2')) ||
            (attrs ? canvas.getContext('experimental-webgl2', attrs) : canvas.getContext('experimental-webgl2'));
          if (gl) {
            return new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
          }
        }
        return null;
      },
    ];

    for (const create of attempts) {
      try {
        const renderer = create();
        if (renderer) return renderer;
      } catch {
        // امتحان حالت بعدی
      }
    }
    return null;
  }

  _attachWebGLRenderer(renderer, width, height) {
    this.renderer = renderer;
    this.isSoftwareGl = this._detectSoftwareGlFromContext(this.renderer.getContext());
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    setMaxAnisotropy(this.renderer.capabilities.getMaxAnisotropy());

    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this._stopLoop();
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this._startLoop();
    });

    if (!this.renderer.domElement.parentNode) {
      this.container.appendChild(this.renderer.domElement);
    }

    if (this.scene && !this.scene.environment) {
      try {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
        pmrem.dispose();
      } catch {
        // ادامه بدون محیط بازتابی PMREM در دستگاه‌های محدود
      }
    }
  }

  _init2dFallback(width, height) {
    if (this.canvas2d && this.ctx2d) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas2d.width = Math.max(1, Math.floor(width * dpr));
      this.canvas2d.height = Math.max(1, Math.floor(height * dpr));
      this.canvas2d.style.display = 'block';
      this.is2dFallback = true;
      return true;
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';

    this.container.appendChild(canvas);
    this.canvas2d = canvas;
    this.ctx2d = ctx;
    this.is2dFallback = true;
    return true;
  }

  isWebGLAvailable() {
    return Boolean(this.renderer && !this.renderer.getContext?.().isContextLost?.());
  }

  setRenderMode(mode) {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (mode === '2d') {
      const ok = this._init2dFallback(width, height);
      if (ok && this.renderer?.domElement) {
        this.renderer.domElement.style.display = 'none';
      }
      return ok;
    }
    if (!this.renderer || this.renderer.getContext?.().isContextLost?.()) {
      if (this.renderer?.domElement?.parentNode) {
        this.renderer.domElement.remove();
      }
      this.renderer?.dispose?.();
      this.renderer = null;
      const freshRenderer = this._createWebGLRenderer();
      if (!freshRenderer) {
        return false;
      }
      this._attachWebGLRenderer(freshRenderer, width, height);
    }
    this.is2dFallback = false;
    this.renderer.domElement.style.display = 'block';
    if (this.canvas2d) {
      this.canvas2d.style.display = 'none';
    }
    this._handleResize();
    if (!this.frameId) {
      this._startLoop();
    }
    return true;
  }

  _initScene() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.skyPalette.sky);
    this.scene.fog = new THREE.Fog(this.skyPalette.fog, 55, 220);

    const renderer = this._createWebGLRenderer();
    if (!renderer) {
      const ok2d = this._init2dFallback(width, height);
      if (!ok2d) {
        this.callbacks.onWebGLError?.(new Error('WebGL and 2D Canvas unavailable'));
        return;
      }
    } else {
      this._attachWebGLRenderer(renderer, width, height);
    }

    // near = 0.6 برای دقت بسیار بالاتر بافر عمق و حذف کامل لرزش (Z-fighting)
    this.camera = new THREE.PerspectiveCamera(54, width / height, 0.6, 320);
    this.camera.position.set(LANE_RIGHT_X + 0.5, 3.2, 8);
    this.camera.lookAt(LANE_RIGHT_X, 1.3, -14);

    this.hemiLight = new THREE.HemisphereLight(
      this.skyPalette.hemiSky,
      this.skyPalette.hemiGround,
      0.75,
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(this.skyPalette.sunColor, this.skyPalette.sunIntensity);
    this.sunLight.position.set(24, 38, 22);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 110;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this._createEndlessTerrain();
    this._initWeatherEffects();

    this.playerCar = createCarModel({
      color: 0xf1f5f9,
      carModel: 'dena',
      isSoftwareGl: this.isSoftwareGl,
    });
    this.playerCar.position.copy(this.carPos);
    this.scene.add(this.playerCar);

    this.scene.add(this.dynamicGroup);
    this._buildPreviewScenery();

    if (this.renderer && !this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // ادامه در صورت محدودیت کامپایل اولیه
      }
    }

    this._onResize = () => this._handleResize();
    window.addEventListener('resize', this._onResize);

    this._startLoop();
  }

  _initWeatherEffects() {
    if (!this.scene) return;
    // ۱. قطرات باران و طوفان (LineSegments اطراف خودرو)
    const rainCount = 420;
    const rainPositions = new Float32Array(rainCount * 6);
    this._weatherDrops = [];
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 38;
      const ry = Math.random() * 18;
      const rz = (Math.random() - 0.5) * 38;
      this._weatherDrops.push({ x: rx, y: ry, z: rz, speed: 24 + Math.random() * 10 });
      const idx = i * 6;
      rainPositions[idx] = rx;
      rainPositions[idx + 1] = ry;
      rainPositions[idx + 2] = rz;
      rainPositions[idx + 3] = rx;
      rainPositions[idx + 4] = ry + 0.9;
      rainPositions[idx + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    this.rainMesh = new THREE.LineSegments(rainGeo, rainMat);
    this.rainMesh.visible = false;
    this.rainMesh.frustumCulled = false;
    this.scene.add(this.rainMesh);

    // ۲. دانه‌های برف (Points نرم)
    const snowCanvas = document.createElement('canvas');
    snowCanvas.width = 32;
    snowCanvas.height = 32;
    const sCtx = snowCanvas.getContext('2d');
    const sGrad = sCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
    sGrad.addColorStop(0, 'rgba(255,255,255,1)');
    sGrad.addColorStop(0.6, 'rgba(241,245,249,0.75)');
    sGrad.addColorStop(1, 'rgba(255,255,255,0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 32, 32);
    const snowTex = new THREE.CanvasTexture(snowCanvas);

    const snowCount = 340;
    const snowPositions = new Float32Array(snowCount * 3);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 40;
      snowPositions[i * 3 + 1] = Math.random() * 18;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 40;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
    const snowMat = new THREE.PointsMaterial({
      map: snowTex,
      size: 0.36,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    this.snowMesh = new THREE.Points(snowGeo, snowMat);
    this.snowMesh.visible = false;
    this.snowMesh.frustumCulled = false;
    this.scene.add(this.snowMesh);
  }

  _createEndlessTerrain() {
    const groundGeo = new THREE.PlaneGeometry(540, 540);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x3b4938,
      roughness: 0.95,
      metalness: 0.0,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.position.y = -0.18; // ۱۸ سانتی‌متر پایین‌تر از سطح آسفالت برای جلوگیری کامل از تداخل
    this.groundMesh.receiveShadow = !this.isSoftwareGl;
    this.scene.add(this.groundMesh);

    this.mountainsGroup = new THREE.Group();
    const foothillMat = new THREE.MeshStandardMaterial({ color: 0x5c554d, roughness: 0.96, metalness: 0.0 });
    const highPeakMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.94, metalness: 0.0 });
    const snowCapMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78, metalness: 0.02 });
    for (let i = 0; i < 18; i++) {
      const h = 16 + (i % 4) * 6;
      const r = 22 + (i % 3) * 8;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), foothillMat);
      const angle = (i / 18) * Math.PI * 2;
      cone.position.set(Math.cos(angle) * 178, h * 0.4, Math.sin(angle) * 178);
      cone.rotation.y = i * 0.65;
      this.mountainsGroup.add(cone);
    }
    for (let i = 0; i < 14; i++) {
      const h = 34 + (i % 3) * 12;
      const r = 30 + (i % 4) * 9;
      const angle = (i / 14) * Math.PI * 2 + 0.18;
      const mx = Math.cos(angle) * 218;
      const mz = Math.sin(angle) * 218;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), highPeakMat);
      peak.position.set(mx, h * 0.44, mz);
      peak.rotation.y = i * 0.9;
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.34, h * 0.34, 6), snowCapMat);
      snowCap.position.set(mx, h * 0.77, mz);
      snowCap.rotation.y = i * 0.9;
      this.mountainsGroup.add(peak, snowCap);
    }
    this.scene.add(this.mountainsGroup);
  }

  _buildPreviewScenery() {
    this._clearDynamicWorld();
    const previewGroup = new THREE.Group();
    this._addRoadSlice(previewGroup, 0, 120, 'dashed', 2, 'urban');
    const demoSign = createSignPostModel('stop', 'octagon', this.isSoftwareGl);
    demoSign.position.set(ROAD_WIDTH / 2 + 1.25, 0, -18);
    previewGroup.add(demoSign);
    this.static2dRefs.push({ type: 'sign', obj: demoSign, signKey: 'stop', shape: 'octagon' });

    const demoTree1 = createTreeModel(1.15, 0);
    demoTree1.position.set(-ROAD_WIDTH / 2 - 3.6, 0, -12);
    const demoTree2 = createTreeModel(1.05, 1);
    demoTree2.position.set(ROAD_WIDTH / 2 + 3.8, 0, -28);
    const demoLamp = createStreetLampModel(this.isSoftwareGl);
    demoLamp.position.set(-ROAD_WIDTH / 2 - 1.35, 0, -20);
    previewGroup.add(demoTree1, demoTree2, demoLamp);
    this.static2dRefs.push(
      { type: 'tree', obj: demoTree1, radius: 1.4 },
      { type: 'tree', obj: demoTree2, radius: 1.25 },
    );
    this.dynamicGroup.add(previewGroup);
    this.dynamicGroup.updateMatrixWorld(true);
  }

  _disposeObject3D(obj) {
    obj.traverse((child) => {
      if (child.isMesh) {
        if (child.geometry && !child.geometry.userData?.shared) {
          child.geometry.dispose();
        }
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => {
            if (m && !m.userData?.shared && !m.map) m.dispose();
          });
        } else if (child.material && !child.material.userData?.shared && !child.material.map) {
          child.material.dispose();
        }
      }
    });
  }

  _clearDynamicWorld() {
    this._disposeObject3D(this.dynamicGroup);
    this.dynamicGroup.clear();
    this.static2dRefs = [];
    this.animatedProps = [];
    this.trafficLights = [];
    this.railwayCrossings = [];
    this.trafficActors = [];
    this.pedestrianActors = [];
    this.obstacleVehicles = [];
    this.skidMarks2d = [];
    this.slopeSegs = [];
    this.tunnelZones = [];
    this.brakePitch = 0;
    this.playerSteerAngle = 0;
    this.activeEnv = 'day';
    if (this.rainMesh) this.rainMesh.visible = false;
    if (this.snowMesh) this.snowMesh.visible = false;
    if (this.groundMesh?.material) this.groundMesh.material.color.setHex(0x3b4938);
    this.playerCar?.userData?.setHeadlights?.('off');
    this.playerCar?.userData?.setPitch?.(0);
    this.playerCar?.userData?.setSteerAngle?.(0);
  }

  _removeTrafficActor(actor) {
    if (!actor || actor.removed) return;
    actor.removed = true;
    actor.active = false;
    actor.mesh.parent?.remove(actor.mesh);
    this._disposeObject3D(actor.mesh);
    this.obstacleVehicles = this.obstacleVehicles.filter((o) => o.mesh !== actor.mesh);
  }

  _chooseTurn(curHeading, requestedTurn) {
    const eps = 0.1;
    if (Math.abs(curHeading) < eps) {
      if (requestedTurn === 'left' || requestedTurn === 'right' || requestedTurn === 'straight') {
        return requestedTurn;
      }
      const choices = ['straight', 'left', 'right'];
      return choices[Math.floor(Math.random() * choices.length)];
    }
    if (curHeading > eps) {
      return requestedTurn === 'straight' ? 'straight' : 'right';
    }
    return requestedTurn === 'straight' ? 'straight' : 'left';
  }

  loadExamRoute(questionsDeck) {
    this.deck = questionsDeck;
    this.currentIdx = 0;
    this.carPos.set(LANE_RIGHT_X, 0, 0);
    this.carYaw = 0;
    this.speed = 0;
    this.manualLateral = 0;
    this.playerSteerAngle = 0;
    this.yieldWaitTimer = 0;
    this.playerCar.position.copy(this.carPos);
    this.playerCar.rotation.y = 0;
    this.playerCar.userData.setTurnSignal(null);
    this.playerCar.userData.setBraking(false);
    this.playerCar.userData.setSteerAngle?.(0);

    const atmo = ATMOSPHERES[Math.floor(Math.random() * ATMOSPHERES.length)];
    this.skyPalette = atmo;
    this.scene.background.setHex(atmo.sky);
    this.scene.fog.color.setHex(atmo.fog);
    this.sunLight.color.setHex(atmo.sunColor);
    this.sunLight.intensity = atmo.sunIntensity;
    this.hemiLight.color.setHex(atmo.hemiSky);
    this.hemiLight.groundColor.setHex(atmo.hemiGround);

    this._clearDynamicWorld();
    this.waypoints = [];
    this.wpIndex = 0;
    this.questionMeta = [];

    let curX = 0;
    let curZ = 0;
    let curHeading = 0;

    const introGroup = new THREE.Group();
    this._addRoadSlice(introGroup, 14, 14, 'dashed', 2, 'urban');
    this.dynamicGroup.add(introGroup);

    this.waypoints.push({ x: LANE_RIGHT_X, z: 0, turnSignal: null, speedScale: 1 });

    for (let i = 0; i < questionsDeck.length; i++) {
      const q = questionsDeck[i];
      const nextCursor = this._buildQuestionSegment(q, i, curX, curZ, curHeading);
      curX = nextCursor.x;
      curZ = nextCursor.z;
      curHeading = nextCursor.heading;
    }

    const outroGroup = new THREE.Group();
    outroGroup.position.set(curX, 0, curZ);
    outroGroup.rotation.y = curHeading;
    this._addRoadSlice(outroGroup, 0, 75, 'dashed', 2, 'urban');
    this.dynamicGroup.add(outroGroup);

    const endPt = localToWorld(curX, curZ, curHeading, LANE_RIGHT_X, -45);
    this.waypoints.push({ x: endPt.x, z: endPt.z, turnSignal: null, speedScale: 1 });

    this.dynamicGroup.updateMatrixWorld(true);
    this.mode = 'driving';
  }

  _createSlopeProfile(slopeType, segLen) {
    if (!slopeType) return null;
    const smooth = (t) => {
      const c = Math.max(0, Math.min(1, t));
      return c * c * (3 - 2 * c);
    };
    const height = 4.6;
    if (slopeType === 'up') {
      const zStart = -4;
      const zPeak = -Math.min(segLen * 0.62, segLen - 22);
      const zEnd = -segLen + 3;
      const evalY = (lz) => {
        if (lz >= zStart || lz <= zEnd) return 0;
        if (lz >= zPeak) return height * smooth((zStart - lz) / (zStart - zPeak));
        return height * (1 - smooth((zPeak - lz) / (zPeak - zEnd)));
      };
      const evalPitch = (lz) => {
        const eps = 0.4;
        const dy = evalY(lz - eps) - evalY(lz + eps);
        return Math.atan2(dy, eps * 2);
      };
      return { type: 'up', segLen, evalY, evalPitch };
    }
    // 'down': صعود ملایم در ابتدای قطعه تا قله -22 و سپس سرپایینی محسوس در محدوده سوال (-22 تا -70)
    const zStart = -2;
    const zCrest = -22;
    const zBottom = -Math.min(segLen - 6, 72);
    const evalY = (lz) => {
      if (lz >= zStart || lz <= zBottom) return 0;
      if (lz >= zCrest) return height * smooth((zStart - lz) / (zStart - zCrest));
      return height * (1 - smooth((zCrest - lz) / (zCrest - zBottom)));
    };
    const evalPitch = (lz) => {
      const eps = 0.4;
      const dy = evalY(lz - eps) - evalY(lz + eps);
      return Math.atan2(dy, eps * 2);
    };
    return { type: 'down', segLen, evalY, evalPitch };
  }

  _sampleSlopeAt(wx, wz) {
    for (const seg of this.slopeSegs) {
      const pl = worldToLocal(seg.sx, seg.sz, seg.h, wx, wz);
      if (pl.lz <= 1.0 && pl.lz >= -seg.segLen - 1.0 && Math.abs(pl.lx) <= 13.0) {
        return {
          y: seg.evalY(pl.lz),
          pitch: seg.evalPitch(pl.lz),
          type: seg.type,
        };
      }
    }
    return { y: 0, pitch: 0, type: null };
  }

  _addRoadSlice(
    parent,
    startZ,
    length,
    lineType = 'dashed',
    lanes = 2,
    roadStyle = 'urban',
    opts = {},
  ) {
    const width = opts.customWidth || (lanes >= 4 ? 16.5 : ROAD_WIDTH);
    const slopeProfile = opts.slopeProfile || null;

    this.static2dRefs.push({
      type: 'road',
      obj: parent,
      lx: 0,
      lz: startZ - length / 2,
      width,
      length,
      rotY: 0,
      lineType,
      lanes,
      roadStyle,
      slopeDir: slopeProfile?.type || null,
    });

    const segsZ = slopeProfile ? Math.max(24, Math.round(length / 2.2)) : 1;
    const roadGeo = new THREE.PlaneGeometry(width, length, 1, segsZ);
    roadGeo.rotateX(-Math.PI / 2);
    const centerZ = startZ - length / 2;

    if (slopeProfile) {
      const pos = roadGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vz = centerZ + pos.getZ(i);
        pos.setY(i, slopeProfile.evalY(vz));
      }
      pos.needsUpdate = true;
      roadGeo.computeVertexNormals();
    }

    const repeatY = Math.max(1, Math.round(length / 36));
    const roadMat = new THREE.MeshStandardMaterial({
      map: getRoadTexture(lineType, lanes, repeatY),
      roughness: 0.88,
      metalness: 0.02,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.set(0, 0.0, centerZ);
    road.receiveShadow = !this.isSoftwareGl;
    parent.add(road);

    if (slopeProfile) {
      // خاکریز جانبی برای پوشاندن کامل فاصله زیر جاده شیب‌دار
      const skirtMat = new THREE.MeshStandardMaterial({ color: 0x3b4938, roughness: 0.95 });
      const curMat = new THREE.MeshStandardMaterial({
        color: roadStyle === 'highway' ? 0xcbd5e1 : 0x94a3b8,
        roughness: 0.82,
      });
      [-width / 2 - 0.8, width / 2 + 0.8].forEach((cx) => {
        const curbGeo = new THREE.BoxGeometry(1.6, 0.24, length, 1, 1, segsZ);
        const cPos = curbGeo.attributes.position;
        for (let i = 0; i < cPos.count; i++) {
          const vz = centerZ + cPos.getZ(i);
          cPos.setY(i, cPos.getY(i) + slopeProfile.evalY(vz));
        }
        cPos.needsUpdate = true;
        curbGeo.computeVertexNormals();
        const curbMesh = new THREE.Mesh(curbGeo, curMat);
        curbMesh.position.set(cx, 0.04, centerZ);
        parent.add(curbMesh);
      });

      const skirtGeo = new THREE.PlaneGeometry(length, 5.2, segsZ, 1);
      skirtGeo.rotateY(Math.PI / 2);
      const sPos = skirtGeo.attributes.position;
      for (let i = 0; i < sPos.count; i++) {
        const vz = centerZ + sPos.getZ(i);
        const topY = slopeProfile.evalY(vz);
        const isTop = sPos.getY(i) > 0;
        sPos.setY(i, isTop ? topY + 0.02 : -0.25);
      }
      sPos.needsUpdate = true;
      skirtGeo.computeVertexNormals();
      [-width / 2 - 1.6, width / 2 + 1.6].forEach((sx, idxSide) => {
        const sk = new THREE.Mesh(skirtGeo, skirtMat);
        sk.position.set(sx, 0, centerZ);
        if (idxSide === 0) sk.rotation.y = Math.PI;
        parent.add(sk);
      });
    } else if (roadStyle === 'highway') {
      const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.75, roughness: 0.35 });
      const railGeo = new THREE.BoxGeometry(0.14, 0.45, length);
      [-width / 2 - 0.5, width / 2 + 0.5].forEach((rx) => {
        const rail = new THREE.Mesh(railGeo, railMat);
        rail.position.set(rx, 0.45, centerZ);
        parent.add(rail);
      });
    } else {
      const curbMat = new THREE.MeshStandardMaterial({
        map: getCurbSidewalkTexture(Math.max(2, Math.round(length / 12))),
        roughness: 0.9,
      });
      const curbGeo = new THREE.BoxGeometry(1.8, 0.15, length);
      [-width / 2 - 0.9, width / 2 + 0.9].forEach((cx) => {
        const curb = new THREE.Mesh(curbGeo, curbMat);
        curb.position.set(cx, 0.055, centerZ);
        curb.receiveShadow = !this.isSoftwareGl;
        parent.add(curb);
      });
    }
  }

  _decorateRoadside(parent, segStartZ, length, isHighway = false, idx = 0, slopeProfile = null) {
    const palette = [0xd6c7b2, 0xc97a53, 0x64748b, 0xcbd5e1];
    for (let zOff = 8; zOff < length - 14; zOff += 18) {
      const z = segStartZ - zOff;
      const yL = slopeProfile ? slopeProfile.evalY(z) : 0;
      const yR = slopeProfile ? slopeProfile.evalY(z - 6) : 0;
      const sL = 0.92 + ((idx + zOff) % 3) * 0.14;
      const treeL = createTreeModel(sL, (idx + zOff) % 3);
      treeL.position.set(-ROAD_WIDTH / 2 - 3.3, yL, z);
      parent.add(treeL);

      const sR = 0.96 + ((idx + zOff + 1) % 3) * 0.12;
      const treeR = createTreeModel(sR, (idx + zOff + 1) % 3);
      treeR.position.set(ROAD_WIDTH / 2 + 3.3, yR, z - 6);
      parent.add(treeR);

      this.static2dRefs.push(
        { type: 'tree', obj: treeL, radius: 1.25 * sL },
        { type: 'tree', obj: treeR, radius: 1.25 * sR },
      );

      if (!isHighway && !slopeProfile) {
        if (zOff % 36 === 8) {
          const lamp = createStreetLampModel(this.isSoftwareGl);
          lamp.position.set(-ROAD_WIDTH / 2 - 1.35, 0, z - 9);
          parent.add(lamp);

          const bH = 8.5 + ((idx + zOff) % 4) * 3.1;
          const styleL = (idx + zOff) % palette.length;
          const cL = palette[styleL];
          const bldgL = createBuildingModel(7, bH, 9, cL, styleL);
          bldgL.position.set(-ROAD_WIDTH / 2 - 9.8, 0, z - 4);
          parent.add(bldgL);

          const styleR = (idx + zOff + 1) % palette.length;
          const cR = palette[styleR];
          const bldgR = createBuildingModel(7, bH * 0.88, 9, cR, styleR);
          bldgR.position.set(ROAD_WIDTH / 2 + 9.8, 0, z - 8);
          parent.add(bldgR);

          this.static2dRefs.push(
            { type: 'building', obj: bldgL, w: 7, d: 9, color: cL },
            { type: 'building', obj: bldgR, w: 7, d: 9, color: cR },
          );
        }
      }
    }
  }

  _pushLocalWp(sx, sz, h, lx, lz, opts = {}) {
    const w = localToWorld(sx, sz, h, lx, lz);
    this.waypoints.push({
      x: w.x,
      z: w.z,
      turnSignal: opts.turnSignal || null,
      speedScale: opts.speedScale ?? 1,
      questionTriggerIdx: opts.questionTriggerIdx ?? null,
      isOvertake: !!opts.isOvertake,
      isOvertakeStart: !!opts.isOvertakeStart,
      noCrossCenter: !!opts.noCrossCenter,
    });
    return this.waypoints.length - 1;
  }

  _buildQuestionSegment(q, idx, sx, sz, h) {
    const segGroup = new THREE.Group();
    segGroup.position.set(sx, 0, sz);
    segGroup.rotation.y = h;
    this.dynamicGroup.add(segGroup);

    const cfg = q.sceneConfig || {};
    const scenarioLocalZ = -50;
    const stopLocalZ = scenarioLocalZ + 12.5;

    let exitTurn = 'straight';
    let nextHeading = h;
    let nextCursorLocal = { lx: 0, lz: -SEGMENT_LEN };

    const pushWp = (lx, lz, opts) => this._pushLocalWp(sx, sz, h, lx, lz, opts);

    if (q.scenarioType === 'sign') {
      const isHwy = cfg.roadType === 'highway';
      const segLen = cfg.tunnel ? 98 : SEGMENT_LEN;
      const slopeProfile = cfg.slope ? this._createSlopeProfile(cfg.slope, segLen) : null;
      if (slopeProfile) {
        this.slopeSegs.push({ sx, sz, h, ...slopeProfile });
      }
      const signLineType = cfg.oneWay
        ? 'one_way'
        : cfg.signKey === 'no_overtaking'
          ? 'double_solid'
          : 'dashed';
      this._addRoadSlice(segGroup, 0, segLen, signLineType, 2, isHwy ? 'highway' : 'urban', {
        slopeProfile,
      });
      this._decorateRoadside(segGroup, 0, segLen, isHwy, idx, slopeProfile);

      const signY = slopeProfile ? slopeProfile.evalY(scenarioLocalZ + 2) : 0;
      const sign = createSignPostModel(cfg.signKey, cfg.shape || 'circle', this.isSoftwareGl);
      sign.position.set(ROAD_WIDTH / 2 + 1.15, signY, scenarioLocalZ + 2);
      sign.rotation.y = -0.18;
      segGroup.add(sign);
      this.static2dRefs.push({
        type: 'sign',
        obj: sign,
        signKey: cfg.signKey,
        shape: cfg.shape || 'circle',
      });

      if (cfg.railway || cfg.signKey === 'warn_railway') {
        const crossing = createRailwayCrossingModel(ROAD_WIDTH, this.isSoftwareGl);
        crossing.position.set(0, 0, scenarioLocalZ - 11);
        segGroup.add(crossing);
        this.railwayCrossings.push(crossing);
        this.static2dRefs.push({
          type: 'railway',
          obj: crossing,
          lx: 0,
          lz: 0,
          width: ROAD_WIDTH + 26,
        });
      }

      if (cfg.tunnel) {
        const tunnelLen = 40;
        const tunnelZ = -74;
        const tunnel = createTunnelModel(tunnelLen, ROAD_WIDTH, this.isSoftwareGl);
        tunnel.position.set(0, 0, tunnelZ);
        segGroup.add(tunnel);
        this.static2dRefs.push({
          type: 'tunnel',
          obj: tunnel,
          lx: 0,
          lz: 0,
          width: ROAD_WIDTH + 1.4,
          length: tunnelLen,
        });
        this.tunnelZones.push({
          sx,
          sz,
          h,
          minZ: tunnelZ - tunnelLen / 2 - 6,
          maxZ: tunnelZ + tunnelLen / 2 + 16,
        });
      }

      if (cfg.motorcycle) {
        const moto = createMotorcycleModel({
          color: 0xdc2626,
          isSoftwareGl: this.isSoftwareGl,
        });
        moto.position.set(ROAD_WIDTH / 2 - 1.5, signY, scenarioLocalZ - 3);
        segGroup.add(moto);
        this.obstacleVehicles.push({ mesh: moto, radius: 1.0 });
      }

      if (cfg.hospital) {
        this._placeHospitalRoadside(segGroup, scenarioLocalZ - 6);
      }

      pushWp(LANE_RIGHT_X, -20);
      const triggerWpIdx = pushWp(LANE_RIGHT_X, stopLocalZ + 2, { questionTriggerIdx: idx });
      pushWp(LANE_RIGHT_X, -segLen);
      nextCursorLocal = { lx: 0, lz: -segLen };

      this.questionMeta[idx] = {
        triggerWpIdx,
        sx,
        sz,
        h,
        scenarioLocalZ,
        stopLocalZ: stopLocalZ + 2,
        scenarioType: 'sign',
        signKey: cfg.signKey,
        hardBrake: !!cfg.hardBrake,
        timeOfDay: cfg.timeOfDay || 'day',
        weather: cfg.weather || 'clear',
      };
    } else if (q.scenarioType === 'intersection') {
      const isTJunction = cfg.kind === 't_junction';
      const isMainVsSide = cfg.kind === 'main_vs_side';
      const playerIsMain = isMainVsSide && !cfg.yieldForPlayer;
      const crossIsMain = isMainVsSide && !!cfg.yieldForPlayer;

      if (isTJunction) {
        const tReq =
          cfg.playerTurn === 'left' || cfg.playerTurn === 'right'
            ? cfg.playerTurn
            : Math.random() < 0.5
              ? 'left'
              : 'right';
        exitTurn = this._chooseTurn(h, tReq);
      } else {
        exitTurn = cfg.tram ? 'straight' : this._chooseTurn(h, cfg.playerTurn);
      }

      const turnSignalBefore = exitTurn === 'left' ? 'left' : exitTurn === 'right' ? 'right' : null;
      const halfBox = 10.0;

      const playerRoadW = playerIsMain ? 16.5 : crossIsMain ? 11.2 : ROAD_WIDTH;
      const playerLanes = playerIsMain ? 4 : 2;
      const playerLine = playerIsMain ? 'double_solid' : 'dashed';

      const wingRoadW = crossIsMain ? 16.5 : playerIsMain ? 11.2 : ROAD_WIDTH;
      const wingLanes = crossIsMain ? 4 : 2;
      const wingLine = crossIsMain ? 'double_solid' : 'dashed';

      // جاده ورودی تا لبه تقاطع (0 تا scenarioLocalZ + halfBox = -40)
      this._addRoadSlice(segGroup, 0, Math.abs(scenarioLocalZ + halfBox), playerLine, playerLanes, 'urban', {
        customWidth: playerRoadW,
      });
      this._decorateRoadside(segGroup, 0, 36, false, idx);

      // صفحه تقاطع با رنگ یکدست هم‌تراز آسفالت
      const interMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(halfBox * 2, halfBox * 2),
        new THREE.MeshStandardMaterial({ color: 0x2b313c, roughness: 0.88, metalness: 0.02 }),
      );
      interMesh.rotation.x = -Math.PI / 2;
      interMesh.position.set(0, 0.0, scenarioLocalZ);
      interMesh.receiveShadow = !this.isSoftwareGl;
      segGroup.add(interMesh);

      if (cfg.tram || cfg.railway) {
        const railCrossing = createRailwayCrossingModel(halfBox * 2, this.isSoftwareGl);
        railCrossing.position.set(0, 0, scenarioLocalZ);
        segGroup.add(railCrossing);
        this.railwayCrossings.push(railCrossing);
        this.static2dRefs.push({
          type: 'railway',
          obj: railCrossing,
          lx: 0,
          lz: 0,
          width: halfBox * 2 + 28,
        });
      } else {
        const wingMat = new THREE.MeshStandardMaterial({
          map: getRoadTexture(wingLine, wingLanes, 1),
          roughness: 0.88,
          metalness: 0.02,
        });
        const wingGeo = new THREE.PlaneGeometry(wingRoadW, 28);
        const leftWing = new THREE.Mesh(wingGeo, wingMat);
        leftWing.rotation.x = -Math.PI / 2;
        leftWing.rotation.z = Math.PI / 2;
        leftWing.position.set(-halfBox - 14, 0.0, scenarioLocalZ);
        leftWing.receiveShadow = !this.isSoftwareGl;

        const rightWing = new THREE.Mesh(wingGeo, wingMat);
        rightWing.rotation.x = -Math.PI / 2;
        rightWing.rotation.z = -Math.PI / 2;
        rightWing.position.set(halfBox + 14, 0.0, scenarioLocalZ);
        rightWing.receiveShadow = !this.isSoftwareGl;
        segGroup.add(leftWing, rightWing);

        // جدول کنار بال‌های عرضی
        const wCurbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
        const wCurbGeo = new THREE.BoxGeometry(28, 0.16, 1.5);
        [-halfBox - 14, halfBox + 14].forEach((wx) => {
          [-wingRoadW / 2 - 0.75, wingRoadW / 2 + 0.75].forEach((wzOff) => {
            const wc = new THREE.Mesh(wCurbGeo, wCurbMat);
            wc.position.set(wx, 0.06, scenarioLocalZ + wzOff);
            segGroup.add(wc);
          });
        });
      }

      if (isTJunction) {
        // سه‌راهی واقعی: حذف جاده خروجی روبرو و بستن لبه بالایی تقاطع با جدول، خط سفید و درختان
        const topCurb = new THREE.Mesh(
          new THREE.BoxGeometry(halfBox * 2 + 3.2, 0.18, 1.6),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 }),
        );
        topCurb.position.set(0, 0.07, scenarioLocalZ - halfBox - 0.8);
        const topEdgeLine = new THREE.Mesh(
          new THREE.PlaneGeometry(halfBox * 2, 0.28),
          new THREE.MeshBasicMaterial({
            color: 0xe2e8f0,
            polygonOffset: true,
            polygonOffsetFactor: -1,
            polygonOffsetUnits: -1,
          }),
        );
        topEdgeLine.rotation.x = -Math.PI / 2;
        topEdgeLine.position.set(0, 0.025, scenarioLocalZ - halfBox + 0.5);
        segGroup.add(topCurb, topEdgeLine);

        for (let tx = -8; tx <= 8; tx += 8) {
          const tTree = createTreeModel(1.0);
          tTree.position.set(tx, 0, scenarioLocalZ - halfBox - 4.4);
          segGroup.add(tTree);
          this.static2dRefs.push({ type: 'tree', obj: tTree, radius: 1.25 });
        }
        this.static2dRefs.push({
          type: 'tTopCurb',
          obj: segGroup,
          lx: 0,
          lz: scenarioLocalZ - halfBox - 0.8,
          width: halfBox * 2 + 3.2,
        });
      } else {
        // بال خروجی مستقیم (فقط در چهارراه و تقاطع غیر سه‌راهی)
        this._addRoadSlice(segGroup, scenarioLocalZ - halfBox, 28, playerLine, playerLanes, 'urban', {
          customWidth: playerRoadW,
        });
      }

      if (exitTurn === 'right') {
        const rightExitGroup = new THREE.Group();
        rightExitGroup.position.set(halfBox, 0, scenarioLocalZ);
        rightExitGroup.rotation.y = -Math.PI / 2;
        segGroup.add(rightExitGroup);
        this._decorateRoadside(rightExitGroup, 0, 24, false, idx + 3);
        nextHeading = h - Math.PI / 2;
        nextCursorLocal = { lx: halfBox + 28, lz: scenarioLocalZ };
      } else if (exitTurn === 'left') {
        const leftExitGroup = new THREE.Group();
        leftExitGroup.position.set(-halfBox, 0, scenarioLocalZ);
        leftExitGroup.rotation.y = Math.PI / 2;
        segGroup.add(leftExitGroup);
        this._decorateRoadside(leftExitGroup, 0, 24, false, idx + 5);
        nextHeading = h + Math.PI / 2;
        nextCursorLocal = { lx: -halfBox - 28, lz: scenarioLocalZ };
      } else {
        nextCursorLocal = { lx: 0, lz: scenarioLocalZ - halfBox - 28 };
      }

      // خط ایست
      const stopLine = new THREE.Mesh(
        new THREE.PlaneGeometry(playerRoadW * 0.42, 0.45),
        new THREE.MeshBasicMaterial({
          color: 0xf8fafc,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      stopLine.rotation.x = -Math.PI / 2;
      stopLine.position.set(LANE_RIGHT_X, 0.03, scenarioLocalZ + halfBox + 0.5);
      segGroup.add(stopLine);

      this.static2dRefs.push({ type: 'square', obj: segGroup, lx: 0, lz: scenarioLocalZ, size: halfBox * 2 });
      if (!cfg.tram && !cfg.railway) {
        this.static2dRefs.push(
          {
            type: 'road',
            obj: segGroup,
            lx: -halfBox - 14,
            lz: scenarioLocalZ,
            width: wingRoadW,
            length: 28,
            rotY: Math.PI / 2,
            lineType: wingLine,
            lanes: wingLanes,
            roadStyle: 'urban',
          },
          {
            type: 'road',
            obj: segGroup,
            lx: halfBox + 14,
            lz: scenarioLocalZ,
            width: wingRoadW,
            length: 28,
            rotY: -Math.PI / 2,
            lineType: wingLine,
            lanes: wingLanes,
            roadStyle: 'urban',
          },
        );
      }
      this.static2dRefs.push({
        type: 'stopLine',
        obj: segGroup,
        lx: LANE_RIGHT_X,
        lz: scenarioLocalZ + halfBox + 0.5,
        width: playerRoadW * 0.42,
      });

      if (crossIsMain) {
        const signKey = cfg.stopSign ? 'stop' : 'yield';
        const signShape = cfg.stopSign ? 'octagon' : 'inverted_triangle';
        const ySign = createSignPostModel(signKey, signShape, this.isSoftwareGl);
        ySign.position.set(playerRoadW / 2 + 1.1, 0, scenarioLocalZ + halfBox + 0.8);
        segGroup.add(ySign);
        this.static2dRefs.push({
          type: 'sign',
          obj: ySign,
          signKey,
          shape: signShape,
        });
      } else if (playerIsMain) {
        const pSign = createSignPostModel('priority_road', 'diamond', this.isSoftwareGl);
        pSign.position.set(playerRoadW / 2 + 1.1, 0, scenarioLocalZ + halfBox + 0.8);
        segGroup.add(pSign);
        this.static2dRefs.push({
          type: 'sign',
          obj: pSign,
          signKey: 'priority_road',
          shape: 'diamond',
        });
      }

      if (cfg.trafficLightState) {
        const jLight = createTrafficLightModel(cfg.trafficLightState, this.isSoftwareGl);
        jLight.position.set(playerRoadW / 2 + 1.15, 0, scenarioLocalZ + halfBox + 0.9);
        segGroup.add(jLight);
        this.trafficLights.push(jLight);
        this.static2dRefs.push({ type: 'trafficLight', obj: jLight });
      }

      if (cfg.policeOfficer) {
        const officer = createPoliceOfficerModel();
        officer.position.set(playerRoadW / 2 + 0.65, 0, scenarioLocalZ + halfBox - 1.2);
        officer.rotation.y = -0.35;
        segGroup.add(officer);
        this.static2dRefs.push({ type: 'officer', obj: officer });
      }

      if (cfg.pedestrian) {
        const jPed = createPedestrianModel(0x38bdf8);
        jPed.position.set(halfBox + 3.2, 0, scenarioLocalZ + 5.2);
        jPed.rotation.y = Math.PI;
        segGroup.add(jPed);
        this.pedestrianActors.push({
          mesh: jPed,
          questionIdx: idx,
          dirX: 0,
          dirZ: -1,
          targetZ: scenarioLocalZ - 5.4,
          active: false,
          cleared: false,
        });
      }

      const mentionsRedRight = /قرمز/.test(q.question || '');
      const mentionsBlueLeft = /آبی/.test(q.question || '');
      const reservedColors = [];
      if (cfg.rightColor) reservedColors.push(resolveNamedColor(cfg.rightColor, 0xdc2626));
      else if (mentionsRedRight) reservedColors.push(0xdc2626);
      if (cfg.leftColor) reservedColors.push(resolveNamedColor(cfg.leftColor, 0x2563eb));
      else if (mentionsBlueLeft) reservedColors.push(0x2563eb);
      if (cfg.frontColor) reservedColors.push(resolveNamedColor(cfg.frontColor, 0x16a34a));

      const randColors = pickDistinctColors(4, reservedColors);
      let randColorIdx = 0;
      const nextColor = () => randColors[randColorIdx++ % randColors.length];

      const hasRight = !cfg.tram && !!(cfg.rightCar || cfg.crossCar);
      const hasLeft = !cfg.tram && !!cfg.leftCar;
      const hasFront = !cfg.tram && !isTJunction && !!cfg.frontCar;

      const rightTurn = cfg.rightCarTurn || 'straight';
      const leftTurn = cfg.leftCarTurn || 'straight';
      const frontTurn = cfg.frontCarTurn || 'straight';

      const hasExplicitEmergency =
        cfg.rightType === 'police' ||
        cfg.rightType === 'ambulance' ||
        cfg.leftType === 'police' ||
        cfg.leftType === 'ambulance' ||
        cfg.frontType === 'police' ||
        cfg.frontType === 'ambulance';

      const rightType =
        cfg.rightType ||
        (cfg.kind === 'emergency' && !hasExplicitEmergency && hasRight
          ? cfg.emergencyType || 'police'
          : cfg.motorcycle && hasRight && !hasFront && !hasLeft
            ? 'motorcycle'
            : 'car');
      const leftType =
        cfg.leftType ||
        (cfg.kind === 'emergency' && !hasExplicitEmergency && hasLeft
          ? cfg.emergencyType || 'ambulance'
          : cfg.motorcycle && hasLeft && !hasRight && !hasFront
            ? 'motorcycle'
            : 'car');
      const frontType =
        cfg.frontType ||
        (cfg.motorcycle && hasFront ? 'motorcycle' : 'car');

      const participants = [
        {
          id: 'player',
          isMain: isTJunction ? false : isMainVsSide ? !cfg.yieldForPlayer : true,
          isEmergency: false,
          turn: exitTurn,
        },
      ];
      if (hasRight) {
        participants.push({
          id: 'right',
          isMain: isTJunction ? true : isMainVsSide ? !!cfg.yieldForPlayer : true,
          isEmergency: rightType === 'police' || rightType === 'ambulance',
          turn: rightTurn,
        });
      }
      if (hasLeft) {
        participants.push({
          id: 'left',
          isMain: isTJunction ? true : isMainVsSide ? !!cfg.yieldForPlayer : true,
          isEmergency: leftType === 'police' || leftType === 'ambulance',
          turn: leftTurn,
        });
      }
      if (hasFront) {
        participants.push({
          id: 'front',
          isMain: isMainVsSide ? !cfg.yieldForPlayer : true,
          isEmergency: frontType === 'police' || frontType === 'ambulance',
          turn: frontTurn,
        });
      }

      const waves = computeIntersectionWaves(participants);
      const playerWave = cfg.tram ? 1 : (waves.get('player') ?? 0);
      let hasPriorityTraffic = false;

      const createSpecVehicle = (type, namedColor, turnSig, fallbackColor) => {
        const isEmerg = type === 'police' || type === 'ambulance';
        const isTaxi = type === 'taxi';
        const col = isEmerg
          ? 0xf8fafc
          : isTaxi
            ? 0xf59e0b
            : resolveNamedColor(namedColor, fallbackColor);
        if (type === 'motorcycle') {
          return createMotorcycleModel({
            color: col,
            isSoftwareGl: this.isSoftwareGl,
            turnSignal: turnSig,
          });
        }
        return createCarModel({
          color: col,
          isTaxi,
          isEmergency: isEmerg,
          emergencyType: isEmerg ? type : null,
          isSoftwareGl: this.isSoftwareGl,
          turnSignal: turnSig,
        });
      };

      if (cfg.tram) {
        const train = createTrainModel(this.isSoftwareGl);
        train.rotation.y = Math.PI / 2;
        train.position.set(halfBox + 9.5, 0, scenarioLocalZ);
        segGroup.add(train);
        this.trafficActors.push({
          mesh: train,
          questionIdx: idx,
          dir: new THREE.Vector3(-1, 0, 0),
          speed: 14.5,
          active: false,
          hasPriority: true,
          actorWave: 0,
          isTrain: true,
          junctionType: 'rightCar',
          scenarioLocalZ,
          halfBox,
        });
        hasPriorityTraffic = true;
      }

      if (hasRight) {
        const w = waves.get('right') ?? 0;
        const rCar = createSpecVehicle(
          rightType,
          cfg.rightColor || (mentionsRedRight ? 'red' : null),
          rightTurn === 'straight' ? null : rightTurn,
          nextColor(),
        );
        rCar.rotation.y = Math.PI / 2;
        rCar.position.set(halfBox + 2.5, 0, scenarioLocalZ - LANE_RIGHT_X);
        segGroup.add(rCar);
        const beforePlayer = w < playerWave;
        const localPath = buildIntersectionActorPath(
          'right',
          rightTurn,
          scenarioLocalZ,
          halfBox,
          exitTurn,
          beforePlayer,
        );
        this.trafficActors.push({
          mesh: rCar,
          questionIdx: idx,
          dir: new THREE.Vector3(-1, 0, 0),
          speed: rightType === 'police' || rightType === 'ambulance' ? 15.5 : beforePlayer ? 14.8 : 12.5,
          active: false,
          hasPriority: beforePlayer,
          actorWave: w,
          waitForPlayerToClear: w > playerWave,
          localPath,
          pathIdx: 0,
          clearedJunction: false,
          junctionType: 'rightCar',
          scenarioLocalZ,
          halfBox,
        });
        if (beforePlayer) hasPriorityTraffic = true;
      }

      if (hasLeft) {
        const w = waves.get('left') ?? 0;
        const lCar = createSpecVehicle(
          leftType,
          cfg.leftColor || (mentionsBlueLeft ? 'blue' : null),
          leftTurn === 'straight' ? null : leftTurn,
          nextColor(),
        );
        lCar.rotation.y = -Math.PI / 2;
        lCar.position.set(-halfBox - 2.5, 0, scenarioLocalZ + LANE_RIGHT_X);
        segGroup.add(lCar);
        const beforePlayer = w < playerWave;
        const localPath = buildIntersectionActorPath(
          'left',
          leftTurn,
          scenarioLocalZ,
          halfBox,
          exitTurn,
          beforePlayer,
        );
        this.trafficActors.push({
          mesh: lCar,
          questionIdx: idx,
          dir: new THREE.Vector3(1, 0, 0),
          speed: leftType === 'police' || leftType === 'ambulance' ? 15.5 : beforePlayer ? 14.8 : 12.5,
          active: false,
          hasPriority: beforePlayer,
          actorWave: w,
          waitForPlayerToClear: w > playerWave,
          localPath,
          pathIdx: 0,
          clearedJunction: false,
          junctionType: 'leftCar',
          scenarioLocalZ,
          halfBox,
        });
        if (beforePlayer) hasPriorityTraffic = true;
      }

      if (hasFront) {
        const w = waves.get('front') ?? 0;
        const fCar = createSpecVehicle(
          frontType,
          cfg.frontColor,
          frontTurn === 'straight' ? null : frontTurn,
          nextColor(),
        );
        fCar.rotation.y = Math.PI;
        fCar.position.set(-LANE_RIGHT_X, 0, scenarioLocalZ - halfBox - 2.5);
        segGroup.add(fCar);
        const beforePlayer = w < playerWave;
        const localPath = buildIntersectionActorPath(
          'front',
          frontTurn,
          scenarioLocalZ,
          halfBox,
          exitTurn,
          beforePlayer,
        );
        this.trafficActors.push({
          mesh: fCar,
          questionIdx: idx,
          dir: new THREE.Vector3(0, 0, 1),
          speed: frontType === 'police' || frontType === 'ambulance' ? 15.5 : beforePlayer ? 14.8 : 12.5,
          active: false,
          hasPriority: beforePlayer,
          actorWave: w,
          waitForPlayerToClear: w > playerWave,
          localPath,
          pathIdx: 0,
          clearedJunction: false,
          junctionType: 'frontCar',
          scenarioLocalZ,
          halfBox,
        });
        if (beforePlayer) hasPriorityTraffic = true;
      }

      pushWp(LANE_RIGHT_X, -20, { turnSignal: turnSignalBefore });
      const triggerWpIdx = pushWp(LANE_RIGHT_X, scenarioLocalZ + halfBox + 2.2, {
        turnSignal: turnSignalBefore,
        questionTriggerIdx: idx,
      });

      if (exitTurn === 'right') {
        const r = halfBox - LANE_RIGHT_X;
        const cx = halfBox;
        const cz = scenarioLocalZ + halfBox;
        for (let s = 1; s <= 14; s++) {
          const a = (s / 14) * (Math.PI / 2);
          pushWp(cx - r * Math.cos(a), cz - r * Math.sin(a), {
            turnSignal: 'right',
            speedScale: 0.65,
          });
        }
        pushWp(halfBox + 28, scenarioLocalZ + LANE_RIGHT_X, { turnSignal: null });
      } else if (exitTurn === 'left') {
        const r = halfBox + LANE_RIGHT_X;
        const cx = -halfBox;
        const cz = scenarioLocalZ + halfBox;
        for (let s = 1; s <= 16; s++) {
          const a = (s / 16) * (Math.PI / 2);
          pushWp(cx + r * Math.cos(a), cz - r * Math.sin(a), {
            turnSignal: 'left',
            speedScale: 0.68,
          });
        }
        pushWp(-halfBox - 28, scenarioLocalZ - LANE_RIGHT_X, { turnSignal: null });
      } else {
        pushWp(LANE_RIGHT_X, scenarioLocalZ - halfBox - 28, { turnSignal: null });
      }

      this.questionMeta[idx] = {
        triggerWpIdx,
        sx,
        sz,
        h,
        scenarioLocalZ,
        stopLocalZ: scenarioLocalZ + halfBox + 2.2,
        scenarioType: 'intersection',
        isTJunction,
        exitTurn,
        halfBox,
        playerWave,
        hasRailway: !!(cfg.tram || cfg.railway),
        hasTram: !!cfg.tram,
        yieldWait: hasPriorityTraffic ? 0.45 : 0,
        timeOfDay: cfg.timeOfDay || 'day',
        weather: cfg.weather || 'clear',
      };
    } else if (q.scenarioType === 'roundabout') {
      exitTurn = this._chooseTurn(h, cfg.exitTurn);
      const rbZ = scenarioLocalZ;
      const plazaR = 15.0;
      const armLen = 18.0;

      // جاده ورودی دقیقاً تا ابتدای بازوی یکپارچه میدان
      this._addRoadSlice(segGroup, 0, Math.abs(rbZ + armLen), 'dashed', 2, 'urban');
      this._decorateRoadside(segGroup, 0, 32, false, idx);

      // صفحه آسفالت، جدول دور و خط‌کشی یکپارچه میدان
      this._buildUnifiedRoundabout(segGroup, rbZ, plazaR, armLen, 5.5);

      const rbSign = createSignPostModel('roundabout_sign', 'circle', this.isSoftwareGl);
      rbSign.position.set(ROAD_WIDTH / 2 + 1.1, 0, rbZ + armLen - 0.5);
      segGroup.add(rbSign);
      this.static2dRefs.push(
        { type: 'roundabout', obj: segGroup, lx: 0, lz: rbZ, plazaR, armLen, islandR: 5.5 },
        { type: 'sign', obj: rbSign, signKey: 'roundabout_sign', shape: 'circle' },
      );

      // جاده‌های خروجی از انتهای بازوهای میدان
      const exitLen = 23.0;
      this._addRoadSlice(segGroup, rbZ - armLen, exitLen, 'dashed', 2, 'urban');
      if (exitTurn === 'right') {
        const rExit = new THREE.Group();
        rExit.position.set(armLen, 0, rbZ);
        rExit.rotation.y = -Math.PI / 2;
        this._addRoadSlice(rExit, 0, exitLen, 'dashed', 2, 'urban');
        segGroup.add(rExit);
        nextHeading = h - Math.PI / 2;
        nextCursorLocal = { lx: armLen + exitLen, lz: rbZ };
      } else if (exitTurn === 'left') {
        const lExit = new THREE.Group();
        lExit.position.set(-armLen, 0, rbZ);
        lExit.rotation.y = Math.PI / 2;
        this._addRoadSlice(lExit, 0, exitLen, 'dashed', 2, 'urban');
        segGroup.add(lExit);
        nextHeading = h + Math.PI / 2;
        nextCursorLocal = { lx: -armLen - exitLen, lz: rbZ };
      } else {
        nextCursorLocal = { lx: 0, lz: rbZ - armLen - exitLen };
      }

      const rbColors = pickDistinctColors(4);
      const makeRbVehicle = (type, namedColor, fallbackHex, turnSignal) => {
        const isMoto = type === 'motorcycle';
        const isTaxi = type === 'taxi';
        const col = isTaxi ? 0xf59e0b : resolveNamedColor(namedColor, fallbackHex);
        if (isMoto) {
          return createMotorcycleModel({
            color: col,
            isSoftwareGl: this.isSoftwareGl,
            turnSignal,
          });
        }
        return createCarModel({
          color: col,
          isTaxi,
          isSoftwareGl: this.isSoftwareGl,
          turnSignal,
        });
      };

      let orbitOrderCounter = 0;
      const addOrbitVehicle = ({
        colorName,
        fallbackColor,
        vehicleType = 'car',
        startAngle,
        waitAngle,
        orbitRadius,
        exitArm = 'north',
        exitParkOffset = 14.5,
        isSecondary = false,
      }) => {
        const veh = makeRbVehicle(vehicleType, colorName, fallbackColor, 'left');
        veh.position.set(
          Math.cos(startAngle) * orbitRadius,
          0,
          rbZ + Math.sin(startAngle) * orbitRadius,
        );
        veh.rotation.y = -startAngle;
        veh.userData?.setSteerAngle?.(0.28);
        segGroup.add(veh);
        this.animatedProps.push({
          type: 'orbit',
          mesh: veh,
          cx: 0,
          cz: rbZ,
          rbZ,
          plazaR,
          radius: orbitRadius,
          angle: startAngle,
          waitAngle,
          angSpeed: 0,
          questionIdx: idx,
          orbitOrder: orbitOrderCounter++,
          active: false,
          exiting: false,
          exitT: 0,
          exited: false,
          exitArm,
          exitParkOffset,
          isSecondary,
        });
      };

      const hasCirc = !!cfg.circulatingCar;
      if (hasCirc) {
        addOrbitVehicle({
          colorName: cfg.circulatingColor,
          fallbackColor: rbColors[0],
          vehicleType: cfg.circulatingType || 'car',
          startAngle: 2.95,
          waitAngle: 2.22,
          orbitRadius: cfg.circulatingLane === 'outer' ? 12.25 : 7.85,
          exitArm: cfg.circulatingExitArm || 'north',
          exitParkOffset: 14.5,
          isSecondary: false,
        });
      }

      if (cfg.secondCirculatingCar) {
        const secArm =
          cfg.secondCirculatingExitArm ||
          (exitTurn !== 'left' ? 'west' : exitTurn !== 'right' ? 'east' : 'north');
        addOrbitVehicle({
          colorName: cfg.secondCirculatingColor,
          fallbackColor: rbColors[1],
          vehicleType: cfg.secondCirculatingType || 'car',
          startAngle: secArm === 'west' ? -0.15 : secArm === 'east' ? 4.35 : 4.45,
          waitAngle: secArm === 'west' ? -0.78 : secArm === 'east' ? 3.68 : 3.78,
          orbitRadius: secArm === 'north' ? 7.85 : 12.25,
          exitArm: secArm,
          exitParkOffset: secArm === 'north' ? 21.5 : 14.5,
          isSecondary: true,
        });
      }

      if (cfg.waitingArmCar) {
        const wArm = cfg.waitingArm || 'west';
        const wTurn = cfg.waitingArmTurn || 'straight';
        const wVeh = makeRbVehicle(
          cfg.waitingArmType || 'car',
          cfg.waitingArmColor,
          rbColors[2],
          wTurn === 'right' ? 'right' : 'left',
        );
        if (wArm === 'west') {
          wVeh.rotation.y = -Math.PI / 2;
          wVeh.position.set(-armLen - 2.0, 0, rbZ + LANE_RIGHT_X);
        } else if (wArm === 'north') {
          wVeh.rotation.y = Math.PI;
          wVeh.position.set(-LANE_RIGHT_X, 0, rbZ - armLen - 2.0);
        } else {
          wVeh.rotation.y = Math.PI / 2;
          wVeh.position.set(armLen + 2.0, 0, rbZ - LANE_RIGHT_X);
        }
        wVeh.userData?.setBraking?.(true);
        segGroup.add(wVeh);
        const curvePts = buildRoundaboutEntryPath(wArm, wTurn, rbZ, plazaR, armLen);
        this.animatedProps.push({
          type: 'roundaboutEntry',
          mesh: wVeh,
          questionIdx: idx,
          rbZ,
          points: curvePts,
          ptIdx: 0,
          active: false,
          finished: false,
        });
      }

      pushWp(LANE_RIGHT_X, -20);
      const triggerWpIdx = pushWp(LANE_RIGHT_X, rbZ + armLen + 0.5, {
        questionTriggerIdx: idx,
        turnSignal: exitTurn === 'right' ? 'right' : 'left',
      });

      const smoothstep = (t) => {
        const c = Math.max(0, Math.min(1, t));
        return c * c * (3 - 2 * c);
      };

      // مسیر نرم و اصولی داخل لاین‌های میدان (بدون راه رفتن روی خط‌چین جداکننده!)
      pushWp(LANE_RIGHT_X, rbZ + 14.8, {
        turnSignal: exitTurn === 'right' ? 'right' : 'left',
        speedScale: 0.68,
      });

      const innerLaneR = 7.85; // مرکز لاین داخلی
      const outerLaneR = 12.25; // مرکز لاین بیرونی
      const startTheta = 1.37;

      if (exitTurn === 'right') {
        // گردش به راست: تماماً در مرکز لاین بیرونی (۱۲.۲۵ متر)
        const endTheta = 0.20;
        const steps = 14;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const theta = startTheta + (endTheta - startTheta) * t;
          pushWp(Math.cos(theta) * outerLaneR, rbZ + Math.sin(theta) * outerLaneR, {
            turnSignal: 'right',
            speedScale: 0.64,
          });
        }
        pushWp(15.2, rbZ + LANE_RIGHT_X, { turnSignal: 'right', speedScale: 0.72 });
        pushWp(armLen + exitLen, rbZ + LANE_RIGHT_X, { turnSignal: null });
      } else if (exitTurn === 'straight') {
        // عبور مستقیم: ورود به مرکز لاین داخلی (۷.۸۵)، گردش هموار و سپس خروج به لاین بیرونی
        const endTheta = -1.37;
        const steps = 22;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const theta = startTheta + (endTheta - startTheta) * t;
          let r = innerLaneR;
          if (t < 0.28) r = THREE.MathUtils.lerp(12.0, innerLaneR, smoothstep(t / 0.28));
          else if (t > 0.72) r = THREE.MathUtils.lerp(innerLaneR, 12.0, smoothstep((t - 0.72) / 0.28));
          const sig = t > 0.68 ? 'right' : 'left';
          pushWp(Math.cos(theta) * r, rbZ + Math.sin(theta) * r, {
            turnSignal: sig,
            speedScale: 0.62,
          });
        }
        pushWp(LANE_RIGHT_X, rbZ - 15.2, { turnSignal: 'right', speedScale: 0.72 });
        pushWp(LANE_RIGHT_X, rbZ - armLen - exitLen, { turnSignal: null });
      } else {
        // گردش به چپ: ورود به مرکز لاین داخلی (۷.۸۵) و گردش کامل، سپس خروج با راهنمای راست
        const endTheta = -Math.PI + 0.20;
        const steps = 30;
        for (let s = 1; s <= steps; s++) {
          const t = s / steps;
          const theta = startTheta + (endTheta - startTheta) * t;
          let r = innerLaneR;
          if (t < 0.22) r = THREE.MathUtils.lerp(12.0, innerLaneR, smoothstep(t / 0.22));
          else if (t > 0.78) r = THREE.MathUtils.lerp(innerLaneR, 12.0, smoothstep((t - 0.78) / 0.22));
          const sig = t > 0.72 ? 'right' : 'left';
          pushWp(Math.cos(theta) * r, rbZ + Math.sin(theta) * r, {
            turnSignal: sig,
            speedScale: 0.62,
          });
        }
        pushWp(-15.2, rbZ - LANE_RIGHT_X, { turnSignal: 'right', speedScale: 0.72 });
        pushWp(-armLen - exitLen, rbZ - LANE_RIGHT_X, { turnSignal: null });
      }

      this.questionMeta[idx] = {
        triggerWpIdx,
        sx,
        sz,
        h,
        scenarioLocalZ: rbZ,
        stopLocalZ: rbZ + armLen + 0.5,
        scenarioType: 'roundabout',
        plazaR,
        islandR: 5.5,
        yieldWait: cfg.circulatingCar ? 0.35 : 0,
        timeOfDay: cfg.timeOfDay || 'day',
        weather: cfg.weather || 'clear',
      };
    } else if (q.scenarioType === 'traffic_light') {
      const tlLineType = cfg.oneWay ? 'one_way' : 'solid';
      this._addRoadSlice(segGroup, 0, SEGMENT_LEN, tlLineType, 2, 'urban');
      this._decorateRoadside(segGroup, 0, SEGMENT_LEN, false, idx);

      if (cfg.oneWay) {
        const owSign = createSignPostModel('one_way', 'rect', this.isSoftwareGl);
        owSign.position.set(ROAD_WIDTH / 2 + 1.1, 0, -22);
        segGroup.add(owSign);
        this.static2dRefs.push({ type: 'sign', obj: owSign, signKey: 'one_way', shape: 'rect' });
      }

      if (cfg.railway) {
        const railCrossing = createRailwayCrossingModel(ROAD_WIDTH, this.isSoftwareGl);
        railCrossing.position.set(0, 0, scenarioLocalZ - 4.5);
        segGroup.add(railCrossing);
        this.railwayCrossings.push(railCrossing);
        this.static2dRefs.push({
          type: 'railway',
          obj: railCrossing,
          lx: 0,
          lz: 0,
          width: ROAD_WIDTH + 26,
        });
      }

      const zebra = new THREE.Mesh(
        new THREE.PlaneGeometry(ROAD_WIDTH, 4.2),
        new THREE.MeshStandardMaterial({
          map: getCrosswalkTexture(),
          transparent: true,
          depthWrite: false,
          roughness: 0.85,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
      );
      zebra.rotation.x = -Math.PI / 2;
      zebra.position.set(0, 0.03, scenarioLocalZ + 2);
      segGroup.add(zebra);

      const tLight = createTrafficLightModel(cfg.lightState || 'red', this.isSoftwareGl);
      tLight.position.set(ROAD_WIDTH / 2 + 0.9, 0, scenarioLocalZ - 1.5);
      segGroup.add(tLight);
      this.trafficLights.push(tLight);
      this.static2dRefs.push(
        {
          type: 'crosswalk',
          obj: segGroup,
          lx: 0,
          lz: scenarioLocalZ + 2,
          width: ROAD_WIDTH,
          length: 4.2,
        },
        { type: 'trafficLight', obj: tLight },
      );

      if (cfg.motorcycle) {
        const moto = createMotorcycleModel({
          color: 0xf97316,
          isSoftwareGl: this.isSoftwareGl,
          headlights: cfg.timeOfDay === 'night' ? 'low' : 'off',
        });
        moto.position.set(LANE_RIGHT_X + 2.2, 0, scenarioLocalZ + 7.2);
        segGroup.add(moto);
        this.trafficActors.push({
          mesh: moto,
          questionIdx: idx,
          dir: new THREE.Vector3(0, 0, -1),
          speed: 12.0,
          active: false,
          hasPriority: false,
          waitForPlayerToClear: true,
        });
      }

      // تنوع ترافیک در تقاطع چراغ‌دار (خودروهای هم‌مسیر یا لاین مقابل با رنگ‌های متنوع)
      if (!cfg.oneWay) {
        const tlColors = pickDistinctColors(2);
        const isRedLike = cfg.lightState === 'red' || cfg.lightState === 'flashing_red';
        const oppCar = createCarModel({
          color: tlColors[0],
          isTaxi: tlColors[0] === 0xf59e0b && Math.random() < 0.5,
          isSoftwareGl: this.isSoftwareGl,
          headlights: cfg.timeOfDay === 'night' ? 'low' : 'off',
        });
        oppCar.rotation.y = Math.PI;
        oppCar.position.set(-LANE_RIGHT_X, 0, scenarioLocalZ - (isRedLike ? 4.5 : 18.0));
        if (isRedLike) oppCar.userData?.setBraking?.(true);
        segGroup.add(oppCar);
        this.trafficActors.push({
          mesh: oppCar,
          questionIdx: idx,
          dir: new THREE.Vector3(0, 0, 1),
          speed: 11.5,
          active: false,
          hasPriority: false,
          isOncoming: true,
          waitForPlayerToClear: isRedLike,
        });

        if (Math.random() < 0.65) {
          const parkedTl = createCarModel({
            color: tlColors[1],
            isSoftwareGl: this.isSoftwareGl,
          });
          parkedTl.position.set(ROAD_WIDTH / 2 - 1.15, 0, scenarioLocalZ - 16.0);
          segGroup.add(parkedTl);
          this.obstacleVehicles.push({ mesh: parkedTl, radius: 1.4 });
        }
      }

      if (cfg.pedestrians) {
        const ped1 = createPedestrianModel(0x38bdf8);
        ped1.position.set(5.4, 0, scenarioLocalZ + 2.0);
        ped1.rotation.y = -Math.PI / 2;
        const ped2 = createPedestrianModel(0xfbbf24);
        ped2.position.set(-5.4, 0, scenarioLocalZ + 2.6);
        ped2.rotation.y = Math.PI / 2;
        segGroup.add(ped1, ped2);

        const curbLimit = ROAD_WIDTH / 2 + 1.25;
        this.pedestrianActors.push(
          {
            mesh: ped1,
            questionIdx: idx,
            dirX: -1,
            targetX: -curbLimit,
            active: false,
            cleared: false,
          },
          {
            mesh: ped2,
            questionIdx: idx,
            dirX: 1,
            targetX: curbLimit,
            active: false,
            cleared: false,
          },
        );
      }

      pushWp(LANE_RIGHT_X, -20);
      const triggerWpIdx = pushWp(LANE_RIGHT_X, scenarioLocalZ + 7.8, { questionTriggerIdx: idx });
      pushWp(LANE_RIGHT_X, -SEGMENT_LEN);

      this.questionMeta[idx] = {
        triggerWpIdx,
        sx,
        sz,
        h,
        scenarioLocalZ,
        stopLocalZ: scenarioLocalZ + 7.8,
        scenarioType: 'traffic_light',
        lightState: cfg.lightState || 'red',
        trafficLightObj: tLight,
        hardBrake: !!cfg.hardBrake,
        timeOfDay: cfg.timeOfDay || 'day',
        weather: cfg.weather || 'clear',
      };
    } else if (q.scenarioType === 'highway') {
      const hwyScenarioZ = -42;
      const isOneWay = !!cfg.oneWay;
      const lineType = isOneWay ? 'one_way' : cfg.lineType || 'dashed';
      const lanes = !isOneWay && (cfg.highwayType === 'freeway' || cfg.highwayType === 'highway') ? 4 : 2;
      const hasOncoming = !isOneWay && !!cfg.oncomingCar;
      const isSolidZone = lineType === 'solid' || lineType === 'double_solid';
      const needDelayedOvertake = !!cfg.carAhead && (isSolidZone || hasOncoming);
      const solidPartLen = 82;
      const hwyLen = needDelayedOvertake ? 204 : 150;

      const slopeProfile = cfg.slope ? this._createSlopeProfile(cfg.slope, hwyLen) : null;
      if (slopeProfile) {
        this.slopeSegs.push({ sx, sz, h, ...slopeProfile });
      }

      if (needDelayedOvertake && isSolidZone) {
        this._addRoadSlice(segGroup, 0, solidPartLen, lineType, lanes, 'highway', { slopeProfile });
        this._addRoadSlice(segGroup, -solidPartLen, hwyLen - solidPartLen, 'dashed', lanes, 'highway', {
          slopeProfile,
        });
      } else {
        this._addRoadSlice(segGroup, 0, hwyLen, lineType, lanes, 'highway', { slopeProfile });
      }
      this._decorateRoadside(segGroup, 0, hwyLen, true, idx, slopeProfile);

      if (isOneWay) {
        const owSign = createSignPostModel('one_way', 'rect', this.isSoftwareGl);
        owSign.position.set(ROAD_WIDTH / 2 + 1.15, 0, hwyScenarioZ + 1.5);
        segGroup.add(owSign);
        this.static2dRefs.push({ type: 'sign', obj: owSign, signKey: 'one_way', shape: 'rect' });
      }

      if (cfg.tunnel) {
        const tunnelLen = 46;
        const tunnelZ = -58;
        const roadW = lanes >= 4 ? 16.5 : ROAD_WIDTH;
        const tunnel = createTunnelModel(tunnelLen, roadW, this.isSoftwareGl);
        tunnel.position.set(0, 0, tunnelZ);
        segGroup.add(tunnel);
        this.static2dRefs.push({
          type: 'tunnel',
          obj: tunnel,
          lx: 0,
          lz: 0,
          width: roadW + 1.4,
          length: tunnelLen,
        });
        this.tunnelZones.push({
          sx,
          sz,
          h,
          minZ: tunnelZ - tunnelLen / 2 - 6,
          maxZ: tunnelZ + tunnelLen / 2 + 16,
        });
      }

      const isMultiLaneSameDir = lanes >= 4 || isOneWay;
      const rightLaneX = lanes >= 4 ? 5.1 : LANE_RIGHT_X;
      const passLaneX = lanes >= 4 ? 1.9 : -LANE_RIGHT_X;
      const useOpenLaneBypass = !!cfg.carAhead && isMultiLaneSameDir && !hasOncoming && !cfg.overtakingCar;
      const canOvertakeImmediately =
        !!cfg.carAhead &&
        !isMultiLaneSameDir &&
        !hasOncoming &&
        (lineType === 'dashed' || lineType === 'solid_and_dashed');
      let aheadActor = null;
      let oncomingActor = null;

      if (cfg.carAhead) {
        const isStoppedAhead = canOvertakeImmediately && idx % 2 === 0 && !cfg.motorcycle;
        const aheadZ = canOvertakeImmediately ? hwyScenarioZ - 7.0 : hwyScenarioZ + 2.0;
        const aheadY = slopeProfile ? slopeProfile.evalY(aheadZ) : 0;
        const aheadCar = cfg.motorcycle
          ? createMotorcycleModel({
              color: 0xdc2626,
              isSoftwareGl: this.isSoftwareGl,
              headlights: cfg.timeOfDay === 'night' ? 'low' : 'off',
            })
          : createCarModel({
              color: 0x3b82f6,
              isSoftwareGl: this.isSoftwareGl,
              headlights: cfg.timeOfDay === 'night' ? 'low' : cfg.weather === 'fog' ? 'fog' : 'off',
              turnSignal: isStoppedAhead ? 'hazard' : null,
            });
        aheadCar.position.set(rightLaneX, aheadY, aheadZ);
        if (slopeProfile) aheadCar.userData?.setPitch?.(slopeProfile.evalPitch(aheadZ));
        segGroup.add(aheadCar);

        this.obstacleVehicles.push({ mesh: aheadCar, radius: cfg.motorcycle ? 1.0 : 1.55 });

        const aheadSpeed = useOpenLaneBypass
          ? 7.5
          : canOvertakeImmediately
            ? isStoppedAhead
              ? 0
              : 2.3
            : 11.5;

        aheadActor = {
          mesh: aheadCar,
          questionIdx: idx,
          dir: new THREE.Vector3(0, 0, -1),
          speed: aheadSpeed,
          slowSpeedAfterGate: needDelayedOvertake ? 2.5 : null,
          gateLocalZ: needDelayedOvertake ? -solidPartLen : null,
          keepAhead: false,
          active: false,
          slopeProfile,
        };
        this.trafficActors.push(aheadActor);
      }

      if (cfg.overtakingCar) {
        const passCar = createCarModel({
          color: 0xf97316,
          isSoftwareGl: this.isSoftwareGl,
          turnSignal: 'right',
        });
        passCar.position.set(-LANE_RIGHT_X, 0, hwyScenarioZ + 22.0);
        segGroup.add(passCar);
        this.trafficActors.push({
          mesh: passCar,
          questionIdx: idx,
          dir: new THREE.Vector3(0, 0, -1),
          speed: 23.0,
          keepAhead: true,
          active: false,
          isOvertaker: true,
          mergeStartZ: hwyScenarioZ - 8.0,
          mergeEndZ: hwyScenarioZ - 32.0,
          mergeFromX: -LANE_RIGHT_X,
          mergeToX: LANE_RIGHT_X,
          slopeProfile,
        });
      }

      if (hasOncoming) {
        const onZ = hwyScenarioZ - 46.0;
        const onY = slopeProfile ? slopeProfile.evalY(onZ) : 0;
        const onCar = createCarModel({
          color: 0xf1f5f9,
          isSoftwareGl: this.isSoftwareGl,
          headlights: cfg.timeOfDay === 'night' ? 'low' : 'off',
        });
        onCar.rotation.y = Math.PI;
        onCar.position.set(-LANE_RIGHT_X, onY, onZ);
        segGroup.add(onCar);
        oncomingActor = {
          mesh: onCar,
          questionIdx: idx,
          dir: new THREE.Vector3(0, 0, 1),
          speed: 15.5,
          active: false,
          isOncoming: true,
          slopeProfile,
        };
        this.trafficActors.push(oncomingActor);
      }

      const approachTargetX = useOpenLaneBypass
        ? passLaneX
        : cfg.overtakingCar
          ? LANE_RIGHT_X + 0.55
          : cfg.carAhead
            ? rightLaneX
            : LANE_RIGHT_X;

      if (useOpenLaneBypass) {
        // در جاده دو لاین هم‌جهت یا یک‌طرفه، از ابتدا وارد لاین باز می‌شویم و بدون توقف پشت خودروی سمت راست مستقیم عبور می‌کنیم
        for (let s = 1; s <= 6; s++) {
          const t = s / 6;
          const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
          pushWp(THREE.MathUtils.lerp(LANE_RIGHT_X, passLaneX, ease), -8 - 14 * t, {
            turnSignal: t < 0.75 ? 'left' : null,
          });
        }
      } else {
        pushWp(approachTargetX, -18, { noCrossCenter: isSolidZone });
      }

      const triggerWpIdx = pushWp(approachTargetX, hwyScenarioZ + 12.0, {
        questionTriggerIdx: idx,
        noCrossCenter: isSolidZone,
      });

      const overtakeGateLocalZ = needDelayedOvertake ? -solidPartLen : undefined;

      if (useOpenLaneBypass) {
        pushWp(passLaneX, hwyScenarioZ - 46.0, { turnSignal: null });
        for (let s = 1; s <= 8; s++) {
          const t = s / 8;
          const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
          pushWp(THREE.MathUtils.lerp(passLaneX, LANE_RIGHT_X, ease), -110 - 24 * t, {
            turnSignal: null,
          });
        }
      } else if (cfg.carAhead && (canOvertakeImmediately || needDelayedOvertake)) {
        let startZ = hwyScenarioZ + 10.0;
        let shiftLen = 20.0;
        if (needDelayedOvertake) {
          pushWp(rightLaneX, -58.0, {
            turnSignal: null,
            speedScale: 0.72,
            noCrossCenter: isSolidZone,
          });
          pushWp(rightLaneX, -solidPartLen + 1.0, {
            turnSignal: null,
            speedScale: 0.72,
            noCrossCenter: isSolidZone,
          });
          startZ = -solidPartLen - 1.5;
          shiftLen = 24.0;
        }

        pushWp(rightLaneX, startZ, {
          turnSignal: 'left',
          speedScale: needDelayedOvertake ? 0.88 : 0.96,
          isOvertake: true,
          isOvertakeStart: needDelayedOvertake,
        });

        for (let s = 1; s <= 14; s++) {
          const t = s / 14;
          const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
          pushWp(
            THREE.MathUtils.lerp(rightLaneX, passLaneX, ease),
            startZ - shiftLen * t,
            {
              turnSignal: 'left',
              speedScale: 0.98,
              isOvertake: true,
            },
          );
        }

        const passEndZ = startZ - shiftLen - 22.0;
        pushWp(passLaneX, passEndZ, { turnSignal: null, speedScale: 1.02, isOvertake: true });
        const mergePreviewZ = passEndZ - 6.0;
        pushWp(passLaneX, mergePreviewZ, { turnSignal: 'right', speedScale: 0.98, isOvertake: true });

        for (let s = 1; s <= 14; s++) {
          const t = s / 14;
          const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
          pushWp(
            THREE.MathUtils.lerp(passLaneX, rightLaneX, ease),
            mergePreviewZ - shiftLen * t,
            { turnSignal: 'right', speedScale: 0.95, isOvertake: true },
          );
        }
      }
      pushWp(LANE_RIGHT_X, -hwyLen, { turnSignal: null, noCrossCenter: isSolidZone && !cfg.carAhead });
      nextCursorLocal = { lx: 0, lz: -hwyLen };

      this.questionMeta[idx] = {
        triggerWpIdx,
        sx,
        sz,
        h,
        scenarioLocalZ: hwyScenarioZ,
        stopLocalZ: hwyScenarioZ + 12.0,
        scenarioType: 'highway',
        aheadActor,
        oncomingActor,
        overtakeGateLocalZ,
        hardBrake: !!cfg.hardBrake,
        timeOfDay: cfg.timeOfDay || 'day',
        weather: cfg.weather || 'clear',
        tunnel: !!cfg.tunnel,
      };
    } else {
      // safety / technical / parking
      const safeLineType = cfg.oneWay ? 'one_way' : 'dashed';
      const slopeProfile = cfg.slope ? this._createSlopeProfile(cfg.slope, SEGMENT_LEN) : null;
      if (slopeProfile) {
        this.slopeSegs.push({ sx, sz, h, ...slopeProfile });
      }
      this._addRoadSlice(segGroup, 0, SEGMENT_LEN, safeLineType, 2, 'urban', { slopeProfile });
      this._decorateRoadside(segGroup, 0, SEGMENT_LEN, false, idx, slopeProfile);

      if (cfg.oneWay) {
        const owSign = createSignPostModel('one_way', 'rect', this.isSoftwareGl);
        owSign.position.set(ROAD_WIDTH / 2 + 1.1, 0, -24);
        segGroup.add(owSign);
        this.static2dRefs.push({ type: 'sign', obj: owSign, signKey: 'one_way', shape: 'rect' });
      }

      if (cfg.hospital) {
        this._placeHospitalRoadside(segGroup, scenarioLocalZ - 4);
      }

      const shoulderX = ROAD_WIDTH / 2 - 1.25;
      if (cfg.propType === 'triangle') {
        const brokenCar = createCarModel({
          color: 0x94a3b8,
          isSoftwareGl: this.isSoftwareGl,
          turnSignal: 'hazard',
        });
        brokenCar.position.set(shoulderX, 0, scenarioLocalZ - 6);
        segGroup.add(brokenCar);
        this.trafficActors.push({ mesh: brokenCar, questionIdx: idx, dir: new THREE.Vector3(), active: false });

        const tri = createEmergencyTriangleModel();
        tri.position.set(shoulderX, 0, scenarioLocalZ + 3.5);
        segGroup.add(tri);
        this.static2dRefs.push({ type: 'triangle', obj: tri });

        this.obstacleVehicles.push({ mesh: brokenCar, radius: 1.4 });
      } else if (cfg.motorcycle) {
        const moto = createMotorcycleModel({
          color: 0x0284c7,
          isSoftwareGl: this.isSoftwareGl,
        });
        const my = slopeProfile ? slopeProfile.evalY(scenarioLocalZ + 1) : 0;
        moto.position.set(shoulderX, my, scenarioLocalZ + 1);
        segGroup.add(moto);
        this.obstacleVehicles.push({ mesh: moto, radius: 1.0 });
      } else if (!cfg.hospital) {
        const py = slopeProfile ? slopeProfile.evalY(scenarioLocalZ + 1) : 0;
        const parked = createCarModel({
          color: 0x10b981,
          isSoftwareGl: this.isSoftwareGl,
        });
        parked.position.set(shoulderX, py, scenarioLocalZ + 1);
        if (slopeProfile) parked.userData?.setPitch?.(slopeProfile.evalPitch(scenarioLocalZ + 1));
        segGroup.add(parked);

        this.obstacleVehicles.push({ mesh: parked, radius: 1.4 });
      }

      pushWp(LANE_RIGHT_X, -20);
      const triggerWpIdx = pushWp(LANE_RIGHT_X, scenarioLocalZ + 12.0, { questionTriggerIdx: idx });
      pushWp(LANE_RIGHT_X, -SEGMENT_LEN);

      this.questionMeta[idx] = {
        triggerWpIdx,
        sx,
        sz,
        h,
        scenarioLocalZ,
        stopLocalZ: scenarioLocalZ + 12.0,
        scenarioType: 'safety',
        hardBrake: !!cfg.hardBrake,
        timeOfDay: cfg.timeOfDay || 'day',
        weather: cfg.weather || 'clear',
      };
    }

    const nextWorld = localToWorld(sx, sz, h, nextCursorLocal.lx, nextCursorLocal.lz);
    return {
      x: nextWorld.x,
      z: nextWorld.z,
      heading: nextHeading,
    };
  }

  setBoost(active) {
    this.boostActive = active;
  }

  setSteer(dir) {
    this.steerInput = dir;
  }

  resumeAfterAnswer() {
    this.mode = 'driving';
    const meta = this.questionMeta[this.currentIdx];
    this.yieldWaitTimer = meta?.yieldWait || 0;

    for (const actor of this.trafficActors) {
      if (actor.questionIdx === this.currentIdx && !actor.removed) {
        actor.active = true;
      }
    }
    for (const prop of this.animatedProps) {
      if (prop.questionIdx === this.currentIdx && !prop.exited) {
        prop.active = true;
      }
    }
    for (const ped of this.pedestrianActors) {
      if (ped.questionIdx === this.currentIdx) {
        ped.active = true;
      }
    }
    this.currentIdx += 1;
  }

  showResultsMode() {
    this.mode = 'results';
    this.speed = 0;
    this.playerCar.userData.setTurnSignal(null);
    this.playerCar.userData.setBraking(false);
  }

  showMenuMode() {
    this.mode = 'menu';
    this.speed = 0;
    this.carPos.set(LANE_RIGHT_X, 0, 0);
    this.carYaw = 0;
    this.playerCar.position.copy(this.carPos);
    this.playerCar.rotation.y = 0;
    this.playerCar.userData.setTurnSignal(null);
    this.playerCar.userData.setBraking(false);
    this._buildPreviewScenery();
  }

  _emitSignal(sig) {
    if (sig !== this.lastHudSignal) {
      this.lastHudSignal = sig;
      this.callbacks.onTurnSignalChange?.(sig);
    }
  }

  _placeHospitalRoadside(segGroup, localZ) {
    const hosp = createHospitalModel(this.isSoftwareGl);
    hosp.position.set(ROAD_WIDTH / 2 + 10.6, 0, localZ);
    segGroup.add(hosp);
    this.static2dRefs.push({ type: 'hospital', obj: hosp, w: 9.2, d: 11.4 });

    const parkedAmb = createCarModel({
      color: 0xf8fafc,
      isEmergency: true,
      emergencyType: 'ambulance',
      isSoftwareGl: this.isSoftwareGl,
    });
    parkedAmb.position.set(ROAD_WIDTH / 2 - 1.15, 0, localZ + 2.5);
    segGroup.add(parkedAmb);
    this.obstacleVehicles.push({ mesh: parkedAmb, radius: 1.35 });
  }

  _buildUnifiedRoundabout(segGroup, rbZ, plazaR = 15.0, armLen = 18.0, islandR = 5.5) {
    const hw = ROAD_WIDTH / 2;
    const fR = 4.5;
    const c1 = hw + fR;
    const c2 = Math.sqrt((plazaR + fR) ** 2 - c1 ** 2);
    const alpha1 = Math.atan2(c1, c2);
    const alpha2 = Math.atan2(c2, c1);
    const rot = (x, y, ang) => [
      x * Math.cos(ang) - y * Math.sin(ang),
      x * Math.sin(ang) + y * Math.cos(ang),
    ];

    // ۱. سطح آسفالت یکپارچه میدان به همراه چهار دهنه هموار و انحنادار
    const asphaltShape = new THREE.Shape();
    for (let q = 0; q < 4; q++) {
      const qAng = q * (Math.PI / 2);
      const [sx, sy] = rot(armLen, -hw, qAng);
      const [ex, ey] = rot(armLen, hw, qAng);
      const [ix, iy] = rot(c2, hw, qAng);
      const [fc1x, fc1y] = rot(c2, c1, qAng);
      const [fc2x, fc2y] = rot(c1, c2, qAng);
      const [nx, ny] = rot(hw, armLen, qAng);

      if (q === 0) asphaltShape.moveTo(sx, sy);
      else asphaltShape.lineTo(sx, sy);
      asphaltShape.lineTo(ex, ey);
      asphaltShape.lineTo(ix, iy);
      asphaltShape.absarc(fc1x, fc1y, fR, qAng - Math.PI / 2, qAng - Math.PI + alpha1, true);
      asphaltShape.absarc(0, 0, plazaR, qAng + alpha1, qAng + alpha2, false);
      asphaltShape.absarc(fc2x, fc2y, fR, qAng - Math.PI + alpha2, qAng - Math.PI, true);
      asphaltShape.lineTo(nx, ny);
    }
    asphaltShape.closePath();

    const asphaltGeo = new THREE.ShapeGeometry(asphaltShape, 24);
    asphaltGeo.rotateX(-Math.PI / 2);
    const asphaltMesh = new THREE.Mesh(
      asphaltGeo,
      new THREE.MeshStandardMaterial({ color: 0x2b313c, roughness: 0.88, metalness: 0.02 }),
    );
    asphaltMesh.position.set(0, 0.0, rbZ);
    asphaltMesh.receiveShadow = !this.isSoftwareGl;
    segGroup.add(asphaltMesh);

    // ۲. جدول‌های بتنی منحنی و یکپارچه در چهار گوشه بیرونی میدان
    const curbW = 1.6;
    const curbOutR = plazaR + curbW;
    const curbOutHw = hw + curbW;
    const curbOutFR = fR - curbW;
    const curbMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.88 });
    for (let q = 0; q < 4; q++) {
      const qAng = q * (Math.PI / 2);
      const curbShape = new THREE.Shape();
      const [o1x, o1y] = rot(armLen, curbOutHw, qAng);
      const [o2x, o2y] = rot(c2, curbOutHw, qAng);
      const [fc1x, fc1y] = rot(c2, c1, qAng);
      const [fc2x, fc2y] = rot(c1, c2, qAng);
      const [o3x, o3y] = rot(curbOutHw, armLen, qAng);
      const [i3x, i3y] = rot(hw, armLen, qAng);
      const [i2x, i2y] = rot(hw, c2, qAng);
      const [i1x, i1y] = rot(armLen, hw, qAng);

      curbShape.moveTo(o1x, o1y);
      curbShape.lineTo(o2x, o2y);
      curbShape.absarc(fc1x, fc1y, curbOutFR, qAng - Math.PI / 2, qAng - Math.PI + alpha1, true);
      curbShape.absarc(0, 0, curbOutR, qAng + alpha1, qAng + alpha2, false);
      curbShape.absarc(fc2x, fc2y, curbOutFR, qAng - Math.PI + alpha2, qAng - Math.PI, true);
      curbShape.lineTo(o3x, o3y);
      curbShape.lineTo(i3x, i3y);
      curbShape.lineTo(i2x, i2y);
      curbShape.absarc(fc2x, fc2y, fR, qAng - Math.PI, qAng - Math.PI + alpha2, false);
      curbShape.absarc(0, 0, plazaR, qAng + alpha2, qAng + alpha1, true);
      curbShape.absarc(fc1x, fc1y, fR, qAng - Math.PI + alpha1, qAng - Math.PI / 2, false);
      curbShape.lineTo(i1x, i1y);
      curbShape.closePath();

      const curbGeo = new THREE.ExtrudeGeometry(curbShape, { depth: 0.16, bevelEnabled: false, curveSegments: 20 });
      curbGeo.rotateX(-Math.PI / 2);
      const curbMesh = new THREE.Mesh(curbGeo, curbMat);
      curbMesh.position.set(0, -0.02, rbZ);
      curbMesh.receiveShadow = !this.isSoftwareGl;
      segGroup.add(curbMesh);
    }

    // ۳. خط سفید ممتد حاشیه میدان منطبق با خط حاشیه جاده
    const edgeIn = 0.38;
    const edgeOut = 0.60;
    const lineMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    for (let q = 0; q < 4; q++) {
      const qAng = q * (Math.PI / 2);
      const [fc1x, fc1y] = rot(c2, c1, qAng);
      const [fc2x, fc2y] = rot(c1, c2, qAng);
      const edgeShape = new THREE.Shape();
      const [a1x, a1y] = rot(armLen, hw - edgeOut, qAng);
      const [a2x, a2y] = rot(c2, hw - edgeOut, qAng);
      const [a3x, a3y] = rot(hw - edgeOut, armLen, qAng);
      const [b3x, b3y] = rot(hw - edgeIn, armLen, qAng);
      const [b2x, b2y] = rot(hw - edgeIn, c2, qAng);
      const [b1x, b1y] = rot(armLen, hw - edgeIn, qAng);

      edgeShape.moveTo(a1x, a1y);
      edgeShape.lineTo(a2x, a2y);
      edgeShape.absarc(fc1x, fc1y, fR + edgeOut, qAng - Math.PI / 2, qAng - Math.PI + alpha1, true);
      edgeShape.absarc(0, 0, plazaR - edgeOut, qAng + alpha1, qAng + alpha2, false);
      edgeShape.absarc(fc2x, fc2y, fR + edgeOut, qAng - Math.PI + alpha2, qAng - Math.PI, true);
      edgeShape.lineTo(a3x, a3y);
      edgeShape.lineTo(b3x, b3y);
      edgeShape.lineTo(b2x, b2y);
      edgeShape.absarc(fc2x, fc2y, fR + edgeIn, qAng - Math.PI, qAng - Math.PI + alpha2, false);
      edgeShape.absarc(0, 0, plazaR - edgeIn, qAng + alpha2, qAng + alpha1, true);
      edgeShape.absarc(fc1x, fc1y, fR + edgeIn, qAng - Math.PI + alpha1, qAng - Math.PI / 2, false);
      edgeShape.lineTo(b1x, b1y);
      edgeShape.closePath();

      const edgeGeo = new THREE.ShapeGeometry(edgeShape, 18);
      edgeGeo.rotateX(-Math.PI / 2);
      const edgeMesh = new THREE.Mesh(edgeGeo, lineMat);
      edgeMesh.position.set(0, 0.015, rbZ);
      segGroup.add(edgeMesh);
    }

    // ۴. خط‌کشی منقطع دایره‌ای تفکیک دو لاین داخل میدان
    const dashCount = 20;
    const arcStep = (Math.PI * 2) / dashCount;
    for (let d = 0; d < dashCount; d++) {
      const dashGeo = new THREE.RingGeometry(10.05, 10.27, 4, 1, d * arcStep, arcStep * 0.52);
      dashGeo.rotateX(-Math.PI / 2);
      const dash = new THREE.Mesh(dashGeo, lineMat);
      dash.position.set(0, 0.018, rbZ);
      segGroup.add(dash);
    }

    // ۵. جزیره سبز وسط میدان و المان زیبای ایرانی مرکزی
    const islandCurb = new THREE.Mesh(
      new THREE.CylinderGeometry(islandR + 0.12, islandR + 0.25, 0.36, 36),
      curbMat,
    );
    islandCurb.position.set(0, 0.16, rbZ);
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(islandR - 0.15, islandR - 0.1, 0.38, 36),
      new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 }),
    );
    island.position.set(0, 0.17, rbZ);

    const plinthMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45 });
    const turquoiseMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.3, metalness: 0.2 });
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.45, 0.45, 8), plinthMat);
    plinth.position.set(0, 0.52, rbZ);
    const monGroup = new THREE.Group();
    monGroup.position.set(0, 0.74, rbZ);
    [0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].forEach((ang) => {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 2.6, 8), plinthMat);
      col.position.set(Math.cos(ang) * 1.15, 1.3, Math.sin(ang) * 1.15);
      monGroup.add(col);
      const bush = createTreeModel(0.42, 1);
      bush.position.set(Math.cos(ang + 0.78) * (islandR - 1.5), 0.35, rbZ + Math.sin(ang + 0.78) * (islandR - 1.5));
      segGroup.add(bush);
    });
    const domeRing = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 0.42, 12), turquoiseMat);
    domeRing.position.y = 2.75;
    const domeCap = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.45, 8), plinthMat);
    domeCap.position.y = 3.65;
    monGroup.add(domeRing, domeCap);
    segGroup.add(islandCurb, island, plinth, monGroup);
  }

  _startHardBrake(meta, carX, carZ, carYaw) {
    if (!meta || meta.brakeTriggered) return;
    meta.brakeTriggered = true;
    meta.brakeFinished = false;
    const fwdX = -Math.sin(carYaw);
    const fwdZ = -Math.cos(carYaw);
    // شروع رد لاستیک دقیقاً از محل محور چرخ‌های عقب خودرو (z محلی = +1.35)
    const rearX = carX - fwdX * 1.35;
    const rearZ = carZ - fwdZ * 1.35;

    const skid = createSkidMarkModel(1.0);
    skid.position.set(rearX, 0.025, rearZ);
    skid.scale.z = 0.25;
    skid.rotation.y = carYaw;
    this.dynamicGroup.add(skid);

    const skid2d = { x: rearX, z: rearZ, yaw: carYaw, length: 0.25 };
    this.skidMarks2d.push(skid2d);
    meta.activeSkid = { mesh: skid, startX: rearX, startZ: rearZ, skid2d };

    this.brakePitch = -0.068;
    this.callbacks.onHardBrake?.();
  }

  _updateActiveSkid(meta, carX, carZ, carYaw, dt) {
    if (!meta?.activeSkid || meta.brakeFinished) return;
    const fwdX = -Math.sin(carYaw);
    const fwdZ = -Math.cos(carYaw);
    const curRearX = carX - fwdX * 1.35;
    const curRearZ = carZ - fwdZ * 1.35;

    const { mesh, startX, startZ, skid2d } = meta.activeSkid;
    const dx = curRearX - startX;
    const dz = curRearZ - startZ;
    const forwardDist = dx * fwdX + dz * fwdZ;
    if (forwardDist <= 0.1) return;

    const len = Math.max(0.25, Math.hypot(dx, dz));
    const midX = (startX + curRearX) * 0.5;
    const midZ = (startZ + curRearZ) * 0.5;
    const yaw = len > 0.2 ? Math.atan2(-dx, -dz) : carYaw;

    mesh.position.set(midX, 0.025, midZ);
    mesh.scale.z = len;
    mesh.rotation.y = yaw;

    skid2d.x = midX;
    skid2d.z = midZ;
    skid2d.length = len;
    skid2d.yaw = yaw;

    if (this.speed > 2.2) {
      this.brakePitch = THREE.MathUtils.lerp(this.brakePitch, -0.056, 1 - Math.exp(-9 * dt));
    }
  }

  _startLoop() {
    if (this.frameId || this.disposed) return;
    this.clock.start();
    const tick = () => {
      if (this.disposed) return;
      const dt = Math.min(this.clock.getDelta(), 0.08);
      const elapsed = this.clock.getElapsedTime();
      this._update(dt, elapsed);
      this.callbacks.onFrameUpdate?.(elapsed);

      if (this.is2dFallback) {
        this._render2d(elapsed);
        this.frameId = requestAnimationFrame(tick);
      } else {
        this.renderer.render(this.scene, this.camera);
        if (this.isSoftwareGl) {
          this._afterDraw(tick);
        } else {
          this.frameId = requestAnimationFrame(tick);
        }
      }
    };
    tick();
  }

  _afterDraw(cb) {
    const gl = this.renderer.getContext();
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  _stopLoop() {
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.frameId = 0;
  }

  /**
   * محاسبه نقطه هدف جلوتر در مسیر (Look-Ahead) برای چرخش بسیار نرم و طبیعی خودرو
   */
  _getLookAheadTarget(distAhead = 6.5) {
    let curX = this.carPos.x;
    let curZ = this.carPos.z;
    let remaining = distAhead;
    for (let i = this.wpIndex; i < this.waypoints.length; i++) {
      const w = this.waypoints[i];
      const segLen = Math.hypot(w.x - curX, w.z - curZ);
      if (segLen >= remaining && segLen > 0.001) {
        const t = remaining / segLen;
        return {
          x: curX + (w.x - curX) * t,
          z: curZ + (w.z - curZ) * t,
        };
      }
      remaining -= segLen;
      curX = w.x;
      curZ = w.z;
    }
    const last = this.waypoints[this.waypoints.length - 1] || this.carPos;
    return { x: last.x, z: last.z };
  }

  _update(dt, elapsed) {
    for (const tl of this.trafficLights) {
      tl.userData.updateLight(elapsed);
    }
    for (const rc of this.railwayCrossings) {
      rc.userData?.updateCrossing?.(elapsed);
    }

    const prevIdx = this.currentIdx - 1;
    const prevMeta = prevIdx >= 0 ? this.questionMeta[prevIdx] : null;
    const playerClearedJunction = this._hasClearedJunction(prevMeta);

    for (const prop of this.animatedProps) {
      if (prop.type === 'orbit' && !prop.exited) {
        const shoulderOff = ROAD_WIDTH / 2 - 0.98;
        const exitTriggerAngle =
          prop.exitArm === 'west'
            ? -2.74
            : prop.exitArm === 'east'
              ? 0.38
              : prop.exitArm === 'south'
                ? 1.92
                : -1.16;
        if (prop.active && this.mode === 'driving') {
          let waitEarlierOrbit = false;
          if ((prop.orbitOrder ?? 0) > 0) {
            for (const other of this.animatedProps) {
              if (
                other !== prop &&
                other.type === 'orbit' &&
                other.questionIdx === prop.questionIdx &&
                (other.orbitOrder ?? 0) < prop.orbitOrder &&
                !other.exited
              ) {
                waitEarlierOrbit = true;
                break;
              }
            }
          }
          if (waitEarlierOrbit) {
            prop.angSpeed = 0;
            prop.mesh.userData?.setBraking?.(true);
            prop.mesh.userData?.setSteerAngle?.(0);
          } else {
            prop.mesh.userData?.setBraking?.(false);
            prop.angSpeed = THREE.MathUtils.damp(prop.angSpeed || 0, 1.32, 5.5, dt);
            if (!prop.exiting) {
              prop.angle -= dt * prop.angSpeed;
              prop.mesh.position.x = prop.cx + Math.cos(prop.angle) * prop.radius;
              prop.mesh.position.z = prop.cz + Math.sin(prop.angle) * prop.radius;
              prop.mesh.rotation.y = -prop.angle;
              prop.mesh.userData?.setSteerAngle?.(0.28);
              prop.mesh.userData?.spinWheels?.(dt * prop.radius * prop.angSpeed);

              if (prop.angle <= exitTriggerAngle + 0.38) {
                prop.mesh.userData?.setTurnSignal?.('right');
              }
              if (prop.angle <= exitTriggerAngle) {
                prop.exiting = true;
                prop.exitStartX = prop.mesh.position.x;
                prop.exitStartZ = prop.mesh.position.z;
                const parkOff = prop.exitParkOffset || 14.5;
                if (prop.exitArm === 'west') {
                  prop.exitCtrlX = -prop.plazaR - 1.5;
                  prop.exitCtrlZ = prop.rbZ - LANE_RIGHT_X;
                  prop.exitEndX = -prop.plazaR - parkOff;
                  prop.exitEndZ = prop.rbZ - shoulderOff;
                  prop.finalYaw = Math.PI / 2;
                } else if (prop.exitArm === 'east') {
                  prop.exitCtrlX = prop.plazaR + 1.5;
                  prop.exitCtrlZ = prop.rbZ + LANE_RIGHT_X;
                  prop.exitEndX = prop.plazaR + parkOff;
                  prop.exitEndZ = prop.rbZ + shoulderOff;
                  prop.finalYaw = -Math.PI / 2;
                } else if (prop.exitArm === 'south') {
                  prop.exitCtrlX = -LANE_RIGHT_X;
                  prop.exitCtrlZ = prop.rbZ + prop.plazaR + 1.5;
                  prop.exitEndX = -shoulderOff;
                  prop.exitEndZ = prop.rbZ + prop.plazaR + parkOff;
                  prop.finalYaw = Math.PI;
                } else {
                  prop.exitCtrlX = LANE_RIGHT_X;
                  prop.exitCtrlZ = prop.rbZ - prop.plazaR - 1.5;
                  prop.exitEndX = shoulderOff;
                  prop.exitEndZ = prop.rbZ - prop.plazaR - parkOff;
                  prop.finalYaw = 0;
                }
                prop.exitT = 0;
                prop.mesh.userData?.setTurnSignal?.('right');
              }
            } else {
              prop.exitT = Math.min(1, prop.exitT + dt * 0.76);
              const t = prop.exitT;
              const omt = 1 - t;
              const prevX = prop.mesh.position.x;
              const prevZ = prop.mesh.position.z;
              prop.mesh.position.x = omt * omt * prop.exitStartX + 2 * omt * t * prop.exitCtrlX + t * t * prop.exitEndX;
              prop.mesh.position.z = omt * omt * prop.exitStartZ + 2 * omt * t * prop.exitCtrlZ + t * t * prop.exitEndZ;
              const dx = prop.mesh.position.x - prevX;
              const dz = prop.mesh.position.z - prevZ;
              const stepD = Math.hypot(dx, dz);
              if (stepD > 0.001) {
                const targetYaw = Math.atan2(-dx, -dz);
                prop.mesh.rotation.y += normalizeAngleDiff(targetYaw, prop.mesh.rotation.y) * Math.min(1, 8 * dt);
                prop.mesh.userData?.spinWheels?.(stepD);
              }
              prop.mesh.userData?.setSteerAngle?.(prop.exitT < 0.85 ? -0.24 : 0);
              prop.mesh.userData?.setBraking?.(prop.exitT > 0.78);
              if (prop.exitT >= 0.94) {
                prop.mesh.userData?.setTurnSignal?.(null);
              }
              if (prop.exitT >= 1) {
                prop.exited = true;
                prop.active = false;
                prop.mesh.rotation.y = prop.finalYaw ?? 0;
                prop.mesh.userData?.setTurnSignal?.(null);
                prop.mesh.userData?.setBraking?.(true);
                prop.mesh.userData?.setSteerAngle?.(0);
              }
            }
          }
        } else if (prop.questionIdx === this.currentIdx && !prop.active) {
          // هنگام نزدیک شدن و طرح سوال، خودرو داخل حلقه میدان در حال حرکت است تا آماده عبور باشد
          if (prop.angle > prop.waitAngle) {
            const stepA = Math.min(prop.angle - prop.waitAngle, dt * (this.mode === 'driving' ? 0.55 : 0.85));
            prop.angle -= stepA;
            prop.mesh.position.x = prop.cx + Math.cos(prop.angle) * prop.radius;
            prop.mesh.position.z = prop.cz + Math.sin(prop.angle) * prop.radius;
            prop.mesh.rotation.y = -prop.angle;
            prop.mesh.userData?.setSteerAngle?.(0.28);
            prop.mesh.userData?.spinWheels?.(stepA * prop.radius);
          }
        }
        prop.mesh.userData?.updateLights?.(elapsed);
      } else if (prop.type === 'roundaboutEntry' && !prop.finished) {
        if (prop.active && this.mode === 'driving') {
          let waiting = false;
          for (const other of this.animatedProps) {
            if (
              other.type === 'orbit' &&
              other.questionIdx === prop.questionIdx &&
              !other.exited
            ) {
              waiting = true;
              break;
            }
          }
          if (!waiting && !prop.released) {
            if (prop.questionIdx < prevIdx || (prop.questionIdx === prevIdx && playerClearedJunction)) {
              prop.released = true;
            } else {
              waiting = true;
            }
          }
          if (waiting) {
            prop.mesh.userData?.setBraking?.(true);
            prop.mesh.userData?.setSteerAngle?.(0);
          } else {
            prop.mesh.userData?.setBraking?.(false);
            const pts = prop.points || [];
            let rem = 11.8 * dt;
            let movedDist = 0;
            let steerVal = 0;
            while (rem > 0.001 && prop.ptIdx < pts.length) {
              const pt = pts[prop.ptIdx];
              const dx = pt.x - prop.mesh.position.x;
              const dz = pt.z - prop.mesh.position.z;
              const dist = Math.hypot(dx, dz);
              if (dist > 0.01) {
                const targetYaw = Math.atan2(-dx, -dz);
                const yDiff = normalizeAngleDiff(targetYaw, prop.mesh.rotation.y);
                prop.mesh.rotation.y += yDiff * Math.min(1, 9.5 * dt);
                steerVal = THREE.MathUtils.clamp(yDiff * 1.9, -0.44, 0.44);
              }
              prop.mesh.userData?.setTurnSignal?.(pt.turnSignal || null);
              if (dist <= rem) {
                prop.mesh.position.x = pt.x;
                prop.mesh.position.z = pt.z;
                movedDist += dist;
                rem -= dist;
                prop.ptIdx += 1;
                if (pt.park || prop.ptIdx >= pts.length) {
                  prop.finished = true;
                  prop.active = false;
                  prop.mesh.userData?.setTurnSignal?.(null);
                  prop.mesh.userData?.setBraking?.(true);
                  prop.mesh.userData?.setSteerAngle?.(0);
                  break;
                }
              } else {
                prop.mesh.position.x += (dx / dist) * rem;
                prop.mesh.position.z += (dz / dist) * rem;
                movedDist += rem;
                rem = 0;
                if (pt.park && dist < 4.5) {
                  prop.mesh.userData?.setBraking?.(true);
                }
              }
            }
            if (!prop.finished) {
              prop.mesh.userData?.spinWheels?.(movedDist);
              prop.mesh.userData?.setSteerAngle?.(steerVal);
            }
          }
        }
        prop.mesh.userData?.updateLights?.(elapsed);
      }
    }

    this.brakePitch = THREE.MathUtils.damp(this.brakePitch, 0, 8.5, dt);
    const curSlope = this._sampleSlopeAt(this.playerCar.position.x, this.playerCar.position.z);
    this.playerCar.userData?.setPitch?.(this.brakePitch + curSlope.pitch);

    // حرکت و انیمیشن عابران پیاده روی خط‌کشی عابر (افقی و عمودی)
    for (const ped of this.pedestrianActors) {
      if (ped.cleared) {
        ped.mesh.userData?.updateWalk?.(elapsed, false);
        continue;
      }
      const dxDir = ped.dirX || 0;
      const dzDir = ped.dirZ || 0;
      if (ped.active && this.mode === 'driving') {
        ped.mesh.position.x += dxDir * dt * 3.3;
        ped.mesh.position.z += dzDir * dt * 3.3;
        ped.mesh.userData?.updateWalk?.(elapsed, true);
        const doneX = !dxDir || (dxDir < 0 ? ped.mesh.position.x <= ped.targetX : ped.mesh.position.x >= ped.targetX);
        const doneZ = !dzDir || (dzDir < 0 ? ped.mesh.position.z <= ped.targetZ : ped.mesh.position.z >= ped.targetZ);
        if (doneX && doneZ) {
          if (dxDir) ped.mesh.position.x = ped.targetX;
          if (dzDir) ped.mesh.position.z = ped.targetZ;
          ped.cleared = true;
          ped.mesh.userData?.updateWalk?.(elapsed, false);
        }
      } else if (ped.questionIdx === this.currentIdx) {
        // هنگام نزدیک‌شدن یا خواندن سؤال، عابران به‌آرامی روی خط‌کشی حرکت کنند تا ثابت نباشند
        let walking = false;
        if (dxDir) {
          const nextX = ped.mesh.position.x + dxDir * dt * 0.45;
          if ((dxDir < 0 && nextX > -3.0) || (dxDir > 0 && nextX < 3.0)) {
            ped.mesh.position.x = nextX;
            walking = true;
          }
        }
        if (dzDir) {
          const nextZ = ped.mesh.position.z + dzDir * dt * 0.45;
          if (nextZ > ped.targetZ + 3.2) {
            ped.mesh.position.z = nextZ;
            walking = true;
          }
        }
        ped.mesh.userData?.updateWalk?.(elapsed, walking);
      }
    }

    // جهت جلوی خودروی بازیکن در جهان برای تشخیص خودروهای پشت‌سر
    const playerFwdX = -Math.sin(this.carYaw);
    const playerFwdZ = -Math.cos(this.carYaw);

    const playerRightX = Math.cos(this.carYaw);
    const playerRightZ = -Math.sin(this.carYaw);

    const curWp = this.waypoints[this.wpIndex];

    for (let i = this.trafficActors.length - 1; i >= 0; i--) {
      const actor = this.trafficActors[i];
      if (actor.removed) continue;

      actor.mesh.getWorldPosition(_tmpActorWorld);
      const relX = _tmpActorWorld.x - this.playerCar.position.x;
      const relZ = _tmpActorWorld.z - this.playerCar.position.z;
      const distSq = relX * relX + relZ * relZ;
      const alongForward = relX * playerFwdX + relZ * playerFwdZ;
      const alongRight = relX * playerRightX + relZ * playerRightZ;

      // حذف خودکار خودروهای سبقت‌گرفته‌شده یا عبورکرده پس از خارج شدن از دید پشت خودرو
      if (actor.questionIdx < this.currentIdx && alongForward < -15 && distSq > 225) {
        this._removeTrafficActor(actor);
        continue;
      }

      if (actor.active && !actor.parked && this.mode === 'driving') {
        let actorSteer = 0;

        // رعایت نوبت موجی چندخودرویی در تقاطع (خودروی موج بعدی منتظر خروج کامل خودروهای موج قبلی می‌ماند)
        let waitingForTurn = false;
        if ((actor.actorWave ?? 0) > 0 && !actor.isTrain) {
          for (const other of this.trafficActors) {
            if (
              other !== actor &&
              !other.removed &&
              other.questionIdx === actor.questionIdx &&
              (other.actorWave ?? 0) < actor.actorWave &&
              !other.clearedJunction
            ) {
              waitingForTurn = true;
              break;
            }
          }
        }
        if (!waitingForTurn && actor.waitForPlayerToClear && !actor.releasedAfterPlayer) {
          if (actor.questionIdx < prevIdx || (actor.questionIdx === prevIdx && playerClearedJunction)) {
            actor.releasedAfterPlayer = true;
          } else {
            waitingForTurn = true;
          }
        }
        if (waitingForTurn) {
          actor.mesh.userData?.setBraking?.(true);
          actor.mesh.userData?.setSteerAngle?.(0);
          actor.mesh.userData?.updateLights?.(elapsed);
          continue;
        }
        actor.mesh.userData?.setBraking?.(false);

        if (actor.localPath) {
          let rem = (actor.speed ?? 10.8) * dt;
          let moved = 0;
          while (rem > 0.001 && actor.pathIdx < actor.localPath.length) {
            const pt = actor.localPath[actor.pathIdx];
            const dx = pt.x - actor.mesh.position.x;
            const dz = pt.z - actor.mesh.position.z;
            const dist = Math.hypot(dx, dz);
            if (dist > 0.01) {
              const targetYaw = Math.atan2(-dx, -dz);
              const yDiff = normalizeAngleDiff(targetYaw, actor.mesh.rotation.y);
              actor.mesh.rotation.y += yDiff * Math.min(1, 9.5 * dt);
              actorSteer = THREE.MathUtils.clamp(yDiff * 1.9, -0.44, 0.44);
            }
            actor.mesh.userData?.setTurnSignal?.(pt.turnSignal || null);
            if (dist <= rem) {
              actor.mesh.position.x = pt.x;
              actor.mesh.position.z = pt.z;
              moved += dist;
              rem -= dist;
              actor.pathIdx += 1;
              if (pt.park || actor.pathIdx >= actor.localPath.length) {
                actor.parked = true;
                actor.active = false;
                actor.clearedJunction = true;
                actorSteer = 0;
                actor.mesh.userData?.setTurnSignal?.(null);
                actor.mesh.userData?.setBraking?.(true);
                actor.mesh.userData?.setSteerAngle?.(0);
                break;
              }
            } else {
              actor.mesh.position.x += (dx / dist) * rem;
              actor.mesh.position.z += (dz / dist) * rem;
              moved += rem;
              rem = 0;
              if (pt.park && dist < 4.5) {
                actor.mesh.userData?.setBraking?.(true);
              }
            }
          }
          if (
            !actor.clearedJunction &&
            Math.max(Math.abs(actor.mesh.position.x), Math.abs(actor.mesh.position.z - actor.scenarioLocalZ)) >
              (actor.halfBox || 10) + 3.6
          ) {
            actor.clearedJunction = true;
          }
          actor.mesh.userData?.spinWheels?.(moved);
          actor.mesh.userData?.setSteerAngle?.(actorSteer);
          actor.mesh.userData?.updateLights?.(elapsed);
          continue;
        }

        // خودروی سبقت‌گیرنده از کنار بازیکن عبور کرده و پس از جلو افتادن به لاین راست می‌آید
        if (actor.isOvertaker) {
          if (actor.mesh.position.z <= actor.mergeStartZ && actor.mesh.position.z >= actor.mergeEndZ) {
            const span = Math.abs(actor.mergeStartZ - actor.mergeEndZ);
            const t = THREE.MathUtils.clamp((actor.mergeStartZ - actor.mesh.position.z) / span, 0, 1);
            const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
            actor.mesh.position.x = THREE.MathUtils.lerp(actor.mergeFromX, actor.mergeToX, ease);
            actor.mesh.rotation.y = -Math.sin(Math.PI * t) * 0.24;
            actorSteer = -Math.sin(Math.PI * t) * 0.28;
          } else if (actor.mesh.position.z < actor.mergeEndZ) {
            actor.mesh.position.x = actor.mergeToX;
            actor.mesh.rotation.y = 0;
            actor.mesh.userData?.setTurnSignal?.(null);
          }
        }

        let spd = actor.keepAhead ? Math.max(actor.speed || 22.0, this.speed + 5.0) : (actor.speed ?? 9.0);
        if (actor.gateLocalZ !== null && actor.gateLocalZ !== undefined && actor.slowSpeedAfterGate !== null) {
          spd = actor.mesh.position.z > actor.gateLocalZ - 5.0 ? (actor.speed ?? 11.5) : actor.slowSpeedAfterGate;
        }

        // اگر پس از عبور از تقاطع یا چراغ هر خودروی هم‌جهتی دقیقاً در مسیر جلوی ما قرار بگیرد، راهنمای راست زده و کنار بکشد
        const actorPose = this._extractWorldPose(actor.mesh);
        const aFwdX = -Math.sin(actorPose.yaw);
        const aFwdZ = -Math.cos(actorPose.yaw);
        const sameHeading = aFwdX * playerFwdX + aFwdZ * playerFwdZ > 0.65;
        const isCurrentHighwayTarget =
          actor.questionIdx === prevIdx && prevMeta?.scenarioType === 'highway' && !curWp?.isOvertake;

        if (
          !actor.isOncoming &&
          !actor.isTrain &&
          !actor.isOvertaker &&
          !actor.keepAhead &&
          !isCurrentHighwayTarget &&
          !actor.yieldPullAside &&
          sameHeading &&
          alongForward > 0.5 &&
          alongForward < 26.0 &&
          Math.abs(alongRight) < 1.95
        ) {
          actor.yieldPullAside = true;
          actor.yieldShiftDone = 0;
          actor.mesh.userData?.setTurnSignal?.('right');
        }

        if (actor.yieldPullAside) {
          const targetShift = 2.25;
          if (actor.yieldShiftDone < targetShift) {
            const deltaShift = Math.min(targetShift - actor.yieldShiftDone, dt * 2.5);
            actor.yieldShiftDone += deltaShift;
            const localRightX = -actor.dir.z;
            const localRightZ = actor.dir.x;
            actor.mesh.position.x += localRightX * deltaShift;
            actor.mesh.position.z += localRightZ * deltaShift;
            actorSteer = -0.26;
            spd = Math.min(spd, 4.5);
          } else {
            actor.parked = true;
            actor.active = false;
            actorSteer = 0;
            actor.mesh.userData?.setTurnSignal?.(null);
            actor.mesh.userData?.setBraking?.(true);
          }
        }

        // اگر خودرو پشت سر بازیکن است و نزدیک می‌شود، متوقف شود تا هرگز از روی خودروی بازیکن رد نشود
        const isBehindClose = !actor.isOvertaker && alongForward < -1.5 && distSq < 85;
        if (!isBehindClose && !actor.parked) {
          actor.mesh.position.addScaledVector(actor.dir, dt * spd);
          actor.mesh.userData?.spinWheels?.(dt * spd);
          if (actor.isTrain && actor.mesh.position.x < -(actor.halfBox || 10) - 4.0) {
            actor.clearedJunction = true;
          }
        }

        if (actor.slopeProfile) {
          const az = actor.mesh.position.z;
          actor.mesh.position.y = actor.slopeProfile.evalY(az);
          actor.mesh.userData?.setPitch?.(actor.slopeProfile.evalPitch(az) * (actor.isOncoming ? -1 : 1));
        }

        actor.mesh.userData?.setSteerAngle?.(actorSteer);
      }
      actor.mesh.userData?.updateLights?.(elapsed);
    }

    this.playerCar.userData?.updateLights?.(elapsed);

    if (this.mode === 'menu' || this.mode === 'results') {
      if (this.rainMesh) this.rainMesh.visible = false;
      if (this.snowMesh) this.snowMesh.visible = false;
      this.playerCar.userData?.setSteerAngle?.(0);
      const orbitA = elapsed * 0.18;
      _camGoalPos.set(
        this.carPos.x + Math.sin(orbitA) * 7.5,
        3.1 + curSlope.y,
        this.carPos.z + Math.cos(orbitA) * 7.5,
      );
      _camGoalLook.set(this.carPos.x, 1.1 + curSlope.y, this.carPos.z - 5);
      this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-3 * dt));
      _curLookAt.lerp(_camGoalLook, 1 - Math.exp(-4 * dt));
      this.camera.lookAt(_curLookAt);
      this._emitSignal(null);
      return;
    }

    if (this.mode === 'driving') {
      if (this.wpIndex >= this.waypoints.length) {
        this.mode = 'results';
        this.callbacks.onRouteFinished?.();
        return;
      }

      let blockingWait = false;
      for (const ped of this.pedestrianActors) {
        if (ped.questionIdx === prevIdx && ped.active && !ped.cleared) {
          blockingWait = true;
          break;
        }
      }
      if (!blockingWait) {
        for (const prop of this.animatedProps) {
          if (prop.type === 'orbit' && prop.questionIdx === prevIdx && !prop.exited) {
            blockingWait = true;
            break;
          }
        }
      }
      if (!blockingWait) {
        const pWave = prevMeta?.playerWave ?? 0;
        for (const actor of this.trafficActors) {
          if (actor.questionIdx !== prevIdx || !actor.active || actor.parked || actor.removed) continue;
          if (actor.isTrain && !actor.clearedJunction && actor.mesh.position.x > -14.0) {
            blockingWait = true;
            break;
          }
          if ((actor.actorWave ?? 0) < pWave && !actor.clearedJunction) {
            blockingWait = true;
            break;
          }
        }
      }

      const curMeta = this.questionMeta[this.currentIdx];
      let distToTrigger = 999;
      if (curMeta) {
        const trigWp = this.waypoints[curMeta.triggerWpIdx];
        distToTrigger = Math.hypot(trigWp.x - this.carPos.x, trigWp.z - this.carPos.z);
      }

      this._updateAtmosphere(dt, elapsed, curMeta, distToTrigger, prevMeta, playerClearedJunction);
      this._updateWeatherEffects(dt, elapsed, this.playerCar.position.x, curSlope.y, this.playerCar.position.z);

      if (curMeta?.hardBrake && distToTrigger < 9.5 && !curMeta.brakeTriggered) {
        this._startHardBrake(curMeta, this.playerCar.position.x, this.playerCar.position.z, this.carYaw);
      }

      const activeJunctionMeta = this._getActiveJunctionMeta(
        prevMeta,
        playerClearedJunction,
        curMeta,
        distToTrigger,
      );

      if (this.yieldWaitTimer > 0 || blockingWait) {
        if (this.yieldWaitTimer > 0) this.yieldWaitTimer -= dt;
        this.speed = THREE.MathUtils.damp(this.speed, 0, 10, dt);
        this.playerSteerAngle = THREE.MathUtils.damp(this.playerSteerAngle, 0, 8, dt);
        this.playerCar.userData?.setSteerAngle?.(this.playerSteerAngle);
        this.playerCar.userData.setBraking(true);
        this.callbacks.onSpeedChange?.(0);
        this._updateDrivingCamera(
          dt,
          this.playerCar.position.x,
          this.playerCar.position.y,
          this.playerCar.position.z,
          playerFwdX,
          playerFwdZ,
          activeJunctionMeta,
        );
        return;
      }

      const wp = this.waypoints[this.wpIndex];
      const dx = wp.x - this.carPos.x;
      const dz = wp.z - this.carPos.z;
      const distToWp = Math.hypot(dx, dz);

      const maxCruise = wp.isOvertake ? 20.5 : 32;
      const baseSpeed = (this.boostActive ? maxCruise : 17.5) * (wp.speedScale || 1);
      let desiredSpeed =
        distToTrigger < 12 ? Math.max(2.6, distToTrigger * 1.15) : baseSpeed;

      // در محدوده خط ممتد، دو خط ممتد یا پیش از عبور خودروی روبرو، پشت خودروی جلویی صبر کرده و فاصله را حفظ کنیم
      if (prevMeta?.aheadActor && !prevMeta.aheadActor.removed && prevMeta.overtakeGateLocalZ !== undefined) {
        const pl = worldToLocal(prevMeta.sx, prevMeta.sz, prevMeta.h, this.carPos.x, this.carPos.z);
        const aheadZ = prevMeta.aheadActor.mesh.position.z;
        const gap = pl.lz - aheadZ;
        const oncomingAhead =
          prevMeta.oncomingActor &&
          !prevMeta.oncomingActor.removed &&
          prevMeta.oncomingActor.mesh.position.z < pl.lz + 2.0;

        if (!wp.isOvertake && (pl.lz > prevMeta.overtakeGateLocalZ || oncomingAhead)) {
          const aheadSpd = prevMeta.aheadActor.speed ?? 11.5;
          if (gap < 12.0) {
            const safeCap = gap < 5.6 ? 0 : Math.max(0, aheadSpd - (12.0 - gap) * 2.4);
            desiredSpeed = Math.min(desiredSpeed, safeCap);
          }
          if (wp.isOvertakeStart && oncomingAhead) {
            desiredSpeed = Math.min(desiredSpeed, 3.0);
          }
        }
      }

      // جلوگیری کامل از رد شدن از روی هر خودرویی که هم‌مسیر در لاین جلوی ماست تا کنار برود
      for (const actor of this.trafficActors) {
        if (actor.removed || actor.parked || actor.isOncoming || actor.isTrain) continue;
        if (wp.isOvertake && actor === prevMeta?.aheadActor) continue;
        actor.mesh.getWorldPosition(_tmpVec);
        const rx = _tmpVec.x - this.playerCar.position.x;
        const rz = _tmpVec.z - this.playerCar.position.z;
        const fwd = rx * playerFwdX + rz * playerFwdZ;
        const side = Math.abs(rx * playerRightX + rz * playerRightZ);
        if (fwd > 0.4 && fwd < 8.5 && side < 1.80) {
          desiredSpeed = Math.min(desiredSpeed, fwd < 4.9 ? 0 : 4.2);
        }
      }
      for (const prop of this.animatedProps) {
        if (prop.type !== 'orbit' || prop.exited || !prop.exiting) continue;
        prop.mesh.getWorldPosition(_tmpVec);
        const rx = _tmpVec.x - this.playerCar.position.x;
        const rz = _tmpVec.z - this.playerCar.position.z;
        const fwd = rx * playerFwdX + rz * playerFwdZ;
        const side = Math.abs(rx * playerRightX + rz * playerRightZ);
        if (fwd > 0.4 && fwd < 8.5 && side < 1.80) {
          desiredSpeed = Math.min(desiredSpeed, fwd < 4.9 ? 0 : 4.2);
        }
      }

      const isSlowing = desiredSpeed < this.speed - 0.5;
      this.playerCar.userData.setBraking(isSlowing);
      this.speed = THREE.MathUtils.damp(this.speed, desiredSpeed, desiredSpeed <= 0.1 ? 10.0 : 4.5, dt);

      const step = Math.min(distToWp, this.speed * dt);
      let yawDiff = 0;
      if (distToWp > 0.01) {
        this.carPos.x += (dx / distToWp) * step;
        this.carPos.z += (dz / distToWp) * step;

        // نگاه به ۶.۵ متر جلوتر روی مسیر برای چرخش بسیار روان و طبیعی فرمان
        const lookPt = this._getLookAheadTarget(6.5);
        const ldx = lookPt.x - this.carPos.x;
        const ldz = lookPt.z - this.carPos.z;
        if (Math.hypot(ldx, ldz) > 0.25) {
          const targetYaw = Math.atan2(-ldx, -ldz);
          yawDiff = normalizeAngleDiff(targetYaw, this.carYaw);
          this.carYaw += yawDiff * (1 - Math.exp(-5.0 * dt));
        }
      }

      const rawSteer = THREE.MathUtils.clamp(yawDiff * 1.6 + this.steerInput * 0.28, -0.48, 0.48);
      this.playerSteerAngle = THREE.MathUtils.damp(this.playerSteerAngle, rawSteer, 11, dt);
      this.playerCar.userData?.setSteerAngle?.(this.playerSteerAngle);

      if (Math.abs(this.steerInput) > 0.01 && distToTrigger > 14 && (wp.speedScale ?? 1) >= 0.95) {
        const minLat = wp.noCrossCenter ? -0.6 : -4.2;
        this.manualLateral = THREE.MathUtils.clamp(
          this.manualLateral - this.steerInput * 3.8 * dt,
          minLat,
          1.4,
        );
      } else {
        this.manualLateral = THREE.MathUtils.damp(this.manualLateral, 0, 4.5, dt);
      }

      const rightX = Math.cos(this.carYaw);
      const rightZ = -Math.sin(this.carYaw);
      const windGust =
        this.activeEnv === 'storm' && this.speed > 4
          ? Math.sin(elapsed * 2.2) * 0.14 + Math.cos(elapsed * 3.7) * 0.08
          : 0;
      let renderX = this.carPos.x + rightX * (this.manualLateral + windGust);
      let renderZ = this.carPos.z + rightZ * (this.manualLateral + windGust);

      for (const obs of this.obstacleVehicles) {
        let ox = obs.x;
        let oz = obs.z;
        if (obs.mesh) {
          obs.mesh.getWorldPosition(_tmpVec);
          ox = _tmpVec.x;
          oz = _tmpVec.z;
        }
        const odx = renderX - ox;
        const odz = renderZ - oz;
        const fwdGap = odx * playerFwdX + odz * playerFwdZ;
        const latGap = odx * rightX + odz * rightZ;
        const minLat = obs.radius + 0.85;
        if (Math.abs(fwdGap) < 3.4 && Math.abs(latGap) < minLat) {
          const sign = latGap >= 0 ? 1 : -1;
          const latPush = minLat - Math.abs(latGap);
          renderX += rightX * sign * latPush;
          renderZ += rightZ * sign * latPush;
        }
      }

      const slope = this._sampleSlopeAt(renderX, renderZ);
      this.playerCar.position.set(renderX, slope.y, renderZ);
      this.playerCar.rotation.y = this.carYaw + this.steerInput * 0.08;
      this.playerCar.userData?.setPitch?.(this.brakePitch + slope.pitch);
      this.playerCar.userData?.spinWheels?.(step);

      if (curMeta?.activeSkid && !curMeta.brakeFinished) {
        this._updateActiveSkid(curMeta, renderX, renderZ, this.carYaw, dt);
      }

      const activeSignal =
        wp.turnSignal || (this.steerInput > 0.1 ? 'left' : this.steerInput < -0.1 ? 'right' : null);
      this.playerCar.userData.setTurnSignal(activeSignal);
      this._emitSignal(activeSignal);

      const fwdX = -Math.sin(this.carYaw);
      const fwdZ = -Math.cos(this.carYaw);
      this.groundMesh.position.set(renderX + fwdX * 40, -0.18, renderZ + fwdZ * 40);
      this.mountainsGroup.position.set(renderX, 0, renderZ);
      this.sunLight.position.set(renderX + 24, 38 + slope.y, renderZ + 22);
      this.sunLight.target.position.set(renderX + fwdX * 12, slope.y, renderZ + fwdZ * 12);

      this.callbacks.onSpeedChange?.(Math.round(this.speed * 3.6));

      this._updateDrivingCamera(dt, renderX, slope.y, renderZ, fwdX, fwdZ, activeJunctionMeta);

      if (distToWp <= 0.65) {
        if (wp.questionTriggerIdx !== null && wp.questionTriggerIdx === this.currentIdx) {
          if (curMeta) curMeta.brakeFinished = true;
          this.speed = 0;
          this.boostActive = false;
          this.mode = 'question';
          this.playerCar.userData.setBraking(true);
          this.callbacks.onSpeedChange?.(0);
          this.wpIndex += 1;
          this.callbacks.onReachQuestion?.(this.currentIdx);
          return;
        }
        this.wpIndex += 1;
        if (this.wpIndex >= this.waypoints.length) {
          this.mode = 'results';
          this.callbacks.onRouteFinished?.();
        }
      }
    } else if (this.mode === 'question' || this.mode === 'feedback') {
      this.speed = THREE.MathUtils.damp(this.speed, 0, 8, dt);
      this.playerSteerAngle = THREE.MathUtils.damp(this.playerSteerAngle, 0, 8, dt);
      this.playerCar.userData?.setSteerAngle?.(this.playerSteerAngle);

      const meta = this.questionMeta[this.currentIdx];
      const q = this.deck[this.currentIdx];
      if (!meta) return;

      const carY = this.playerCar.position.y;
      this._updateAtmosphere(dt, elapsed, meta, 0, null, true);
      this._updateWeatherEffects(dt, elapsed, this.playerCar.position.x, carY, this.playerCar.position.z);

      const { sx, sz, h, scenarioLocalZ } = meta;
      const fwdX = -Math.sin(h);
      const fwdZ = -Math.cos(h);

      if (q?.scenarioType === 'sign') {
        const camW = localToWorld(sx, sz, h, ROAD_WIDTH / 2 - 1.2, scenarioLocalZ + 11.0);
        const lookW = localToWorld(sx, sz, h, ROAD_WIDTH / 2 + 0.55, scenarioLocalZ + 4.5);
        _camGoalPos.set(camW.x, 2.65 + carY, camW.z);
        _camGoalLook.set(lookW.x, 1.85 + carY, lookW.z);
      } else if (q?.scenarioType === 'intersection' || q?.scenarioType === 'roundabout') {
        // نگاه به سمت بخش ورودی تقاطع باعث می‌شود کل تقاطع در نیمه بالایی صفحه (کاملاً بالای پنل سوال) دیده شود
        const camW = localToWorld(sx, sz, h, 0, scenarioLocalZ + 37.0);
        const lookW = localToWorld(sx, sz, h, 0, scenarioLocalZ + 12.0);
        _camGoalPos.set(camW.x, 29.5 + carY, camW.z);
        _camGoalLook.set(lookW.x, 0.2 + carY, lookW.z);
      } else if (q?.scenarioType === 'traffic_light') {
        const camW = localToWorld(sx, sz, h, LANE_RIGHT_X - 0.8, scenarioLocalZ + 16.5);
        const lookW = localToWorld(sx, sz, h, 1.2, scenarioLocalZ + 4.2);
        _camGoalPos.set(camW.x, 5.2 + carY, camW.z);
        _camGoalLook.set(lookW.x, 2.1 + carY, lookW.z);
      } else {
        _camGoalPos.set(
          this.playerCar.position.x - fwdX * 7.8,
          4.1 + carY,
          this.playerCar.position.z - fwdZ * 7.8,
        );
        const lookW = localToWorld(sx, sz, h, 0.5, scenarioLocalZ + 4.5);
        _camGoalLook.set(lookW.x, 1.15 + carY, lookW.z);
      }

      this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-5.5 * dt));
      _curLookAt.lerp(_camGoalLook, 1 - Math.exp(-5.5 * dt));
      this.camera.lookAt(_curLookAt);
    }
  }

  _updateWeatherEffects(dt, elapsed, cx, cy, cz) {
    if (!this.rainMesh || !this.snowMesh || !this._weatherDrops) return;

    const isRain = this.activeEnv === 'rain';
    const isStorm = this.activeEnv === 'storm';
    const isSnow = this.activeEnv === 'snow';

    this.rainMesh.visible = isRain || isStorm;
    this.snowMesh.visible = isSnow;

    if (isRain || isStorm) {
      this.rainMesh.position.set(cx, cy, cz);
      const posAttr = this.rainMesh.geometry.getAttribute('position');
      const arr = posAttr.array;
      const windX = isStorm ? -9.5 : -1.8;
      const fallY = isStorm ? 36 : 26;
      const lenX = isStorm ? -0.34 : -0.05;
      const lenY = isStorm ? 1.15 : 0.82;

      for (let i = 0; i < this._weatherDrops.length; i++) {
        const d = this._weatherDrops[i];
        d.y -= dt * fallY * (0.85 + (i % 5) * 0.08);
        d.x += dt * windX;
        if (d.y < 0) d.y += 22;
        if (d.x < -21) d.x += 42;
        if (d.x > 21) d.x -= 42;

        const idx = i * 6;
        arr[idx] = d.x;
        arr[idx + 1] = d.y;
        arr[idx + 2] = d.z;
        arr[idx + 3] = d.x + lenX;
        arr[idx + 4] = d.y + lenY;
        arr[idx + 5] = d.z;
      }
      posAttr.needsUpdate = true;
    }

    if (isSnow) {
      this.snowMesh.position.set(cx, cy, cz);
      const posAttr = this.snowMesh.geometry.getAttribute('position');
      const arr = posAttr.array;
      const count = arr.length / 3;
      for (let i = 0; i < count; i++) {
        const idx = i * 3;
        let x = arr[idx] + Math.sin(elapsed * 1.4 + i) * dt * 1.3;
        let y = arr[idx + 1] - dt * (3.1 + (i % 4) * 0.55);
        const z = arr[idx + 2];
        if (y < 0.2) y = 20;
        if (x < -21) x += 42;
        if (x > 21) x -= 42;
        arr[idx] = x;
        arr[idx + 1] = y;
        arr[idx + 2] = z;
      }
      posAttr.needsUpdate = true;
    }
  }

  _updateAtmosphere(dt, elapsed, curMeta, distToTrigger, prevMeta, playerClearedJunction) {
    let targetEnv = 'day';
    let focusMeta = null;

    if (this.mode === 'question' || this.mode === 'feedback') {
      focusMeta = curMeta;
    } else if (prevMeta && !playerClearedJunction) {
      focusMeta = prevMeta;
    } else if (curMeta && distToTrigger < 38) {
      focusMeta = curMeta;
    }

    if (focusMeta) {
      if (focusMeta.timeOfDay === 'night') targetEnv = 'night';
      else if (focusMeta.weather === 'fog') targetEnv = 'fog';
      else if (focusMeta.weather === 'snow') targetEnv = 'snow';
      else if (focusMeta.weather === 'storm') targetEnv = 'storm';
      else if (focusMeta.weather === 'rain') targetEnv = 'rain';
    }
    this.activeEnv = targetEnv;

    let inTunnel = false;
    const px = this.playerCar.position.x;
    const pz = this.playerCar.position.z;
    for (const tz of this.tunnelZones) {
      const pl = worldToLocal(tz.sx, tz.sz, tz.h, px, pz);
      if (Math.abs(pl.lx) < 12 && pl.lz >= tz.minZ && pl.lz <= tz.maxZ) {
        inTunnel = true;
        break;
      }
    }

    let targetSky = this.skyPalette.sky;
    let targetFog = this.skyPalette.fog;
    let targetFogNear = 55;
    let targetFogFar = 220;
    let targetSunInt = this.skyPalette.sunIntensity;
    let targetHemiInt = 0.75;
    let targetGroundHex = 0x4b7f52;
    let hlMode = 'off';

    if (targetEnv === 'night') {
      targetSky = 0x090f24;
      targetFog = 0x0f172a;
      targetFogNear = 36;
      targetFogFar = 140;
      targetSunInt = 0.22;
      targetHemiInt = 0.25;
      hlMode = 'high';
      if (focusMeta?.oncomingActor?.mesh) {
        focusMeta.oncomingActor.mesh.getWorldPosition(_tmpVec);
        const dOncoming = _tmpVec.distanceTo(this.playerCar.position);
        if (dOncoming < 48 || this.mode === 'question' || this.mode === 'feedback') {
          hlMode = 'low';
        }
      }
    } else if (targetEnv === 'fog') {
      targetSky = 0xcbd5e1;
      targetFog = 0xdbe4ee;
      targetFogNear = 10;
      targetFogFar = 52;
      targetSunInt = 0.55;
      targetHemiInt = 0.65;
      hlMode = 'fog';
    } else if (targetEnv === 'snow') {
      targetSky = 0xdbe6f2;
      targetFog = 0xe2ecf6;
      targetFogNear = 16;
      targetFogFar = 72;
      targetSunInt = 0.85;
      targetHemiInt = 0.85;
      targetGroundHex = 0xdde7f2;
      hlMode = 'low';
    } else if (targetEnv === 'storm') {
      const lightning = Math.pow(Math.max(0, Math.sin(elapsed * 1.45)), 32);
      targetSky = lightning > 0.25 ? 0x64748b : 0x334155;
      targetFog = lightning > 0.25 ? 0x94a3b8 : 0x475569;
      targetFogNear = 18;
      targetFogFar = 85;
      targetSunInt = 0.42 + lightning * 1.1;
      targetHemiInt = 0.42 + lightning * 0.9;
      hlMode = 'low';
    } else if (targetEnv === 'rain') {
      targetSky = 0x64748b;
      targetFog = 0x7c8ea3;
      targetFogNear = 28;
      targetFogFar = 115;
      targetSunInt = 0.72;
      targetHemiInt = 0.55;
      hlMode = 'low';
    }

    if (inTunnel && hlMode === 'off') {
      hlMode = 'low';
    }

    this.playerCar.userData?.setHeadlights?.(hlMode);

    const k = 1 - Math.exp(-3.2 * dt);
    this._envColor.setHex(targetSky);
    this._fogColor.setHex(targetFog);
    this._groundColor.setHex(targetGroundHex);
    this.scene.background.lerp(this._envColor, k);
    this.scene.fog.color.lerp(this._fogColor, k);
    this.groundMesh?.material?.color?.lerp(this._groundColor, k);
    this.scene.fog.near = THREE.MathUtils.lerp(this.scene.fog.near, targetFogNear, k);
    this.scene.fog.far = THREE.MathUtils.lerp(this.scene.fog.far, targetFogFar, k);
    this.sunLight.intensity = THREE.MathUtils.lerp(this.sunLight.intensity, targetSunInt, k);
    this.hemiLight.intensity = THREE.MathUtils.lerp(this.hemiLight.intensity, targetHemiInt, k);
  }

  _isJunctionScenario(scenarioType) {
    return scenarioType === 'intersection' || scenarioType === 'roundabout';
  }

  _hasClearedJunction(meta) {
    if (!meta) return true;
    const pl = worldToLocal(meta.sx, meta.sz, meta.h, this.carPos.x, this.carPos.z);
    if (meta.scenarioType === 'intersection') {
      if (meta.exitTurn === 'right') return pl.lx > meta.halfBox + 3.6;
      if (meta.exitTurn === 'left') return pl.lx < -meta.halfBox - 3.6;
      return pl.lz < meta.scenarioLocalZ - meta.halfBox - 3.6;
    }
    if (meta.scenarioType === 'roundabout') {
      return Math.hypot(pl.lx, pl.lz - meta.scenarioLocalZ) > 20.5;
    }
    return true;
  }

  _getActiveJunctionMeta(prevMeta, playerClearedJunction, curMeta, distToTrigger) {
    if (prevMeta && this._isJunctionScenario(prevMeta.scenarioType) && !playerClearedJunction) {
      return prevMeta;
    }
    if (curMeta && this._isJunctionScenario(curMeta.scenarioType) && distToTrigger < 15) {
      return curMeta;
    }
    return null;
  }

  _updateDrivingCamera(dt, renderX, renderY, renderZ, fwdX, fwdZ, junctionMeta) {
    if (junctionMeta) {
      const camW = localToWorld(
        junctionMeta.sx,
        junctionMeta.sz,
        junctionMeta.h,
        0,
        junctionMeta.scenarioLocalZ + 33.0,
      );
      const lookW = localToWorld(
        junctionMeta.sx,
        junctionMeta.sz,
        junctionMeta.h,
        0,
        junctionMeta.scenarioLocalZ + 4.0,
      );
      _camGoalPos.set(camW.x, 25.5, camW.z);
      _camGoalLook.set(lookW.x, 0.2, lookW.z);
    } else {
      _camGoalPos.set(renderX - fwdX * 8.2, 3.55 + renderY, renderZ - fwdZ * 8.2);
      _camGoalLook.set(renderX + fwdX * 14, 1.35 + renderY, renderZ + fwdZ * 14);
    }
    this.camera.position.lerp(_camGoalPos, 1 - Math.exp(-4.8 * dt));
    _curLookAt.lerp(_camGoalLook, 1 - Math.exp(-5.8 * dt));
    this.camera.lookAt(_curLookAt);
  }

  _extractWorldPose(obj) {
    const e = obj.matrixWorld.elements;
    return {
      x: e[12],
      z: e[14],
      yaw: Math.atan2(-e[2], e[0]),
    };
  }

  _draw2dCar(
    ctx,
    x,
    z,
    yaw,
    userData,
    elapsed,
    camX,
    camZ,
    camYaw,
    scale,
    cx,
    cy,
    isPlayer = false,
  ) {
    const dx = x - camX;
    const dz = z - camZ;
    const cosC = Math.cos(camYaw);
    const sinC = Math.sin(camYaw);
    const camRight = dx * cosC - dz * sinC;
    const camFwd = -dx * sinC - dz * cosC;
    const sx = cx + camRight * scale;
    const sy = cy - camFwd * scale;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(camYaw - yaw);

    if (userData?.isTrain) {
      const tw = 2.7 * scale;
      const tl = 13.0 * scale;

      // مخروط نور جلوی قطار
      const beamGrad = ctx.createLinearGradient(0, -tl * 0.5, 0, -tl * 0.5 - 12 * scale);
      beamGrad.addColorStop(0, 'rgba(254, 243, 199, 0.45)');
      beamGrad.addColorStop(1, 'rgba(254, 243, 199, 0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(-tw * 0.4, -tl * 0.5);
      ctx.lineTo(tw * 0.4, -tl * 0.5);
      ctx.lineTo(tw * 1.4, -tl * 0.5 - 12 * scale);
      ctx.lineTo(-tw * 1.4, -tl * 0.5 - 12 * scale);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      traceRoundedRect(ctx, -tw / 2, -tl / 2, tw, tl, 4);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-tw * 0.48, -tl * 0.44, tw * 0.96, tl * 0.14);
      ctx.fillRect(-tw * 0.48, tl * 0.3, tw * 0.96, tl * 0.14);

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-tw * 0.34, -tl * 0.48, tw * 0.68, tl * 0.08);
      ctx.restore();
      return;
    }

    if (userData?.isMotorcycle) {
      const mw = 0.78 * scale;
      const ml = 2.15 * scale;
      const hexColor = `#${((userData?.bodyColor ?? 0xdc2626) >>> 0).toString(16).padStart(6, '0')}`;
      const steer2d = -(userData?.steerAngle || 0);

      // سایه موتورسیکلت
      ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 1.5, mw * 0.56, ml * 0.54, 0, 0, Math.PI * 2);
      ctx.fill();

      // مخروط نور چراغ جلو موتور
      const hlMode = userData?.headlightMode;
      if (hlMode && hlMode !== 'off') {
        const len = (hlMode === 'high' ? 18 : 10) * scale;
        const grad = ctx.createLinearGradient(0, -ml * 0.45, 0, -ml * 0.45 - len);
        grad.addColorStop(0, 'rgba(254, 249, 195, 0.5)');
        grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-mw * 0.2, -ml * 0.45);
        ctx.lineTo(mw * 0.2, -ml * 0.45);
        ctx.lineTo(mw * 2.2, -ml * 0.45 - len);
        ctx.lineTo(-mw * 2.2, -ml * 0.45 - len);
        ctx.closePath();
        ctx.fill();
      }

      // چرخ عقب
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-0.12 * scale, ml * 0.18, 0.24 * scale, ml * 0.32);

      // چرخ جلو با قابلیت فرمان‌پذیری
      ctx.save();
      ctx.translate(0, -ml * 0.34);
      ctx.rotate(steer2d);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-0.11 * scale, -ml * 0.16, 0.22 * scale, ml * 0.30);
      ctx.restore();

      // بدنه و باک موتورسیکلت
      ctx.fillStyle = hexColor;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      traceRoundedRect(ctx, -mw * 0.28, -ml * 0.28, mw * 0.56, ml * 0.62, 3);
      ctx.fill();
      ctx.stroke();

      // فرمان موتورسیکلت
      ctx.save();
      ctx.translate(0, -ml * 0.22);
      ctx.rotate(steer2d);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = Math.max(2, 0.14 * scale);
      ctx.beginPath();
      ctx.moveTo(-mw * 0.56, 0);
      ctx.lineTo(mw * 0.56, 0);
      ctx.stroke();
      ctx.restore();

      // کلاه ایمنی و شانه‌های موتورسوار
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(0, ml * 0.04, mw * 0.46, mw * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, -ml * 0.02, mw * 0.30, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // چراغ جلو و خطر عقب
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-0.14 * scale, -ml * 0.47, 0.28 * scale, 2.5);
      ctx.fillStyle = userData?.isBraking ? '#ff2d2d' : '#991b1b';
      ctx.fillRect(-0.14 * scale, ml * 0.44, 0.28 * scale, 2.5);

      ctx.restore();
      return;
    }

    const w = 1.9 * scale;
    const h = 4.3 * scale;
    const hexColor = `#${((userData?.bodyColor ?? 0xe2e8f0) >>> 0).toString(16).padStart(6, '0')}`;
    const steer2d = -(userData?.steerAngle || 0);

    // هاله متمایزکننده نارنجی فقط در پیش‌نمایش بالای تقاطع‌ها (نه در حالت رانندگی دوبعدی)
    if (isPlayer) {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.28)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(w, h) * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // مخروط نور چراغ جلو (نور پایین، نور بالا و مه‌شکن)
    const hlMode = userData?.headlightMode;
    if (hlMode && hlMode !== 'off') {
      const len = (hlMode === 'high' ? 24 : 12) * scale;
      const spread = (hlMode === 'high' ? 4.4 : hlMode === 'fog' ? 4.2 : 2.9) * scale;
      const grad = ctx.createLinearGradient(0, -h * 0.5, 0, -h * 0.5 - len);
      grad.addColorStop(0, hlMode === 'fog' ? 'rgba(251, 191, 36, 0.5)' : 'rgba(254, 249, 195, 0.52)');
      grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.4, -h * 0.5);
      ctx.lineTo(w * 0.4, -h * 0.5);
      ctx.lineTo(spread, -h * 0.5 - len);
      ctx.lineTo(-spread, -h * 0.5 - len);
      ctx.closePath();
      ctx.fill();
    }

    // سایه خودرو
    ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
    ctx.beginPath();
    traceRoundedRect(ctx, -w * 0.56, -h * 0.52 + 2, w * 1.12, h * 1.04, 6);
    ctx.fill();

    // تایرهای جلو با چرخش فرمان و تایرهای عقب
    const tireW = 0.22 * scale;
    const tireL = 0.68 * scale;
    ctx.fillStyle = '#0f172a';
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(side * w * 0.47, -h * 0.31);
      ctx.rotate(steer2d);
      ctx.fillRect(-tireW / 2, -tireL / 2, tireW, tireL);
      ctx.restore();
      ctx.fillRect(side * w * 0.47 - tireW / 2, h * 0.31 - tireL / 2, tireW, tireL);
    }

    // بدنه
    ctx.fillStyle = hexColor;
    ctx.strokeStyle = isPlayer ? '#d97706' : '#0f172a';
    ctx.lineWidth = isPlayer ? 2 : 1.5;
    ctx.beginPath();
    traceRoundedRect(ctx, -w / 2, -h / 2, w, h, 5);
    ctx.fill();
    ctx.stroke();

    // نوار پلیس یا آمبولانس
    if (userData?.emergencyType === 'police') {
      ctx.fillStyle = '#0f5132';
      ctx.fillRect(-w * 0.48, -h * 0.18, w * 0.96, h * 0.36);
      ctx.fillRect(-w * 0.14, -h * 0.45, w * 0.28, h * 0.22);
    } else if (userData?.emergencyType === 'ambulance') {
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-w * 0.48, -h * 0.06, w * 0.96, h * 0.12);
      ctx.fillRect(-w * 0.08, -h * 0.42, w * 0.16, h * 0.18);
      ctx.fillRect(-w * 0.18, -h * 0.36, w * 0.36, h * 0.07);
    }

    // شیشه جلو و عقب
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    traceRoundedRect(ctx, -w * 0.38, -h * 0.28, w * 0.76, h * 0.54, 3);
    ctx.fill();

    // سقف
    ctx.fillStyle = hexColor;
    ctx.beginPath();
    traceRoundedRect(ctx, -w * 0.34, -h * 0.14, w * 0.68, h * 0.34, 2);
    ctx.fill();

    // علامت تاکسی یا چراغ گردان امدادی/پلیس
    if (userData?.isTaxi) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-w * 0.18, -h * 0.04, w * 0.36, h * 0.1);
    }
    if (userData?.isEmergency) {
      const phase = Math.floor(elapsed * 6) % 2 === 0;
      ctx.fillStyle = phase ? '#ff2424' : '#7f1d1d';
      ctx.fillRect(-w * 0.28, -h * 0.05, w * 0.26, h * 0.1);
      ctx.fillStyle = phase ? '#1e3a8a' : '#3b82f6';
      ctx.fillRect(w * 0.02, -h * 0.05, w * 0.26, h * 0.1);
    }

    // چراغ جلو
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-w * 0.38, -h * 0.51, w * 0.24, 3);
    ctx.fillRect(w * 0.14, -h * 0.51, w * 0.24, 3);

    // چراغ ترمز عقب
    ctx.fillStyle = userData?.isBraking ? '#ff2d2d' : '#991b1b';
    ctx.fillRect(-w * 0.38, h * 0.47, w * 0.24, 3.5);
    ctx.fillRect(w * 0.14, h * 0.47, w * 0.24, 3.5);

    // چراغ‌های راهنما
    const blinkOn = Math.floor(elapsed * 3.2) % 2 === 0;
    const sig = userData?.turnSignal;
    if (blinkOn && (sig === 'left' || sig === 'hazard')) {
      ctx.fillStyle = '#ffa500';
      ctx.beginPath();
      ctx.arc(-w * 0.45, -h * 0.44, 3.5, 0, Math.PI * 2);
      ctx.arc(-w * 0.45, h * 0.44, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (blinkOn && (sig === 'right' || sig === 'hazard')) {
      ctx.fillStyle = '#ffa500';
      ctx.beginPath();
      ctx.arc(w * 0.45, -h * 0.44, 3.5, 0, Math.PI * 2);
      ctx.arc(w * 0.45, h * 0.44, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _draw2dStaticWorld(ctx, camX, camZ, camYaw, scale, cx, cy, elapsed, maxRangeSq) {
    const toScreen = (wx, wz) => {
      const dx = wx - camX;
      const dz = wz - camZ;
      const cosC = Math.cos(camYaw);
      const sinC = Math.sin(camYaw);
      const camRight = dx * cosC - dz * sinC;
      const camFwd = -dx * sinC - dz * cosC;
      return { x: cx + camRight * scale, y: cy - camFwd * scale };
    };

    // ۱. کشیدن جاده‌ها، چهارراه‌ها، سه‌راهی و میادین
    for (const item of this.static2dRefs) {
      if (item.type !== 'road' && item.type !== 'square' && item.type !== 'roundabout' && item.type !== 'tTopCurb') continue;
      const pose = this._extractWorldPose(item.obj);
      const wPos =
        item.lx !== undefined ? localToWorld(pose.x, pose.z, pose.yaw, item.lx, item.lz) : pose;
      const dSq = (wPos.x - camX) ** 2 + (wPos.z - camZ) ** 2;
      if (dSq > maxRangeSq) continue;

      const sp = toScreen(wPos.x, wPos.z);
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(camYaw - pose.yaw - (item.rotY || 0));

      if (item.type === 'road') {
        const rw = item.width * scale;
        const rl = item.length * scale;
        if (item.roadStyle === 'highway') {
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(-rw / 2 - 0.65 * scale, -rl / 2, 0.25 * scale, rl);
          ctx.fillRect(rw / 2 + 0.4 * scale, -rl / 2, 0.25 * scale, rl);
        } else {
          ctx.fillStyle = '#94a3b8';
          ctx.fillRect(-rw / 2 - 1.5 * scale, -rl / 2, 1.5 * scale, rl);
          ctx.fillRect(rw / 2, -rl / 2, 1.5 * scale, rl);
        }
        ctx.fillStyle = '#2b313c';
        ctx.fillRect(-rw / 2, -rl / 2, rw, rl);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-rw / 2 + 0.35 * scale, -rl / 2, 0.22 * scale, rl);
        ctx.fillRect(rw / 2 - 0.57 * scale, -rl / 2, 0.22 * scale, rl);

        if (item.lanes >= 4) {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-0.25 * scale, -rl / 2, 0.16 * scale, rl);
          ctx.fillRect(0.09 * scale, -rl / 2, 0.16 * scale, rl);
          ctx.fillStyle = '#f1f5f9';
          for (let y = -rl / 2 + 1.5 * scale; y < rl / 2; y += 7.5 * scale) {
            ctx.fillRect(-rw * 0.25, y, 0.2 * scale, 4 * scale);
            ctx.fillRect(rw * 0.25, y, 0.2 * scale, 4 * scale);
          }
        } else if (item.lineType === 'one_way') {
          ctx.fillStyle = '#f8fafc';
          for (let y = -rl / 2 + 1.5 * scale; y < rl / 2; y += 7.5 * scale) {
            ctx.fillRect(-0.11 * scale, y, 0.22 * scale, 3.8 * scale);
          }
          ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
          for (const laneX of [-rw * 0.24, rw * 0.24]) {
            for (let y = -rl / 2 + 6 * scale; y < rl / 2 - 4 * scale; y += 18 * scale) {
              ctx.beginPath();
              ctx.moveTo(laneX, y - 1.3 * scale);
              ctx.lineTo(laneX - 0.7 * scale, y + 0.1 * scale);
              ctx.lineTo(laneX - 0.22 * scale, y + 0.1 * scale);
              ctx.lineTo(laneX - 0.22 * scale, y + 1.3 * scale);
              ctx.lineTo(laneX + 0.22 * scale, y + 1.3 * scale);
              ctx.lineTo(laneX + 0.22 * scale, y + 0.1 * scale);
              ctx.lineTo(laneX + 0.7 * scale, y + 0.1 * scale);
              ctx.closePath();
              ctx.fill();
            }
          }
        } else if (item.lineType === 'double_solid') {
          ctx.fillStyle = '#facc15';
          ctx.fillRect(-0.28 * scale, -rl / 2, 0.18 * scale, rl);
          ctx.fillRect(0.1 * scale, -rl / 2, 0.18 * scale, rl);
        } else if (item.lineType === 'solid') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-0.12 * scale, -rl / 2, 0.24 * scale, rl);
        } else if (item.lineType === 'solid_and_dashed') {
          ctx.fillStyle = '#f8fafc';
          ctx.fillRect(-0.3 * scale, -rl / 2, 0.2 * scale, rl);
          for (let y = -rl / 2 + 1.5 * scale; y < rl / 2; y += 7.5 * scale) {
            ctx.fillRect(0.1 * scale, y, 0.2 * scale, 4 * scale);
          }
        } else {
          ctx.fillStyle = '#f8fafc';
          for (let y = -rl / 2 + 1.5 * scale; y < rl / 2; y += 7.5 * scale) {
            ctx.fillRect(-0.12 * scale, y, 0.24 * scale, 4 * scale);
          }
        }

        if (item.slopeDir === 'up' || item.slopeDir === 'down') {
          const isUp = item.slopeDir === 'up';
          ctx.strokeStyle = isUp ? 'rgba(250, 204, 21, 0.72)' : 'rgba(56, 189, 248, 0.72)';
          ctx.lineWidth = Math.max(1.5, 0.22 * scale);
          for (let y = -rl * 0.34; y <= rl * 0.34; y += 14 * scale) {
            ctx.beginPath();
            ctx.moveTo(rw * 0.38 - 0.65 * scale, y + (isUp ? 0.55 : -0.55) * scale);
            ctx.lineTo(rw * 0.38, y + (isUp ? -0.45 : 0.45) * scale);
            ctx.lineTo(rw * 0.38 + 0.65 * scale, y + (isUp ? 0.55 : -0.55) * scale);
            ctx.stroke();
          }
        }
      } else if (item.type === 'square') {
        const s = item.size * scale;
        ctx.fillStyle = '#2b313c';
        ctx.fillRect(-s / 2, -s / 2, s, s);
      } else if (item.type === 'tTopCurb') {
        const tw = item.width * scale;
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-tw / 2, 0, tw, 0.25 * scale);
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-tw / 2 - 1.5 * scale, -1.6 * scale, tw + 3.0 * scale, 1.6 * scale);
      } else if (item.type === 'roundabout') {
        const R = item.plazaR * scale;
        const hw = (ROAD_WIDTH / 2) * scale;
        const arm = (item.armLen || 18.0) * scale;
        const fR = 4.5 * scale;
        const c1 = hw + fR;
        const c2 = Math.sqrt((R + fR) ** 2 - c1 ** 2);
        const alpha1 = Math.atan2(c1, c2);
        const alpha2 = Math.atan2(c2, c1);
        const rot = (x, y, ang) => [
          x * Math.cos(ang) - y * Math.sin(ang),
          x * Math.sin(ang) + y * Math.cos(ang),
        ];

        // ۱. جدول بتنی یکپارچه اطراف میدان
        const curbW = 1.6 * scale;
        const curbOutHw = hw + curbW;
        const curbOutR = R + curbW;
        const curbOutFR = fR - curbW;
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        for (let q = 0; q < 4; q++) {
          const qAng = q * (Math.PI / 2);
          const [sx, sy] = rot(arm, -curbOutHw, qAng);
          const [ex, ey] = rot(arm, curbOutHw, qAng);
          const [ix, iy] = rot(c2, curbOutHw, qAng);
          const [fc1x, fc1y] = rot(c2, c1, qAng);
          const [fc2x, fc2y] = rot(c1, c2, qAng);
          const [nx, ny] = rot(curbOutHw, arm, qAng);
          if (q === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.lineTo(ix, iy);
          ctx.arc(fc1x, fc1y, curbOutFR, qAng - Math.PI / 2, qAng - Math.PI + alpha1, true);
          ctx.arc(0, 0, curbOutR, qAng + alpha1, qAng + alpha2, false);
          ctx.arc(fc2x, fc2y, curbOutFR, qAng - Math.PI + alpha2, qAng - Math.PI, true);
          ctx.lineTo(nx, ny);
        }
        ctx.closePath();
        ctx.fill();

        // ۲. آسفالت یکپارچه میدان با انحناهای دهنه ورودی و خروجی
        ctx.fillStyle = '#2b313c';
        ctx.beginPath();
        for (let q = 0; q < 4; q++) {
          const qAng = q * (Math.PI / 2);
          const [sx, sy] = rot(arm, -hw, qAng);
          const [ex, ey] = rot(arm, hw, qAng);
          const [ix, iy] = rot(c2, hw, qAng);
          const [fc1x, fc1y] = rot(c2, c1, qAng);
          const [fc2x, fc2y] = rot(c1, c2, qAng);
          const [nx, ny] = rot(hw, arm, qAng);
          if (q === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
          ctx.lineTo(ex, ey);
          ctx.lineTo(ix, iy);
          ctx.arc(fc1x, fc1y, fR, qAng - Math.PI / 2, qAng - Math.PI + alpha1, true);
          ctx.arc(0, 0, R, qAng + alpha1, qAng + alpha2, false);
          ctx.arc(fc2x, fc2y, fR, qAng - Math.PI + alpha2, qAng - Math.PI, true);
          ctx.lineTo(nx, ny);
        }
        ctx.closePath();
        ctx.fill();

        // ۳. خط سفید حاشیه میدان
        const edgeOff = 0.49 * scale;
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = Math.max(1.2, 0.22 * scale);
        for (let q = 0; q < 4; q++) {
          const qAng = q * (Math.PI / 2);
          const [a1x, a1y] = rot(arm, hw - edgeOff, qAng);
          const [a2x, a2y] = rot(c2, hw - edgeOff, qAng);
          const [a3x, a3y] = rot(hw - edgeOff, arm, qAng);
          const [fc1x, fc1y] = rot(c2, c1, qAng);
          const [fc2x, fc2y] = rot(c1, c2, qAng);
          ctx.beginPath();
          ctx.moveTo(a1x, a1y);
          ctx.lineTo(a2x, a2y);
          ctx.arc(fc1x, fc1y, fR + edgeOff, qAng - Math.PI / 2, qAng - Math.PI + alpha1, true);
          ctx.arc(0, 0, R - edgeOff, qAng + alpha1, qAng + alpha2, false);
          ctx.arc(fc2x, fc2y, fR + edgeOff, qAng - Math.PI + alpha2, qAng - Math.PI, true);
          ctx.lineTo(a3x, a3y);
          ctx.stroke();
        }

        // ۴. خط‌کشی منقطع دایره‌ای داخل میدان
        ctx.save();
        ctx.setLineDash([1.6 * scale, 1.5 * scale]);
        ctx.beginPath();
        ctx.arc(0, 0, 10.16 * scale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // ۵. جزیره سبز وسط و المان مرکزی
        ctx.fillStyle = '#94a3b8';
        ctx.beginPath();
        ctx.arc(0, 0, (item.islandR + 0.22) * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#2d6a4f';
        ctx.beginPath();
        ctx.arc(0, 0, (item.islandR - 0.1) * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.beginPath();
        ctx.arc(0, 0, 1.05 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // ۱.۵ ریل قطار و رد ترمز روی آسفالت
    for (const item of this.static2dRefs) {
      if (item.type !== 'railway') continue;
      const pose = this._extractWorldPose(item.obj);
      const dSq = (pose.x - camX) ** 2 + (pose.z - camZ) ** 2;
      if (dSq > maxRangeSq) continue;
      const sp = toScreen(pose.x, pose.z);
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(camYaw - pose.yaw);
      const rw = item.width * scale;
      ctx.fillStyle = '#3f3b36';
      ctx.fillRect(-rw / 2, -1.6 * scale, rw, 3.2 * scale);
      ctx.fillStyle = '#5c4033';
      for (let x = -rw / 2 + 0.8 * scale; x < rw / 2; x += 1.2 * scale) {
        ctx.fillRect(x, -1.2 * scale, 0.36 * scale, 2.4 * scale);
      }
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-rw / 2, -0.82 * scale, rw, 0.16 * scale);
      ctx.fillRect(-rw / 2, 0.66 * scale, rw, 0.16 * scale);

      const phase = Math.floor(elapsed * 2.8) % 2 === 0;
      ctx.fillStyle = phase ? '#ff1e1e' : '#450a0a';
      ctx.beginPath();
      ctx.arc(ROAD_WIDTH * 0.58 * scale, 2.0 * scale, Math.max(2.5, 0.35 * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const skid of this.skidMarks2d) {
      const dSq = (skid.x - camX) ** 2 + (skid.z - camZ) ** 2;
      if (dSq > maxRangeSq) continue;
      const sp = toScreen(skid.x, skid.z);
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(camYaw - skid.yaw);
      ctx.fillStyle = 'rgba(10, 12, 16, 0.82)';
      // منطبق با جای چرخ‌های عقب خودرو (±0.90 متر)
      ctx.fillRect(-1.02 * scale, -(skid.length * scale) / 2, 0.24 * scale, skid.length * scale);
      ctx.fillRect(0.78 * scale, -(skid.length * scale) / 2, 0.24 * scale, skid.length * scale);
      ctx.restore();
    }

    // ۲. خطوط ایست، خط عابر پیاده، ساختمان‌ها، بیمارستان و درختان
    for (const item of this.static2dRefs) {
      if (
        item.type !== 'stopLine' &&
        item.type !== 'crosswalk' &&
        item.type !== 'tree' &&
        item.type !== 'building' &&
        item.type !== 'hospital'
      ) {
        continue;
      }
      const pose = this._extractWorldPose(item.obj);
      const wPos =
        item.lx !== undefined ? localToWorld(pose.x, pose.z, pose.yaw, item.lx, item.lz) : pose;
      const dSq = (wPos.x - camX) ** 2 + (wPos.z - camZ) ** 2;
      if (dSq > maxRangeSq) continue;

      const sp = toScreen(wPos.x, wPos.z);
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(camYaw - pose.yaw);

      if (item.type === 'stopLine') {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect((-item.width * scale) / 2, -0.25 * scale, item.width * scale, 0.5 * scale);
      } else if (item.type === 'crosswalk') {
        const cw = item.width * scale;
        const cl = item.length * scale;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-cw * 0.46, cl * 0.36, cw * 0.92, 0.35 * scale);
        for (let sx = -cw * 0.44; sx < cw * 0.42; sx += 1.45 * scale) {
          ctx.fillRect(sx, -cl * 0.4, 0.85 * scale, cl * 0.65);
        }
      } else if (item.type === 'tree') {
        ctx.fillStyle = '#2d6a4f';
        ctx.beginPath();
        ctx.arc(0, 0, item.radius * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#40916c';
        ctx.beginPath();
        ctx.arc(0.2 * scale, -0.2 * scale, item.radius * 0.68 * scale, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === 'building') {
        const bw = item.w * scale;
        const bd = item.d * scale;
        ctx.fillStyle = `#${(item.color >>> 0).toString(16).padStart(6, '0')}`;
        ctx.fillRect(-bw / 2, -bd / 2, bw, bd);
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.strokeRect(-bw / 2, -bd / 2, bw, bd);
      } else if (item.type === 'hospital') {
        const bw = item.w * scale;
        const bd = item.d * scale;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(-bw / 2, -bd / 2, bw, bd);
        ctx.strokeStyle = '#0f766e';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(-bw / 2, -bd / 2, bw, bd);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(-bw * 0.24, -bd * 0.08, bw * 0.48, bd * 0.16);
        ctx.fillRect(-bw * 0.08, -bd * 0.24, bw * 0.16, bd * 0.48);
      }
      ctx.restore();
    }

    // ۳. مثلث خطر، تابلوها، افسر راهنمایی و چراغ راهنمایی
    for (const item of this.static2dRefs) {
      if (
        item.type !== 'sign' &&
        item.type !== 'trafficLight' &&
        item.type !== 'triangle' &&
        item.type !== 'officer'
      ) {
        continue;
      }
      const pose = this._extractWorldPose(item.obj);
      const dSq = (pose.x - camX) ** 2 + (pose.z - camZ) ** 2;
      if (dSq > maxRangeSq) continue;

      const sp = toScreen(pose.x, pose.z);
      ctx.save();
      ctx.translate(sp.x, sp.y);

      if (item.type === 'triangle') {
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.moveTo(0, -0.7 * scale);
        ctx.lineTo(-0.65 * scale, 0.55 * scale);
        ctx.lineTo(0.65 * scale, 0.55 * scale);
        ctx.closePath();
        ctx.fill();
      } else if (item.type === 'officer') {
        const r = Math.max(4.5, 0.52 * scale);
        ctx.fillStyle = '#a3e635';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else if (item.type === 'sign') {
        const signCanvas = getSignCanvas(item.signKey);
        const size = Math.max(22, 2.0 * scale);
        ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.56, 0, Math.PI * 2);
        ctx.fill();
        if (signCanvas) {
          ctx.drawImage(signCanvas, -size / 2, -size / 2, size, size);
        }
      } else if (item.type === 'trafficLight') {
        const state = item.obj.userData?.state || 'red';
        const blinkOn = Math.floor(elapsed * 2.2) % 2 === 0;
        const rOn = state === 'red' || (state === 'flashing_red' && blinkOn);
        const yOn = state === 'yellow' || (state === 'flashing_yellow' && blinkOn);
        const gOn = state === 'green';

        const boxW = Math.max(12, 1.05 * scale);
        const boxH = boxW * 2.4;
        ctx.fillStyle = '#0b0f17';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        traceRoundedRect(ctx, -boxW / 2, -boxH / 2, boxW, boxH, 4);
        ctx.fill();
        ctx.stroke();

        const r = boxW * 0.28;
        ctx.fillStyle = rOn ? '#ff1e1e' : '#331111';
        ctx.beginPath();
        ctx.arc(0, -boxH * 0.28, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = yOn ? '#ffd000' : '#332808';
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = gOn ? '#10e848' : '#0a2b14';
        ctx.beginPath();
        ctx.arc(0, boxH * 0.28, r, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    // ۴.۲ تونل (دیواره، دهنه ورودی/خروجی و چراغ‌های سقفی تونل)
    for (const item of this.static2dRefs) {
      if (item.type !== 'tunnel') continue;
      const pose = this._extractWorldPose(item.obj);
      const dSq = (pose.x - camX) ** 2 + (pose.z - camZ) ** 2;
      if (dSq > maxRangeSq) continue;
      const sp = toScreen(pose.x, pose.z);
      const tw = item.width * scale;
      const tl = item.length * scale;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.rotate(camYaw - pose.yaw);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
      ctx.fillRect(-tw / 2, -tl / 2, tw, tl);
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = Math.max(2, 0.45 * scale);
      ctx.strokeRect(-tw / 2, -tl / 2, tw, tl);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-tw / 2, tl / 2 - 0.55 * scale, tw, 0.55 * scale);
      ctx.fillRect(-tw / 2, -tl / 2, tw, 0.55 * scale);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
      for (let y = -tl / 2 + 4 * scale; y < tl / 2 - 2 * scale; y += 8 * scale) {
        ctx.fillRect(-0.4 * scale, y, 0.8 * scale, 1.8 * scale);
      }
      ctx.restore();
    }

    // ۴. عابران پیاده
    for (const ped of this.pedestrianActors) {
      ped.mesh.getWorldPosition(_tmpActorWorld);
      const sp = toScreen(_tmpActorWorld.x, _tmpActorWorld.z);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, Math.max(3.5, 0.45 * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  _render2d(elapsed) {
    if (!this.ctx2d || !this.canvas2d) return;
    const ctx = this.ctx2d;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = this.canvas2d.width / dpr;
    const height = this.canvas2d.height / dpr;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // تعیین مرکز و زاویه دوربین متناسب با وضعیت آزمون
    let goalX = this.playerCar.position.x;
    let goalZ = this.playerCar.position.z;
    let goalYaw = this.carYaw;
    let goalScale = Math.max(10, Math.min(width, height) / 42);

    if (this.mode === 'menu' || this.mode === 'results') {
      goalX = LANE_RIGHT_X;
      goalZ = -10;
      goalYaw = 0;
      goalScale = Math.max(11, Math.min(width, height) / 36);
    } else if (this.mode === 'driving') {
      const prevIdx = this.currentIdx - 1;
      const prevMeta = prevIdx >= 0 ? this.questionMeta[prevIdx] : null;
      const curMeta = this.questionMeta[this.currentIdx];
      let distToTrigger = 999;
      if (curMeta) {
        const trigWp = this.waypoints[curMeta.triggerWpIdx];
        if (trigWp) {
          distToTrigger = Math.hypot(trigWp.x - this.carPos.x, trigWp.z - this.carPos.z);
        }
      }
      const junctionMeta = this._getActiveJunctionMeta(
        prevMeta,
        this._hasClearedJunction(prevMeta),
        curMeta,
        distToTrigger,
      );

      if (junctionMeta) {
        const fw = localToWorld(junctionMeta.sx, junctionMeta.sz, junctionMeta.h, 0, junctionMeta.scenarioLocalZ + 1.5);
        goalX = fw.x;
        goalZ = fw.z;
        goalYaw = junctionMeta.h;
        goalScale = Math.max(5.8, Math.min(width, height) / 68);
      } else {
        const fwdX = -Math.sin(this.carYaw);
        const fwdZ = -Math.cos(this.carYaw);
        goalX = this.playerCar.position.x + fwdX * 14;
        goalZ = this.playerCar.position.z + fwdZ * 14;
        goalYaw = this.carYaw;
        goalScale = Math.max(10, Math.min(width, height) / 44);
      }
    } else if (this.mode === 'question' || this.mode === 'feedback') {
      const meta = this.questionMeta[this.currentIdx];
      const q = this.deck[this.currentIdx];
      if (meta) {
        const isJunction = this._isJunctionScenario(q?.scenarioType);
        const focusLocalZ = isJunction ? meta.scenarioLocalZ + 2.5 : meta.scenarioLocalZ + 5.0;
        const fw = localToWorld(meta.sx, meta.sz, meta.h, 0, focusLocalZ);
        goalX = fw.x;
        goalZ = fw.z;
        goalYaw = meta.h;
        goalScale = isJunction
          ? Math.max(5.2, Math.min(width, height) / 72)
          : Math.max(9.5, Math.min(width, height) / 44);
      }
    }

    this.cam2dPos.x += (goalX - this.cam2dPos.x) * 0.16;
    this.cam2dPos.z += (goalZ - this.cam2dPos.z) * 0.16;
    this.cam2dYaw += normalizeAngleDiff(goalYaw, this.cam2dYaw) * 0.16;
    this.cam2dScale += (goalScale - this.cam2dScale) * 0.16;

    const camX = this.cam2dPos.x;
    const camZ = this.cam2dPos.z;
    const camYaw = this.cam2dYaw;
    const scale = this.cam2dScale;
    const cx = width * 0.5;
    const cy = this.mode === 'question' || this.mode === 'feedback' ? height * 0.27 : height * 0.56;

    // پس‌زمینه زمین متناسب با آب‌وهوا/زمان
    if (this.activeEnv === 'night') {
      ctx.fillStyle = '#0f172a';
    } else if (this.activeEnv === 'fog') {
      ctx.fillStyle = '#64748b';
    } else if (this.activeEnv === 'snow') {
      ctx.fillStyle = '#cbd8e6';
    } else if (this.activeEnv === 'storm') {
      ctx.fillStyle = '#1e293b';
    } else if (this.activeEnv === 'rain') {
      ctx.fillStyle = '#283546';
    } else {
      ctx.fillStyle = '#334136';
    }
    ctx.fillRect(0, 0, width, height);

    const maxRangeSq = 140 * 140;
    this._draw2dStaticWorld(ctx, camX, camZ, camYaw, scale, cx, cy, elapsed, maxRangeSq);

    // ۵. خودروهای ترافیک، پارک‌شده و میدان
    this.dynamicGroup.updateMatrixWorld(true);
    const drawnMeshes = new Set();

    for (const actor of this.trafficActors) {
      if (actor.removed) continue;
      drawnMeshes.add(actor.mesh);
      const pose = this._extractWorldPose(actor.mesh);
      const dSq = (pose.x - camX) ** 2 + (pose.z - camZ) ** 2;
      if (dSq > maxRangeSq) continue;
      this._draw2dCar(ctx, pose.x, pose.z, pose.yaw, actor.mesh.userData, elapsed, camX, camZ, camYaw, scale, cx, cy);
    }

    for (const obs of this.obstacleVehicles) {
      if (!obs.mesh || drawnMeshes.has(obs.mesh)) continue;
      drawnMeshes.add(obs.mesh);
      const pose = this._extractWorldPose(obs.mesh);
      const dSq = (pose.x - camX) ** 2 + (pose.z - camZ) ** 2;
      if (dSq > maxRangeSq) continue;
      this._draw2dCar(ctx, pose.x, pose.z, pose.yaw, obs.mesh.userData, elapsed, camX, camZ, camYaw, scale, cx, cy);
    }

    for (const prop of this.animatedProps) {
      if ((prop.type === 'orbit' || prop.type === 'roundaboutEntry') && prop.mesh && !drawnMeshes.has(prop.mesh)) {
        const pose = this._extractWorldPose(prop.mesh);
        const dSq = (pose.x - camX) ** 2 + (pose.z - camZ) ** 2;
        if (dSq > maxRangeSq) continue;
        this._draw2dCar(ctx, pose.x, pose.z, pose.yaw, prop.mesh.userData, elapsed, camX, camZ, camYaw, scale, cx, cy);
      }
    }

    // ۶. خودروی بازیکن (در حالت رانندگی دوبعدی بدون دایره نارنجی)
    this._draw2dCar(
      ctx,
      this.playerCar.position.x,
      this.playerCar.position.z,
      this.playerCar.rotation.y,
      this.playerCar.userData,
      elapsed,
      camX,
      camZ,
      camYaw,
      scale,
      cx,
      cy,
      false,
    );

    // لایه جوی و بارش برف/باران/طوفان برای نمای دوبعدی
    if (this.activeEnv === 'fog') {
      ctx.fillStyle = 'rgba(226, 232, 240, 0.34)';
      ctx.fillRect(0, 0, width, height);
    } else if (this.activeEnv === 'night') {
      ctx.fillStyle = 'rgba(9, 15, 36, 0.24)';
      ctx.fillRect(0, 0, width, height);
    } else if (this.activeEnv === 'rain' || this.activeEnv === 'storm') {
      const isStorm = this.activeEnv === 'storm';
      if (isStorm) {
        const flash = Math.pow(Math.max(0, Math.sin(elapsed * 1.45)), 32);
        if (flash > 0.15) {
          ctx.fillStyle = `rgba(226, 232, 240, ${(flash * 0.28).toFixed(2)})`;
          ctx.fillRect(0, 0, width, height);
        }
      }
      ctx.strokeStyle = isStorm ? 'rgba(186, 230, 253, 0.45)' : 'rgba(186, 230, 253, 0.34)';
      ctx.lineWidth = isStorm ? 1.5 : 1.1;
      const count = isStorm ? 95 : 55;
      const vx = isStorm ? -140 : -35;
      const vy = isStorm ? 420 : 280;
      const slantX = isStorm ? -10 : -3;
      const streakY = isStorm ? 22 : 14;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const px = ((i * 97.3 + elapsed * vx) % width + width) % width;
        const py = ((i * 61.7 + elapsed * vy) % height + height) % height;
        ctx.moveTo(px, py);
        ctx.lineTo(px + slantX, py + streakY);
      }
      ctx.stroke();
    } else if (this.activeEnv === 'snow') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
      for (let i = 0; i < 65; i++) {
        const px = ((i * 89.1 + Math.sin(elapsed + i) * 18) % width + width) % width;
        const py = ((i * 53.3 + elapsed * 48) % height + height) % height;
        ctx.beginPath();
        ctx.arc(px, py, 1.8 + (i % 3) * 0.7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /**
   * رندر پیش‌نمایش کوچک از نمای بالای تقاطع، میدان یا تقاطع چراغ‌دار
   */
  renderJunctionPreview(canvas, elapsed = 0) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const meta = this.questionMeta[this.currentIdx];
    const q = this.deck[this.currentIdx];
    if (!meta || !q) return;

    const size = canvas.width || 240;
    const cx = size * 0.5;
    const cy = size * 0.5;
    const isRoundabout = q.scenarioType === 'roundabout';
    const isTrafficLight = q.scenarioType === 'traffic_light';
    const scale = isRoundabout ? size / 44 : isTrafficLight ? size / 34 : size / 38;

    const focusLocalZ = isTrafficLight ? meta.scenarioLocalZ + 2.2 : meta.scenarioLocalZ + 1.2;
    const fw = localToWorld(meta.sx, meta.sz, meta.h, 0, focusLocalZ);
    const camX = fw.x;
    const camZ = fw.z;
    const camYaw = meta.h;

    ctx.save();
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#3b4a3e';
    ctx.fillRect(0, 0, size, size);

    this.dynamicGroup.updateMatrixWorld(true);
    this._draw2dStaticWorld(ctx, camX, camZ, camYaw, scale, cx, cy, elapsed, 85 * 85);

    const drawn = new Set();
    for (const actor of this.trafficActors) {
      if (actor.removed || actor.questionIdx !== this.currentIdx) continue;
      drawn.add(actor.mesh);
      const pose = this._extractWorldPose(actor.mesh);
      this._draw2dCar(ctx, pose.x, pose.z, pose.yaw, actor.mesh.userData, elapsed, camX, camZ, camYaw, scale, cx, cy);
    }

    for (const prop of this.animatedProps) {
      if (
        (prop.type === 'orbit' || prop.type === 'roundaboutEntry') &&
        prop.questionIdx === this.currentIdx &&
        prop.mesh &&
        !drawn.has(prop.mesh)
      ) {
        const pose = this._extractWorldPose(prop.mesh);
        this._draw2dCar(ctx, pose.x, pose.z, pose.yaw, prop.mesh.userData, elapsed, camX, camZ, camYaw, scale, cx, cy);
      }
    }

    // خودروی بازیکن با حلقه طلایی مشخص
    this._draw2dCar(
      ctx,
      this.playerCar.position.x,
      this.playerCar.position.z,
      this.playerCar.rotation.y,
      this.playerCar.userData,
      elapsed,
      camX,
      camZ,
      camYaw,
      scale,
      cx,
      cy,
      true,
    );

    ctx.restore();
  }

  _handleResize() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (this.camera) {
      this.camera.aspect = width / height;
      this.camera.updateProjectionMatrix();
    }
    if (this.is2dFallback && this.canvas2d) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas2d.width = Math.max(1, Math.floor(width * dpr));
      this.canvas2d.height = Math.max(1, Math.floor(height * dpr));
      return;
    }
    if (!this.renderer || !this.camera) return;
    this.renderer.setSize(width, height);
  }

  dispose() {
    this.disposed = true;
    this._stopLoop();
    window.removeEventListener('resize', this._onResize);
    this._clearDynamicWorld();
    this.renderer?.dispose();
    if (this.canvas2d) {
      this.canvas2d.remove();
      this.canvas2d = null;
      this.ctx2d = null;
    }
  }
}
