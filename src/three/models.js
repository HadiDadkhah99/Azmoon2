import * as THREE from 'three';
import {
  getBuildingFacadeTexture,
  getContactShadowTexture,
  getSignTexture,
} from './textures.js';

function markShared(obj) {
  obj.userData = obj.userData || {};
  obj.userData.shared = true;
  return obj;
}

const sharedMaterials = {
  rubber: markShared(new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.88, metalness: 0.05 })),
  wheelWell: markShared(new THREE.MeshStandardMaterial({ color: 0x090c12, roughness: 0.95, metalness: 0.02 })),
  rim: markShared(new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.9 })),
  darkRim: markShared(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.28, metalness: 0.82 })),
  chrome: markShared(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.95 })),
  darkTrim: markShared(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.68, metalness: 0.12 })),
  matteBlack: markShared(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82, metalness: 0.08 })),
  pole: markShared(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 })),
  concrete: markShared(new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92, metalness: 0.02 })),
  trunk: markShared(new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92, metalness: 0.0 })),
  trunkLight: markShared(new THREE.MeshStandardMaterial({ color: 0x7c6855, roughness: 0.88, metalness: 0.0 })),
  foliage1: markShared(new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.82, metalness: 0.0 })),
  foliage2: markShared(new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.78, metalness: 0.0 })),
  foliage3: markShared(new THREE.MeshStandardMaterial({ color: 0x52b788, roughness: 0.76, metalness: 0.0 })),
  cypressDark: markShared(new THREE.MeshStandardMaterial({ color: 0x1b4332, roughness: 0.84, metalness: 0.0 })),
  cypressMid: markShared(new THREE.MeshStandardMaterial({ color: 0x265c42, roughness: 0.8, metalness: 0.0 })),
  headlight: markShared(
    new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef3c7,
      emissiveIntensity: 1.3,
      roughness: 0.2,
    }),
  ),
};

const IRAN_CAR_MODELS = ['pride', 'peugeot405', 'samand', 'dena', 'quick'];
let nextCarModelIdx = 0;

function pickIranCarModel() {
  const m = IRAN_CAR_MODELS[nextCarModelIdx % IRAN_CAR_MODELS.length];
  nextCarModelIdx += 1;
  return m;
}

let lightBeamTex = null;
function getLightBeamTexture() {
  if (lightBeamTex) return lightBeamTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const rad = ctx.createRadialGradient(128, 250, 8, 128, 185, 225);
  rad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  rad.addColorStop(0.32, 'rgba(255, 252, 230, 0.52)');
  rad.addColorStop(0.72, 'rgba(255, 250, 220, 0.16)');
  rad.addColorStop(1, 'rgba(255, 250, 220, 0)');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.moveTo(108, 256);
  ctx.lineTo(148, 256);
  ctx.lineTo(246, 0);
  ctx.lineTo(10, 0);
  ctx.closePath();
  ctx.fill();
  lightBeamTex = new THREE.CanvasTexture(canvas);
  lightBeamTex.colorSpace = THREE.SRGBColorSpace;
  lightBeamTex.needsUpdate = true;
  return lightBeamTex;
}

let skidMarkTex = null;
function getSkidMarkTexture() {
  if (skidMarkTex) return skidMarkTex;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, 'rgba(15, 18, 24, 0.88)');
  grad.addColorStop(0.55, 'rgba(15, 18, 24, 0.78)');
  grad.addColorStop(0.88, 'rgba(15, 18, 24, 0.35)');
  grad.addColorStop(1, 'rgba(15, 18, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(1, 0, 8, 256);
  ctx.fillRect(55, 0, 8, 256);
  skidMarkTex = new THREE.CanvasTexture(canvas);
  skidMarkTex.needsUpdate = true;
  return skidMarkTex;
}

function addContactShadow(group, width, depth, opacity = 0.5) {
  const geo = new THREE.PlaneGeometry(width, depth);
  const mat = new THREE.MeshBasicMaterial({
    map: getContactShadowTexture(),
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const shadow = new THREE.Mesh(geo, mat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);
  return shadow;
}

const CAR_SPECS = {
  pride: {
    length: 4.02,
    width: 1.62,
    chassisY: 0.53,
    cabinY: 1.07,
    cabinZ: 0.14,
    roofY: 1.37,
    roofLen: 1.38,
    roofW: 1.34,
    wheelR: 0.31,
    wheelX: 0.78,
    wheelZ: 1.24,
    frontZ: -2.02,
    rearZ: 2.02,
    chassisPts: [
      [-1.98, 0.25],
      [1.98, 0.25],
      [2.02, 0.54],
      [1.82, 0.74],
      [1.08, 0.78],
      [-1.24, 0.8],
      [-1.92, 0.72],
      [-2.01, 0.48],
    ],
    cabinPts: [
      [-1.08, 0],
      [0.98, 0],
      [0.64, 0.52],
      [-0.76, 0.52],
    ],
    cabinDepth: 1.34,
    bumperColor: 'dark',
    alloyType: 'hubcap',
  },
  peugeot405: {
    length: 4.38,
    width: 1.74,
    chassisY: 0.55,
    cabinY: 1.1,
    cabinZ: 0.1,
    roofY: 1.39,
    roofLen: 1.46,
    roofW: 1.44,
    wheelR: 0.34,
    wheelX: 0.85,
    wheelZ: 1.36,
    frontZ: -2.2,
    rearZ: 2.2,
    chassisPts: [
      [-2.16, 0.26],
      [2.16, 0.26],
      [2.2, 0.57],
      [1.96, 0.77],
      [1.24, 0.82],
      [-1.34, 0.84],
      [-2.08, 0.75],
      [-2.19, 0.5],
    ],
    cabinPts: [
      [-1.18, 0],
      [1.06, 0],
      [0.64, 0.52],
      [-0.78, 0.52],
    ],
    cabinDepth: 1.44,
    bumperColor: 'body',
    alloyType: 'multi',
  },
  samand: {
    length: 4.46,
    width: 1.76,
    chassisY: 0.57,
    cabinY: 1.14,
    cabinZ: 0.1,
    roofY: 1.44,
    roofLen: 1.48,
    roofW: 1.46,
    wheelR: 0.34,
    wheelX: 0.86,
    wheelZ: 1.38,
    frontZ: -2.24,
    rearZ: 2.24,
    chassisPts: [
      [-2.2, 0.27],
      [2.2, 0.27],
      [2.24, 0.6],
      [1.98, 0.82],
      [1.26, 0.87],
      [-1.38, 0.88],
      [-2.12, 0.79],
      [-2.22, 0.52],
    ],
    cabinPts: [
      [-1.2, 0],
      [1.08, 0],
      [0.62, 0.54],
      [-0.78, 0.54],
    ],
    cabinDepth: 1.46,
    bumperColor: 'body',
    alloyType: 'star5',
  },
  dena: {
    length: 4.52,
    width: 1.76,
    chassisY: 0.57,
    cabinY: 1.14,
    cabinZ: 0.08,
    roofY: 1.43,
    roofLen: 1.48,
    roofW: 1.46,
    wheelR: 0.35,
    wheelX: 0.86,
    wheelZ: 1.39,
    frontZ: -2.26,
    rearZ: 2.26,
    chassisPts: [
      [-2.23, 0.26],
      [2.23, 0.26],
      [2.26, 0.62],
      [2.02, 0.84],
      [1.28, 0.88],
      [-1.38, 0.89],
      [-2.16, 0.76],
      [-2.25, 0.5],
    ],
    cabinPts: [
      [-1.22, 0],
      [1.14, 0],
      [0.6, 0.53],
      [-0.84, 0.53],
    ],
    cabinDepth: 1.46,
    bumperColor: 'body',
    alloyType: 'sport5',
  },
  quick: {
    length: 3.96,
    width: 1.74,
    chassisY: 0.57,
    cabinY: 1.16,
    cabinZ: 0.24,
    roofY: 1.47,
    roofLen: 1.62,
    roofW: 1.42,
    wheelR: 0.34,
    wheelX: 0.85,
    wheelZ: 1.24,
    frontZ: -2.0,
    rearZ: 2.0,
    chassisPts: [
      [-1.96, 0.28],
      [1.96, 0.28],
      [2.0, 0.78],
      [1.68, 0.9],
      [-1.24, 0.88],
      [-1.92, 0.76],
      [-1.99, 0.5],
    ],
    cabinPts: [
      [-1.12, 0],
      [1.46, 0],
      [1.26, 0.55],
      [-0.64, 0.55],
    ],
    cabinDepth: 1.42,
    bumperColor: 'dark',
    alloyType: 'sport5',
  },
  ambulance_van: {
    length: 4.86,
    width: 1.9,
    chassisY: 0.64,
    cabinY: 1.46,
    cabinZ: 0.26,
    roofY: 2.02,
    roofLen: 3.4,
    roofW: 1.78,
    wheelR: 0.37,
    wheelX: 0.92,
    wheelZ: 1.5,
    frontZ: -2.44,
    rearZ: 2.44,
    chassisPts: [
      [-2.4, 0.3],
      [2.4, 0.3],
      [2.44, 0.98],
      [2.4, 1.05],
      [-1.72, 1.05],
      [-2.34, 0.88],
      [-2.42, 0.55],
    ],
    cabinPts: [
      [-1.68, 0],
      [2.32, 0],
      [2.28, 0.98],
      [-1.12, 0.98],
    ],
    cabinDepth: 1.76,
    bumperColor: 'dark',
    alloyType: 'hubcap',
  },
};

function createWheelMesh(radius, width, alloyType, isSoftwareGl) {
  const wGroup = new THREE.Group();
  const segs = isSoftwareGl ? 16 : 22;

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, segs);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, sharedMaterials.rubber);
  wGroup.add(tire);

  // رینگ یا قالپاق متمایز با پره‌های قابل رویت هنگام چرخش چرخ
  const rimR = radius * 0.62;
  const rimMat = alloyType === 'sport5' ? sharedMaterials.darkRim : sharedMaterials.rim;
  const rimCore = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.95, rimR * 0.95, width + 0.012, 14).rotateZ(Math.PI / 2),
    sharedMaterials.matteBlack,
  );
  const rimOuter = new THREE.Mesh(
    new THREE.TorusGeometry(rimR * 0.86, 0.025, 6, 16).rotateY(Math.PI / 2),
    sharedMaterials.rim,
  );
  const rimOuterL = rimOuter.clone();
  rimOuterL.position.x = -width * 0.48;
  rimOuter.position.x = width * 0.48;
  wGroup.add(rimCore, rimOuter, rimOuterL);

  const spokeCount = alloyType === 'multi' ? 6 : 5;
  const spokeGeo = new THREE.BoxGeometry(width + 0.02, rimR * 1.72, 0.036);
  for (let i = 0; i < spokeCount; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i / spokeCount) * Math.PI;
    wGroup.add(spoke);
  }

  const centerCap = new THREE.Mesh(
    new THREE.CylinderGeometry(rimR * 0.28, rimR * 0.28, width + 0.028, 10).rotateZ(Math.PI / 2),
    sharedMaterials.chrome,
  );
  wGroup.add(centerCap);

  return wGroup;
}

/**
 * مدل سه‌بعدی خودروهای ایرانی (پراید، پژو ۴۰۵، سمند، دنا پلاس، کوییک و آمبولانس/پلیس)
 */
export function createCarModel({
  color = 0xf8fafc,
  isTaxi = false,
  isEmergency = false,
  emergencyType = null, // 'ambulance' | 'police' | null
  carModel = null, // 'pride' | 'peugeot405' | 'samand' | 'dena' | 'quick' | 'ambulance_van'
  isSoftwareGl = false,
  turnSignal = null, // 'left' | 'right' | 'hazard' | null
  headlights = 'off', // 'off' | 'low' | 'high' | 'fog'
} = {}) {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);
  const resolvedEmergType = isEmergency ? emergencyType || 'ambulance' : null;

  let resolvedModel = carModel;
  if (!resolvedModel) {
    if (resolvedEmergType === 'ambulance') resolvedModel = 'ambulance_van';
    else if (resolvedEmergType === 'police') resolvedModel = 'samand';
    else if (isTaxi) resolvedModel = Math.random() < 0.55 ? 'peugeot405' : 'samand';
    else resolvedModel = pickIranCarModel();
  }
  const spec = CAR_SPECS[resolvedModel] || CAR_SPECS.samand;

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.22,
    metalness: 0.35,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.72 : 0.86,
  });

  // ۱. شاسی اصلی با خط کمر خودروی انتخابی
  const chassisShape = new THREE.Shape();
  spec.chassisPts.forEach(([x, y], i) => {
    if (i === 0) chassisShape.moveTo(x, y);
    else chassisShape.lineTo(x, y);
  });
  chassisShape.closePath();

  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: spec.width,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  chassisGeo.center();
  chassisGeo.rotateY(Math.PI / 2);
  const chassis = new THREE.Mesh(chassisGeo, bodyMat);
  chassis.position.y = spec.chassisY;
  chassis.castShadow = !isSoftwareGl;
  chassis.receiveShadow = !isSoftwareGl;
  bodyPivot.add(chassis);

  // ۲. گلگیرهای داخلی تیره و دورگلگیر کراس در کوییک
  const wheelW = 0.24;
  const wheelPositions = [
    [-spec.wheelX, spec.wheelR, -spec.wheelZ, true],
    [spec.wheelX, spec.wheelR, -spec.wheelZ, true],
    [-spec.wheelX, spec.wheelR, spec.wheelZ, false],
    [spec.wheelX, spec.wheelR, spec.wheelZ, false],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const well = new THREE.Mesh(
      new THREE.CylinderGeometry(spec.wheelR + 0.07, spec.wheelR + 0.07, 0.28, 12).rotateZ(Math.PI / 2),
      sharedMaterials.wheelWell,
    );
    well.position.set(wx * 0.92, wy + 0.02, wz);
    bodyPivot.add(well);

    if (resolvedModel === 'quick') {
      const flare = new THREE.Mesh(
        new THREE.TorusGeometry(spec.wheelR + 0.08, 0.045, 6, 14, Math.PI).rotateY(Math.PI / 2),
        sharedMaterials.matteBlack,
      );
      flare.position.set(wx > 0 ? spec.width / 2 + 0.02 : -spec.width / 2 - 0.02, wy + 0.02, wz);
      bodyPivot.add(flare);
    }
  }

  // ۳. کابین شیشه‌ای + ستون‌ها و سقف
  const cabinShape = new THREE.Shape();
  spec.cabinPts.forEach(([x, y], i) => {
    if (i === 0) cabinShape.moveTo(x, y);
    else cabinShape.lineTo(x, y);
  });
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: spec.cabinDepth,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  cabinGeo.center();
  cabinGeo.rotateY(Math.PI / 2);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, spec.cabinY, spec.cabinZ);
  cabin.castShadow = !isSoftwareGl;
  bodyPivot.add(cabin);

  // سقف دو رنگ کوییک یا هم‌رنگ بدنه در سایر مدل‌ها
  const _bodyHsl = { h: 0, s: 0, l: 0 };
  new THREE.Color(color).getHSL(_bodyHsl);
  const isBrightBody = _bodyHsl.l > 0.48;
  const roofMat =
    resolvedModel === 'quick'
      ? new THREE.MeshPhysicalMaterial({
          color: isBrightBody ? 0x1e293b : 0xf8fafc,
          roughness: 0.24,
          metalness: 0.3,
          clearcoat: 0.85,
        })
      : bodyMat;

  const roof = new THREE.Mesh(new THREE.BoxGeometry(spec.roofW + 0.02, 0.065, spec.roofLen), roofMat);
  roof.position.set(0, spec.roofY, spec.cabinZ + (resolvedModel === 'quick' ? 0.08 : 0.04));
  bodyPivot.add(roof);

  // جزئیات سقفی اختصاصی (روف‌رک و اسپویلر کوییک، آنتن کوسه‌ای دنا و سمند)
  if (resolvedModel === 'quick') {
    [-0.56, 0.56].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 1.35), sharedMaterials.matteBlack);
      rail.position.set(rx, spec.roofY + 0.06, spec.cabinZ + 0.08);
      bodyPivot.add(rail);
    });
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(spec.roofW, 0.06, 0.22), roofMat);
    spoiler.position.set(0, spec.roofY + 0.02, spec.rearZ - 0.16);
    bodyPivot.add(spoiler);
  } else if (resolvedModel === 'dena' || resolvedModel === 'samand') {
    const fin = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.14, 4), sharedMaterials.darkTrim);
    fin.rotation.x = -0.35;
    fin.position.set(0, spec.roofY + 0.07, spec.cabinZ + spec.roofLen * 0.36);
    bodyPivot.add(fin);
  }

  // ۴. زه بغل درها و دستگیره‌ها (زه مشکی کلاسیک روی ۴۰۵ و پراید، کروم روی دنا)
  const trimMat =
    resolvedModel === 'dena'
      ? sharedMaterials.chrome
      : resolvedModel === 'peugeot405' || resolvedModel === 'pride' || resolvedModel === 'quick'
        ? sharedMaterials.matteBlack
        : bodyMat;
  [-spec.width / 2 - 0.03, spec.width / 2 + 0.03].forEach((sx) => {
    const strip = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.065, spec.length * 0.48),
      trimMat,
    );
    strip.position.set(sx, spec.chassisY + 0.03, 0.04);
    bodyPivot.add(strip);

    [-0.36, 0.42].forEach((hz) => {
      const handle = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.04, 0.15),
        resolvedModel === 'dena' ? sharedMaterials.chrome : sharedMaterials.matteBlack,
      );
      handle.position.set(sx, spec.chassisY + 0.21, hz);
      bodyPivot.add(handle);
    });
  });

  // ۵. سپرها و جلوپنجره اختصاصی هر مدل
  const bumperMat = spec.bumperColor === 'dark' ? sharedMaterials.matteBlack : bodyMat;
  const bumperW = spec.width + 0.08;
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(bumperW, 0.22, 0.16), bumperMat);
  frontBumper.position.set(0, 0.35, spec.frontZ);
  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(bumperW, 0.22, 0.16), bumperMat);
  rearBumper.position.set(0, 0.35, spec.rearZ);
  bodyPivot.add(frontBumper, rearBumper);

  // جلوپنجره متمایز بر اساس مدل خودرو
  const grilleY = resolvedModel === 'ambulance_van' ? 0.72 : 0.56;
  if (resolvedModel === 'dena') {
    const denaGrille = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.26, 0.07), sharedMaterials.matteBlack);
    denaGrille.position.set(0, grilleY - 0.03, spec.frontZ - 0.04);
    const denaRim = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.04, 0.08), sharedMaterials.chrome);
    denaRim.position.set(0, grilleY + 0.09, spec.frontZ - 0.04);
    bodyPivot.add(denaGrille, denaRim);
  } else if (resolvedModel === 'peugeot405') {
    const g405 = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.16, 0.06), sharedMaterials.matteBlack);
    g405.position.set(0, grilleY, spec.frontZ - 0.03);
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.07), sharedMaterials.chrome);
    badge.position.set(0, grilleY, spec.frontZ - 0.04);
    bodyPivot.add(g405, badge);
  } else if (resolvedModel === 'pride') {
    const gPride = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.15, 0.06), sharedMaterials.matteBlack);
    gPride.position.set(0, grilleY, spec.frontZ - 0.03);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.03, 0.07), sharedMaterials.chrome);
    bar.position.set(0, grilleY, spec.frontZ - 0.035);
    bodyPivot.add(gPride, bar);
  } else {
    const gStd = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.19, 0.06), sharedMaterials.chrome);
    gStd.position.set(0, grilleY, spec.frontZ - 0.03);
    const gIn = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.13, 0.07), sharedMaterials.matteBlack);
    gIn.position.set(0, grilleY, spec.frontZ - 0.035);
    bodyPivot.add(gStd, gIn);
  }

  // ۶. چراغ‌های جلو و عقب اختصاصی (چراغ کشیده دنا، باریک ۴۰۵، مستطیلی پراید)
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.25,
    roughness: 0.18,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
    roughness: 0.22,
    toneMapped: false,
  });

  const lampW = resolvedModel === 'dena' ? 0.38 : resolvedModel === 'pride' ? 0.3 : 0.34;
  const lampH = resolvedModel === 'dena' ? 0.11 : resolvedModel === 'pride' ? 0.16 : 0.13;
  const lampX = spec.width * 0.33;
  const lampY = resolvedModel === 'ambulance_van' ? 0.78 : 0.61;

  [-lampX, lampX].forEach((x) => {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(lampW, lampH, 0.08), hlMat);
    hl.position.set(x, lampY, spec.frontZ - 0.02);
    bodyPivot.add(hl);

    if (resolvedModel === 'dena') {
      const drl = new THREE.Mesh(
        new THREE.BoxGeometry(lampW + 0.04, 0.03, 0.09),
        new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
      );
      drl.position.set(x, lampY + 0.07, spec.frontZ - 0.025);
      bodyPivot.add(drl);
    }

    const tl = new THREE.Mesh(new THREE.BoxGeometry(lampW + 0.04, lampH + 0.02, 0.08), tailMat);
    tl.position.set(x, lampY + 0.02, spec.rearZ + 0.02);
    bodyPivot.add(tl);
  });

  // خط قرمز سرتاسری صندوق پژو ۴۰۵ یا نوار کروم صندوق سمند
  if (resolvedModel === 'peugeot405') {
    const rearGarnish = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.52, 0.1, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.25 }),
    );
    rearGarnish.position.set(0, lampY + 0.02, spec.rearZ + 0.015);
    bodyPivot.add(rearGarnish);
  } else if (resolvedModel === 'samand' || resolvedModel === 'dena') {
    const chromeTrunk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.035, 0.06), sharedMaterials.chrome);
    chromeTrunk.position.set(0, lampY + 0.04, spec.rearZ + 0.02);
    bodyPivot.add(chromeTrunk);
  }

  // ۷. مخروط‌های نور چراغ جلو روی آسفالت
  const beamMat = new THREE.MeshBasicMaterial({
    map: getLightBeamTexture(),
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const beamPlane = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 16.0), beamMat);
  beamPlane.rotation.x = -Math.PI / 2;
  beamPlane.position.set(0, 0.045, -10.2);
  beamPlane.visible = false;
  group.add(beamPlane);

  const fogBeamMat = new THREE.MeshBasicMaterial({
    map: getLightBeamTexture(),
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const fogBeamPlane = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 11.5), fogBeamMat);
  fogBeamPlane.rotation.x = -Math.PI / 2;
  fogBeamPlane.position.set(0, 0.05, -7.8);
  fogBeamPlane.visible = false;
  group.add(fogBeamPlane);

  // ۸. آینه‌های بغل
  const mirrorMat = resolvedModel === 'pride' ? sharedMaterials.matteBlack : bodyMat;
  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.11, 0.14);
  const mirrorX = spec.width / 2 + 0.1;
  [-mirrorX, mirrorX].forEach((x) => {
    const mirror = new THREE.Mesh(mirrorGeo, mirrorMat);
    mirror.position.set(x, spec.cabinY - 0.14, -0.56);
    bodyPivot.add(mirror);
  });

  // ۹. چراغ‌های راهنمای چپ و راست
  const leftBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0x452203,
    emissive: 0xffa500,
    emissiveIntensity: 0.0,
    roughness: 0.2,
    toneMapped: false,
  });
  const rightBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0x452203,
    emissive: 0xffa500,
    emissiveIntensity: 0.0,
    roughness: 0.2,
    toneMapped: false,
  });

  const cornerBlinkerGeo = new THREE.BoxGeometry(0.14, 0.14, 0.15);
  const sideBlinkerGeo = new THREE.BoxGeometry(0.08, 0.055, 0.12);
  const bCornerX = spec.width * 0.47;

  const lbFront = new THREE.Mesh(cornerBlinkerGeo, leftBlinkerMat);
  lbFront.position.set(-bCornerX, lampY, spec.frontZ);
  const lbRear = new THREE.Mesh(cornerBlinkerGeo, leftBlinkerMat);
  lbRear.position.set(-bCornerX, lampY + 0.02, spec.rearZ);
  const lbMirror = new THREE.Mesh(sideBlinkerGeo, leftBlinkerMat);
  lbMirror.position.set(-mirrorX - 0.06, spec.cabinY - 0.14, -0.56);

  const rbFront = new THREE.Mesh(cornerBlinkerGeo, rightBlinkerMat);
  rbFront.position.set(bCornerX, lampY, spec.frontZ);
  const rbRear = new THREE.Mesh(cornerBlinkerGeo, rightBlinkerMat);
  rbRear.position.set(bCornerX, lampY + 0.02, spec.rearZ);
  const rbMirror = new THREE.Mesh(sideBlinkerGeo, rightBlinkerMat);
  rbMirror.position.set(mirrorX + 0.06, spec.cabinY - 0.14, -0.56);

  bodyPivot.add(lbFront, lbRear, lbMirror, rbFront, rbRear, rbMirror);

  // ۱۰. چهار چرخ واقعی با رینگ پره‌دار و چرخش فرمان
  const wheels = [];
  const frontSteerPivots = [];
  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const wGroup = createWheelMesh(spec.wheelR, wheelW, spec.alloyType, isSoftwareGl);
    if (isFront) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wy, wz);
      steerPivot.add(wGroup);
      group.add(steerPivot);
      frontSteerPivots.push(steerPivot);
    } else {
      wGroup.position.set(wx, wy, wz);
      group.add(wGroup);
    }
    wheels.push(wGroup);
  }

  // ۱۱. تاکسی، پلیس راهنمایی و رانندگی، یا آمبولانس
  let emergencyLenses = null;
  if (isTaxi) {
    const taxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.56, 0.18, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.75,
        roughness: 0.3,
      }),
    );
    taxiSign.position.set(0, spec.roofY + 0.12, spec.cabinZ + 0.05);
    const taxiSideMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.35 });
    const taxiBelt = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.1, 0.11, spec.length * 0.54),
      taxiSideMat,
    );
    taxiBelt.position.set(0, spec.chassisY + 0.08, 0.02);
    bodyPivot.add(taxiSign, taxiBelt);
  }

  if (resolvedEmergType === 'police') {
    const policeStripeMat = new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.3, metalness: 0.25 });
    const doorBand = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.1, 0.36, 1.85),
      policeStripeMat,
    );
    doorBand.position.set(0, spec.chassisY + 0.04, 0.05);
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.04, 1.05), policeStripeMat);
    hoodStripe.position.set(0, 0.9, -1.5);
    bodyPivot.add(doorBand, hoodStripe);
  } else if (resolvedEmergType === 'ambulance') {
    const ambRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 });
    const sideBand = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.1, 0.24, 3.65),
      ambRedMat,
    );
    sideBand.position.set(0, 0.74, 0.15);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.16), ambRedMat);
    crossH.position.set(0, 1.08, -1.75);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.55), ambRedMat);
    crossV.position.set(0, 1.08, -1.75);
    const sideCrossV = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.12, 0.42, 0.14),
      ambRedMat,
    );
    sideCrossV.position.set(0, 1.45, 0.55);
    const sideCrossH = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width + 0.12, 0.14, 0.42),
      ambRedMat,
    );
    sideCrossH.position.set(0, 1.45, 0.55);
    bodyPivot.add(sideBand, crossH, crossV, sideCrossV, sideCrossH);
  }

  if (isEmergency) {
    const barY = spec.roofY + 0.08;
    const barZ = resolvedEmergType === 'ambulance' ? -0.55 : spec.cabinZ + 0.05;
    const barBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.08, 0.26),
      sharedMaterials.darkTrim,
    );
    barBase.position.set(0, barY, barZ);
    bodyPivot.add(barBase);

    const redBeaconMat = new THREE.MeshStandardMaterial({
      color: 0xff1a1a,
      emissive: 0xff1a1a,
      emissiveIntensity: 1.2,
      roughness: 0.15,
      toneMapped: false,
    });
    const blueBeaconMat = new THREE.MeshStandardMaterial({
      color: 0x2563eb,
      emissive: 0x3b82f6,
      emissiveIntensity: 1.2,
      roughness: 0.15,
      toneMapped: false,
    });
    const leftBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.22), redBeaconMat);
    leftBeacon.position.set(-0.3, barY + 0.08, barZ);
    const rightBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.13, 0.22), blueBeaconMat);
    rightBeacon.position.set(0.3, barY + 0.08, barZ);
    bodyPivot.add(leftBeacon, rightBeacon);
    emergencyLenses = { redBeaconMat, blueBeaconMat };
  }

  addContactShadow(group, spec.width + 0.65, spec.length + 0.55, 0.52);

  const applyHeadlights = (mode) => {
    const m = mode || 'off';
    beamPlane.visible = m !== 'off';
    fogBeamPlane.visible = m === 'fog';
    if (m === 'high') {
      beamPlane.scale.set(1.45, 2.05, 1);
      beamPlane.position.z = -18.5;
      beamMat.color.setHex(0xffffff);
      beamMat.opacity = 0.44;
      hlMat.emissiveIntensity = 2.6;
    } else if (m === 'low') {
      beamPlane.scale.set(1.0, 1.0, 1);
      beamPlane.position.z = -10.2;
      beamMat.color.setHex(0xfef3c7);
      beamMat.opacity = 0.28;
      hlMat.emissiveIntensity = 1.7;
    } else if (m === 'fog') {
      beamPlane.scale.set(0.95, 0.9, 1);
      beamPlane.position.z = -9.4;
      beamMat.color.setHex(0xfef3c7);
      beamMat.opacity = 0.24;
      fogBeamMat.opacity = 0.36;
      hlMat.emissiveIntensity = 1.8;
    } else {
      beamMat.opacity = 0;
      fogBeamMat.opacity = 0;
      hlMat.emissiveIntensity = 1.1;
    }
  };
  applyHeadlights(headlights);

  group.userData = {
    wheels,
    frontSteerPivots,
    emergencyLenses,
    turnSignal,
    bodyColor: color,
    carModel: resolvedModel,
    isTaxi,
    isEmergency,
    emergencyType: resolvedEmergType,
    isBraking: false,
    steerAngle: 0,
    headlightMode: headlights,
    setTurnSignal(sig) {
      this.turnSignal = sig;
    },
    setBraking(braking) {
      this.isBraking = !!braking;
      tailMat.emissiveIntensity = braking ? 2.2 : 0.75;
    },
    setHeadlights(mode) {
      if (this.headlightMode === mode) return;
      this.headlightMode = mode;
      applyHeadlights(mode);
    },
    setPitch(pitchRad) {
      bodyPivot.rotation.x = pitchRad;
    },
    setSteerAngle(rad) {
      const clamped = Math.max(-0.55, Math.min(0.55, rad || 0));
      this.steerAngle = clamped;
      for (const p of frontSteerPivots) {
        p.rotation.y = clamped;
      }
    },
    updateLights(elapsed) {
      const blinkOn = Math.floor(elapsed * 3.2) % 2 === 0;
      const showLeft = this.turnSignal === 'left' || this.turnSignal === 'hazard';
      const showRight = this.turnSignal === 'right' || this.turnSignal === 'hazard';

      leftBlinkerMat.color.setHex(showLeft && blinkOn ? 0xffb300 : 0x452203);
      leftBlinkerMat.emissiveIntensity = showLeft && blinkOn ? 1.4 : 0.0;

      rightBlinkerMat.color.setHex(showRight && blinkOn ? 0xffb300 : 0x452203);
      rightBlinkerMat.emissiveIntensity = showRight && blinkOn ? 1.4 : 0.0;

      if (emergencyLenses) {
        const phase = Math.floor(elapsed * 6) % 2 === 0;
        emergencyLenses.redBeaconMat.emissiveIntensity = phase ? 1.6 : 0.1;
        emergencyLenses.blueBeaconMat.emissiveIntensity = phase ? 0.1 : 1.6;
      }
    },
    spinWheels(dist) {
      const angle = dist / spec.wheelR;
      for (const w of wheels) w.rotation.x -= angle;
    },
  };

  return group;
}

function normalizeShapeUVs(geo) {
  geo.computeBoundingBox();
  const min = geo.boundingBox.min;
  const max = geo.boundingBox.max;
  const spanX = max.x - min.x || 1;
  const spanY = max.y - min.y || 1;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv.setXY(i, (x - min.x) / spanX, (y - min.y) / spanY);
  }
  uv.needsUpdate = true;
}

function createSignPlateShape(shapeType) {
  const s = new THREE.Shape();
  const r = 0.72;

  if (shapeType === 'octagon') {
    for (let i = 0; i < 8; i++) {
      const a = Math.PI / 8 + (i * Math.PI) / 4;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) s.moveTo(x, y);
      else s.lineTo(x, y);
    }
    s.closePath();
  } else if (shapeType === 'triangle') {
    s.moveTo(0, r * 1.05);
    s.lineTo(-r * 1.05, -r * 0.85);
    s.lineTo(r * 1.05, -r * 0.85);
    s.closePath();
  } else if (shapeType === 'inverted_triangle') {
    s.moveTo(0, -r * 1.05);
    s.lineTo(-r * 1.05, r * 0.85);
    s.lineTo(r * 1.05, r * 0.85);
    s.closePath();
  } else if (shapeType === 'rect') {
    s.moveTo(-r * 0.92, -r * 0.92);
    s.lineTo(r * 0.92, -r * 0.92);
    s.lineTo(r * 0.92, r * 0.92);
    s.lineTo(-r * 0.92, r * 0.92);
    s.closePath();
  } else if (shapeType === 'diamond') {
    const dr = r * 1.08;
    s.moveTo(0, dr);
    s.lineTo(-dr, 0);
    s.lineTo(0, -dr);
    s.lineTo(dr, 0);
    s.closePath();
  } else {
    s.absarc(0, 0, r, 0, Math.PI * 2, false);
  }
  return s;
}

/**
 * تابلوی راهنمایی سه‌بعدی با میله پشت صفحه (هرگز روی صفحه تابلو نمی‌افتد)
 */
export function createSignPostModel(signKey, shapeType = 'circle', isSoftwareGl = false) {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, 0.22, 12),
    sharedMaterials.concrete,
  );
  base.position.set(0, 0.11, -0.09);
  group.add(base);

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 2.85, 12),
    sharedMaterials.pole,
  );
  pole.position.set(0, 1.48, -0.09);
  pole.castShadow = !isSoftwareGl;
  group.add(pole);

  const clamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.36, 0.08),
    sharedMaterials.darkTrim,
  );
  clamp.position.set(0, 2.85, -0.04);
  group.add(clamp);

  const plateShape = createSignPlateShape(shapeType);
  const backGeo = new THREE.ExtrudeGeometry(plateShape, {
    depth: 0.035,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 1,
  });
  const backMesh = new THREE.Mesh(backGeo, sharedMaterials.pole);
  backMesh.position.set(0, 2.9, 0.0);
  backMesh.castShadow = !isSoftwareGl;
  group.add(backMesh);

  const faceGeo = new THREE.ShapeGeometry(plateShape, 24);
  normalizeShapeUVs(faceGeo);
  const faceMat = new THREE.MeshStandardMaterial({
    map: getSignTexture(signKey),
    roughness: 0.38,
    metalness: 0.02,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const faceMesh = new THREE.Mesh(faceGeo, faceMat);
  faceMesh.position.set(0, 2.9, 0.056);
  group.add(faceMesh);

  addContactShadow(group, 0.9, 0.9, 0.38);
  return group;
}

/**
 * چراغ راهنمایی سه‌رنگ سه‌بعدی با رنگ‌های خالص قرمز، زرد و سبز
 */
export function createTrafficLightModel(initialState = 'red', isSoftwareGl = false) {
  const group = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.22, 0.28, 0.24, 12),
    sharedMaterials.concrete,
  );
  base.position.y = 0.12;
  group.add(base);

  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.11, 5.2, 12),
    sharedMaterials.pole,
  );
  mast.position.y = 2.7;
  mast.castShadow = !isSoftwareGl;
  group.add(mast);

  const arm = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.075, 4.4, 10),
    sharedMaterials.pole,
  );
  arm.rotation.z = Math.PI / 2;
  arm.position.set(-2.1, 5.05, 0);
  group.add(arm);

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f17,
    roughness: 0.75,
    metalness: 0.2,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.88, 0.48), housingMat);
  box.position.set(-3.4, 4.75, 0);
  box.castShadow = !isSoftwareGl;
  group.add(box);

  const lensGeo = new THREE.CircleGeometry(0.22, 24);
  const redMat = new THREE.MeshBasicMaterial({ color: 0x2b0a0a, toneMapped: false });
  const yellowMat = new THREE.MeshBasicMaterial({ color: 0x2b1d04, toneMapped: false });
  const greenMat = new THREE.MeshBasicMaterial({ color: 0x072612, toneMapped: false });

  const redLens = new THREE.Mesh(lensGeo, redMat);
  redLens.position.set(-3.4, 5.32, 0.25);
  const yellowLens = new THREE.Mesh(lensGeo, yellowMat);
  yellowLens.position.set(-3.4, 4.75, 0.25);
  const greenLens = new THREE.Mesh(lensGeo, greenMat);
  greenLens.position.set(-3.4, 4.18, 0.25);
  group.add(redLens, yellowLens, greenLens);

  const visorGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.28, 16, 1, true, 0, Math.PI);
  visorGeo.rotateZ(Math.PI / 2);
  visorGeo.rotateY(Math.PI / 2);
  [5.35, 4.78, 4.21].forEach((vy) => {
    const visor = new THREE.Mesh(visorGeo, housingMat);
    visor.position.set(-3.4, vy, 0.3);
    group.add(visor);
  });

  group.userData = {
    state: initialState,
    updateLight(timeSec) {
      const blinkOn = Math.floor(timeSec * 2.2) % 2 === 0;
      const redActive = this.state === 'red' || (this.state === 'flashing_red' && blinkOn);
      const yellowActive = this.state === 'yellow' || (this.state === 'flashing_yellow' && blinkOn);
      const greenActive = this.state === 'green';

      redMat.color.setHex(redActive ? 0xff1e1e : 0x260909);
      yellowMat.color.setHex(yellowActive ? 0xffd000 : 0x261a05);
      greenMat.color.setHex(greenActive ? 0x10e848 : 0x072410);
    },
  };
  group.userData.updateLight(0);

  return group;
}

export function createPedestrianModel(shirtColor = 0x38bdf8) {
  const group = new THREE.Group();
  const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.7 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });

  const legGeo = new THREE.CapsuleGeometry(0.075, 0.48, 4, 8);
  const leftHip = new THREE.Group();
  leftHip.position.set(-0.1, 0.68, 0);
  const leftLeg = new THREE.Mesh(legGeo, pantsMat);
  leftLeg.position.y = -0.32;
  leftHip.add(leftLeg);

  const rightHip = new THREE.Group();
  rightHip.position.set(0.1, 0.68, 0);
  const rightLeg = new THREE.Mesh(legGeo, pantsMat);
  rightLeg.position.y = -0.32;
  rightHip.add(rightLeg);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.44, 4, 8), shirtMat);
  torso.position.set(0, 1.04, 0);

  const armGeo = new THREE.CapsuleGeometry(0.055, 0.36, 4, 6);
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(-0.24, 1.24, 0);
  const leftArm = new THREE.Mesh(armGeo, shirtMat);
  leftArm.position.y = -0.22;
  leftShoulder.add(leftArm);

  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(0.24, 1.24, 0);
  const rightArm = new THREE.Mesh(armGeo, shirtMat);
  rightArm.position.y = -0.22;
  rightShoulder.add(rightArm);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skinMat);
  head.position.set(0, 1.56, 0);

  group.add(leftHip, rightHip, leftShoulder, rightShoulder, torso, head);
  addContactShadow(group, 0.65, 0.65, 0.35);

  const phaseOffset = Math.random() * Math.PI * 2;
  group.userData = {
    updateWalk(elapsed, isWalking) {
      if (!isWalking) {
        leftHip.rotation.x = 0;
        rightHip.rotation.x = 0;
        leftShoulder.rotation.x = 0;
        rightShoulder.rotation.x = 0;
        torso.position.y = 1.04;
        return;
      }
      const swing = Math.sin(elapsed * 7.5 + phaseOffset) * 0.52;
      leftHip.rotation.x = swing;
      rightHip.rotation.x = -swing;
      leftShoulder.rotation.x = -swing * 0.7;
      rightShoulder.rotation.x = swing * 0.7;
      torso.position.y = 1.04 + Math.abs(Math.sin(elapsed * 7.5 + phaseOffset)) * 0.03;
    },
  };

  return group;
}

let treeSeedCounter = 0;
/**
 * مدل درخت چندبخشی در سه گونه ایرانی: چنار، سرو ایرانی و درخت پربرگ پارکی
 */
export function createTreeModel(scale = 1, variant = null) {
  const group = new THREE.Group();
  const kind = variant !== null ? variant % 3 : treeSeedCounter++ % 3;

  if (kind === 1) {
    // ۱. سرو ایرانی کشیده و مخروطی چندطبقه
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.19, 1.25, 8),
      sharedMaterials.trunk,
    );
    trunk.position.y = 0.62;
    const tier1 = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.2, 9), sharedMaterials.cypressDark);
    tier1.position.y = 2.0;
    const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.76, 2.0, 9), sharedMaterials.cypressMid);
    tier2.position.y = 2.95;
    const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.5, 9), sharedMaterials.foliage1);
    tier3.position.y = 3.85;
    group.add(trunk, tier1, tier2, tier3);
  } else if (kind === 0) {
    // ۲. چنار ایرانی با تنه دو شاخه و تاج گسترده چندتکه
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.25, 1.85, 8),
      sharedMaterials.trunkLight,
    );
    trunk.position.y = 0.92;
    const limbL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.13, 1.2, 6),
      sharedMaterials.trunkLight,
    );
    limbL.position.set(-0.34, 2.05, 0.1);
    limbL.rotation.z = 0.52;
    const limbR = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.13, 1.2, 6),
      sharedMaterials.trunkLight,
    );
    limbR.position.set(0.36, 2.0, -0.1);
    limbR.rotation.z = -0.48;

    const cMain = new THREE.Mesh(new THREE.IcosahedronGeometry(1.12, 1), sharedMaterials.foliage1);
    cMain.scale.set(1.15, 0.88, 1.1);
    cMain.position.set(0, 2.85, 0);
    const cLeft = new THREE.Mesh(new THREE.IcosahedronGeometry(0.84, 1), sharedMaterials.foliage2);
    cLeft.position.set(-0.72, 2.55, 0.28);
    const cRight = new THREE.Mesh(new THREE.IcosahedronGeometry(0.82, 1), sharedMaterials.foliage2);
    cRight.position.set(0.74, 2.58, -0.22);
    const cTop = new THREE.Mesh(new THREE.IcosahedronGeometry(0.76, 1), sharedMaterials.foliage3);
    cTop.position.set(0.12, 3.55, 0.12);
    group.add(trunk, limbL, limbR, cMain, cLeft, cRight, cTop);
  } else {
    // ۳. درخت نارون / اقاقیا با تاج کروی خوشه‌ای پربرگ
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.22, 1.65, 8),
      sharedMaterials.trunk,
    );
    trunk.position.y = 0.82;
    const cBase = new THREE.Mesh(new THREE.IcosahedronGeometry(1.02, 1), sharedMaterials.foliage2);
    cBase.position.set(0, 2.35, 0);
    const cFront = new THREE.Mesh(new THREE.IcosahedronGeometry(0.72, 1), sharedMaterials.foliage3);
    cFront.position.set(-0.42, 2.25, 0.45);
    const cBack = new THREE.Mesh(new THREE.IcosahedronGeometry(0.74, 1), sharedMaterials.foliage1);
    cBack.position.set(0.45, 2.45, -0.35);
    const cCrown = new THREE.Mesh(new THREE.IcosahedronGeometry(0.68, 1), sharedMaterials.foliage3);
    cCrown.position.set(-0.08, 3.05, 0.08);
    group.add(trunk, cBase, cFront, cBack, cCrown);
  }

  addContactShadow(group, 2.3, 2.3, 0.34);
  group.scale.setScalar(scale);
  return group;
}

export function createEmergencyTriangleModel() {
  const group = new THREE.Group();
  const triMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.22), sharedMaterials.darkTrim);
  base.position.y = 0.03;

  const shape = new THREE.Shape();
  shape.moveTo(0, 0.72);
  shape.lineTo(-0.42, 0);
  shape.lineTo(0.42, 0);
  shape.closePath();

  const hole = new THREE.Path();
  hole.moveTo(0, 0.46);
  hole.lineTo(-0.22, 0.1);
  hole.lineTo(0.22, 0.1);
  hole.closePath();
  shape.holes.push(hole);

  const triGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false });
  const tri = new THREE.Mesh(triGeo, triMat);
  tri.position.set(0, 0.05, -0.02);

  group.add(base, tri);
  return group;
}

let buildingSeedCounter = 0;
/**
 * مدل ساختمان شهری ایرانی با نمای سنگ، آجر، شیشه، بالکن سه‌بعدی و سایبان همکف
 */
export function createBuildingModel(w, h, d, wallColor = 0x334155, styleIndex = null) {
  const group = new THREE.Group();
  const sIdx = styleIndex !== null ? styleIndex : buildingSeedCounter++;
  const facadeTex = getBuildingFacadeTexture(sIdx);

  const wallMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: sIdx % 4 === 2 ? 0.35 : 0.78,
    metalness: sIdx % 4 === 2 ? 0.25 : 0.05,
  });
  const trimColor = sIdx % 4 === 1 ? 0xd6cfc2 : sIdx % 4 === 0 ? 0xd9cdb8 : 0x334155;
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: trimColor, roughness: 0.8 });
  const awningColors = [0x0f766e, 0x1d4ed8, 0xb45309, 0x334155];
  const awningMat = new THREE.MeshStandardMaterial({
    color: awningColors[sIdx % awningColors.length],
    roughness: 0.55,
  });
  const shopGlassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.32,
    roughness: 0.2,
  });

  // بدنه اصلی با نمای پنجره‌دار بافت‌دار
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  group.add(body);

  // طبقه همکف سنگی با ویترین مغازه و سایبان
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, 2.3, d + 0.14), plinthMat);
  plinth.position.y = 1.15;
  const shopWindow = new THREE.Mesh(new THREE.BoxGeometry(w + 0.2, 1.55, d * 0.68), shopGlassMat);
  shopWindow.position.y = 1.05;
  const awning = new THREE.Mesh(new THREE.BoxGeometry(w + 1.05, 0.18, d * 0.74), awningMat);
  awning.position.y = 2.28;
  group.add(plinth, shopWindow, awning);

  // بالکن‌های سه‌بعدی با نرده فلزی روی طبقات مسکونی
  const floors = Math.max(1, Math.floor((h - 2.4) / 3.0));
  const balFloorGeo = new THREE.BoxGeometry(w + 0.68, 0.16, d * 0.44);
  const balRailGeo = new THREE.BoxGeometry(w + 0.72, 0.46, d * 0.46);
  for (let f = 0; f < floors; f++) {
    const by = 3.1 + f * 3.0;
    if (by > h - 0.8) break;
    const slab = new THREE.Mesh(balFloorGeo, plinthMat);
    slab.position.y = by;
    const rail = new THREE.Mesh(balRailGeo, sharedMaterials.darkTrim);
    rail.position.y = by + 0.31;
    group.add(slab, rail);
  }

  // قرنیز بام، خرپشته و کولر آبی روی پشت‌بام
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.38, 0.42, d + 0.38), plinthMat);
  parapet.position.y = h + 0.21;
  const roofFloor = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.12, d - 0.1), roofMat);
  roofFloor.position.y = h + 0.06;
  const penthouse = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 1.45, d * 0.36), plinthMat);
  penthouse.position.set(0, h + 0.72, -d * 0.12);
  const cooler = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.85, 0.9), sharedMaterials.pole);
  cooler.position.set(w * 0.18, h + 0.48, d * 0.22);
  group.add(parapet, roofFloor, penthouse, cooler);

  addContactShadow(group, w + 2.2, d + 2.2, 0.32);
  return group;
}

/**
 * رد لاستیک ترمز سخت روی آسفالت (بدون Z-fighting)
 */
export function createSkidMarkModel(length = 1.0) {
  const mat = new THREE.MeshBasicMaterial({
    map: getSkidMarkTexture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2.1, length), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.025;
  return mesh;
}

/**
 * ساختمان بیمارستان چندبخشی با نماد هلال/صلیب قرمز و سایبان ورودی
 */
export function createHospitalModel(isSoftwareGl = false) {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78, metalness: 0.04 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.45, metalness: 0.12 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    emissive: 0x0ea5e9,
    emissiveIntensity: 0.22,
    roughness: 0.18,
    metalness: 0.28,
  });
  const redEmblemMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 9.6, 11.4), wallMat);
  body.position.y = 4.8;
  body.castShadow = !isSoftwareGl;
  group.add(body);

  const roofBand = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.55, 11.7), trimMat);
  roofBand.position.y = 9.75;
  group.add(roofBand);

  for (let f = 0; f < 2; f++) {
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(9.28, 1.35, 9.2), glassMat);
    winBand.position.y = 4.2 + f * 2.8;
    group.add(winBand);
  }

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 4.4), trimMat);
  canopy.position.set(-5.6, 2.75, 0);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 3.2), glassMat);
  doorGlass.position.set(-4.65, 1.25, 0);
  group.add(canopy, doorGlass);

  const signBoard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.2, 2.2), wallMat);
  signBoard.position.set(-4.72, 7.2, 0);
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.5, 0.44), redEmblemMat);
  crossV.position.set(-4.74, 7.2, 0);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 1.5), redEmblemMat);
  crossH.position.set(-4.74, 7.2, 0);
  group.add(signBoard, crossV, crossH);

  addContactShadow(group, 11.5, 13.5, 0.42);
  return group;
}

/**
 * تقاطع هم‌سطح ریل قطار با تراورس‌های چوبی، ریل‌های فولادی و چراغ چشمک‌زن تقاطع
 */
export function createRailwayCrossingModel(roadWidth = 14.0, isSoftwareGl = false) {
  const group = new THREE.Group();
  const totalSpan = roadWidth + 30;

  const ballast = new THREE.Mesh(
    new THREE.PlaneGeometry(totalSpan, 3.4),
    new THREE.MeshStandardMaterial({ color: 0x333942, roughness: 0.96 }),
  );
  ballast.rotation.x = -Math.PI / 2;
  ballast.position.y = 0.015;
  group.add(ballast);

  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92 });
  const sleeperGeo = new THREE.BoxGeometry(0.36, 0.08, 2.35);
  for (let x = -totalSpan / 2 + 0.8; x <= totalSpan / 2 - 0.8; x += 1.15) {
    const sleeper = new THREE.Mesh(sleeperGeo, sleeperMat);
    sleeper.position.set(x, 0.04, 0);
    group.add(sleeper);
  }

  const railMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.88, roughness: 0.26 });
  const railGeo = new THREE.BoxGeometry(totalSpan, 0.1, 0.12);
  [-0.78, 0.78].forEach((rz) => {
    const rail = new THREE.Mesh(railGeo, railMat);
    rail.position.set(0, 0.09, rz);
    group.add(rail);
  });

  const crossRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const crossWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
  const lampLeftMat = new THREE.MeshBasicMaterial({ color: 0x330b0b, toneMapped: false });
  const lampRightMat = new THREE.MeshBasicMaterial({ color: 0x330b0b, toneMapped: false });

  [-roadWidth / 2 - 1.35, roadWidth / 2 + 1.35].forEach((px) => {
    const postGroup = new THREE.Group();
    postGroup.position.set(px, 0, 2.15);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 3.2, 10), sharedMaterials.pole);
    pole.position.y = 1.6;
    pole.castShadow = !isSoftwareGl;
    postGroup.add(pole);

    const armA = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.06), crossWhiteMat);
    armA.position.set(0, 2.85, 0.07);
    armA.rotation.z = Math.PI / 4;
    const armB = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.06), crossRedMat);
    armB.position.set(0, 2.85, 0.08);
    armB.rotation.z = -Math.PI / 4;
    postGroup.add(armA, armB);

    const lampHousing = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.28, 0.14), sharedMaterials.darkTrim);
    lampHousing.position.set(0, 2.1, 0.06);
    const l1 = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), lampLeftMat);
    l1.position.set(-0.22, 2.1, 0.14);
    const l2 = new THREE.Mesh(new THREE.CircleGeometry(0.1, 16), lampRightMat);
    l2.position.set(0.22, 2.1, 0.14);
    postGroup.add(lampHousing, l1, l2);

    group.add(postGroup);
  });

  group.userData = {
    updateCrossing(elapsed) {
      const phase = Math.floor(elapsed * 2.8) % 2 === 0;
      lampLeftMat.color.setHex(phase ? 0xff1e1e : 0x2b0909);
      lampRightMat.color.setHex(phase ? 0x2b0909 : 0xff1e1e);
    },
  };
  group.userData.updateCrossing(0);
  return group;
}

/**
 * مدل سه‌بعدی قطار / تراموای شهری
 */
export function createTrainModel(isSoftwareGl = false) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe2e8f0,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 0.6,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.3 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.75, 2.9, 13.5), bodyMat);
  hull.position.y = 1.85;
  hull.castShadow = !isSoftwareGl;

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.79, 0.45, 13.54), stripeMat);
  stripe.position.y = 1.25;

  const winStrip = new THREE.Mesh(new THREE.BoxGeometry(2.79, 0.95, 11.4), winMat);
  winStrip.position.y = 2.25;

  const cabGlass = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.0, 0.12), winMat);
  cabGlass.position.set(0, 2.25, -6.78);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.26, 12.8), sharedMaterials.pole);
  roof.position.y = 3.4;

  const baseSkirt = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.48, 13.2), sharedMaterials.darkTrim);
  baseSkirt.position.y = 0.35;

  const headLight = new THREE.Mesh(
    new THREE.CircleGeometry(0.24, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false }),
  );
  headLight.position.set(0, 1.05, -6.79);
  headLight.rotation.y = Math.PI;

  const beamMat = new THREE.MeshBasicMaterial({
    map: getLightBeamTexture(),
    color: 0xfef3c7,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 14.0), beamMat);
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.06, -13.5);

  group.add(hull, stripe, winStrip, cabGlass, roof, baseSkirt, headLight, beam);
  addContactShadow(group, 3.2, 14.0, 0.5);

  group.userData = {
    isTrain: true,
    bodyColor: 0xe2e8f0,
    setBraking() {},
    setTurnSignal() {},
    updateLights() {},
    spinWheels() {},
  };
  return group;
}

/**
 * مدل افسر راهنمایی و رانندگی کنار تقاطع
 */
export function createPoliceOfficerModel() {
  const group = new THREE.Group();
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: 0x65a30d,
    emissiveIntensity: 0.25,
    roughness: 0.5,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c27d, roughness: 0.7 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

  const legGeo = new THREE.CapsuleGeometry(0.075, 0.48, 4, 8);
  const legL = new THREE.Mesh(legGeo, navyMat);
  legL.position.set(-0.1, 0.36, 0);
  const legR = new THREE.Mesh(legGeo, navyMat);
  legR.position.set(0.1, 0.36, 0);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.46, 4, 8), vestMat);
  torso.position.set(0, 1.06, 0);

  const armDown = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.36, 4, 6), navyMat);
  armDown.position.set(-0.25, 1.04, 0);

  const armUp = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.42, 4, 6), navyMat);
  armUp.position.set(0.28, 1.38, 0.08);
  armUp.rotation.z = -0.35;

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), skinMat);
  head.position.set(0, 1.58, 0);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.12, 12), capMat);
  cap.position.set(0, 1.71, 0);

  group.add(legL, legR, torso, armDown, armUp, head, cap);
  addContactShadow(group, 0.7, 0.7, 0.35);
  return group;
}

/**
 * مدل سه‌بعدی موتورسیکلت هوندا ۱۲۵ کلاسیک ایرانی با چرخ پره‌دار، موتور کروم، زین و ترک‌بند
 */
export function createMotorcycleModel({
  color = 0xdc2626,
  isSoftwareGl = false,
  turnSignal = null,
  headlights = 'low',
} = {}) {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.22,
    metalness: 0.42,
    clearcoat: 0.9,
  });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const denimMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.85 });
  const helmetMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.18, clearcoat: 0.9 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.1, metalness: 0.45 });
  const tankStripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.5,
    roughness: 0.18,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    toneMapped: false,
  });
  const leftBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0x452203,
    emissive: 0xffa500,
    emissiveIntensity: 0.0,
    toneMapped: false,
  });
  const rightBlinkerMat = new THREE.MeshStandardMaterial({
    color: 0x452203,
    emissive: 0xffa500,
    emissiveIntensity: 0.0,
    toneMapped: false,
  });

  // چرخ‌های پره‌دار هوندا ۱۲۵
  const buildSpokedMotoWheel = () => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(
      new THREE.TorusGeometry(0.255, 0.065, 10, 20).rotateY(Math.PI / 2),
      sharedMaterials.rubber,
    );
    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.195, 0.02, 6, 18).rotateY(Math.PI / 2),
      sharedMaterials.chrome,
    );
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.12, 10).rotateZ(Math.PI / 2),
      sharedMaterials.chrome,
    );
    wg.add(tire, rimRing, hub);
    const spokeGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.38, 4);
    for (let s = 0; s < 4; s++) {
      const sp = new THREE.Mesh(spokeGeo, sharedMaterials.chrome);
      sp.rotation.x = (s / 4) * Math.PI;
      wg.add(sp);
    }
    return wg;
  };

  const rearWheel = buildSpokedMotoWheel();
  rearWheel.position.set(0, 0.32, 0.74);
  group.add(rearWheel);

  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, 0, -0.74);
  group.add(frontSteerPivot);

  const frontWheel = buildSpokedMotoWheel();
  frontWheel.position.set(0, 0.32, 0);
  frontSteerPivot.add(frontWheel);

  // گلگیر جلو، دوشاخ کروم، چراغ گرد کلاسیک هوندا، صفحه کیلومتر و فرمان
  const frontFender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 0.14, 12, 1, true, -0.8, 1.6).rotateZ(Math.PI / 2),
    sharedMaterials.chrome,
  );
  frontFender.position.set(0, 0.32, 0);
  const forkL = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 8), sharedMaterials.chrome);
  forkL.position.set(-0.1, 0.64, 0.07);
  forkL.rotation.x = 0.28;
  const forkR = forkL.clone();
  forkR.position.x = 0.1;

  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.68, 8), sharedMaterials.chrome);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 1.0, 0.16);
  const hlBucket = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.095, 0.13, 12).rotateX(Math.PI / 2),
    sharedMaterials.chrome,
  );
  hlBucket.position.set(0, 0.87, -0.05);
  const frontLamp = new THREE.Mesh(new THREE.CircleGeometry(0.092, 14).rotateY(Math.PI), hlMat);
  frontLamp.position.set(0, 0.87, -0.118);
  const speedo = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), sharedMaterials.darkTrim);
  speedo.position.set(0, 0.99, 0.02);

  // راهنماهای گرد جلو و آینه‌ها
  const flFront = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), leftBlinkerMat);
  flFront.position.set(-0.18, 0.88, -0.04);
  const frFront = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), rightBlinkerMat);
  frFront.position.set(0.18, 0.88, -0.04);
  frontSteerPivot.add(frontFender, forkL, forkR, handlebar, hlBucket, frontLamp, speedo, flFront, frFront);

  // شاسی، انجین هواخنک کروم، باک قطره اشکی هوندا با نوار سفید، زین بلند، ترک‌بند و اگزوز صاف کروم
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.3, 1.25), sharedMaterials.darkTrim);
  frame.position.set(0, 0.56, 0.04);
  frame.castShadow = !isSoftwareGl;

  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.34), sharedMaterials.chrome);
  engineBlock.position.set(0, 0.44, -0.1);
  const cylinderHead = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.22), sharedMaterials.pole);
  cylinderHead.position.set(0, 0.62, -0.18);

  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.56), paintMat);
  tank.position.set(0, 0.84, -0.2);
  const tankStripe = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.055, 0.42), tankStripeMat);
  tankStripe.position.set(0, 0.84, -0.2);

  const sideCover = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.32), paintMat);
  sideCover.position.set(0, 0.65, 0.18);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.12, 0.72), sharedMaterials.rubber);
  seat.position.set(0, 0.8, 0.34);
  const rearRack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.28), sharedMaterials.chrome);
  rearRack.position.set(0, 0.82, 0.82);

  const rearFender = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 0.15, 12, 1, true, -0.6, 1.4).rotateZ(Math.PI / 2),
    sharedMaterials.chrome,
  );
  rearFender.position.set(0, 0.32, 0.74);

  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.056, 0.96, 8), sharedMaterials.chrome);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.19, 0.34, 0.44);

  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.09, 0.08), tailMat);
  tailLamp.position.set(0, 0.72, 0.98);
  const lb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), leftBlinkerMat);
  lb.position.set(-0.16, 0.72, 0.94);
  const rb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), rightBlinkerMat);
  rb.position.set(0.16, 0.72, 0.94);

  // راکب با شلوار جین، کاپشن، دست‌های روی فرمان و کلاه ایمنی
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.38, 4, 8), jacketMat);
  torso.position.set(0, 1.16, 0.22);
  torso.rotation.x = -0.34;
  [-0.14, 0.14].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.42, 4, 6), denimMat);
    leg.position.set(lx, 0.68, 0.14);
    leg.rotation.x = 0.45;
    bodyPivot.add(leg);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.36, 4, 6), jacketMat);
    arm.position.set(lx * 1.45, 1.12, -0.06);
    arm.rotation.x = 0.75;
    bodyPivot.add(arm);
  });
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), helmetMat);
  helmet.position.set(0, 1.54, 0.06);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.14), visorMat);
  visor.position.set(0, 1.54, -0.04);

  bodyPivot.add(
    frame,
    engineBlock,
    cylinderHead,
    tank,
    tankStripe,
    sideCover,
    seat,
    rearRack,
    rearFender,
    exhaust,
    tailLamp,
    lb,
    rb,
    torso,
    helmet,
    visor,
  );

  const beamMat = new THREE.MeshBasicMaterial({
    map: getLightBeamTexture(),
    color: 0xfef3c7,
    transparent: true,
    opacity: headlights !== 'off' ? 0.25 : 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const beamPlane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 10.5), beamMat);
  beamPlane.rotation.x = -Math.PI / 2;
  beamPlane.position.set(0, 0.045, -6.2);
  beamPlane.visible = headlights !== 'off';
  group.add(beamPlane);

  addContactShadow(group, 1.0, 2.4, 0.45);

  const wheels = [frontWheel, rearWheel];
  group.userData = {
    isMotorcycle: true,
    wheels,
    turnSignal,
    bodyColor: color,
    isBraking: false,
    steerAngle: 0,
    headlightMode: headlights,
    setTurnSignal(sig) {
      this.turnSignal = sig;
    },
    setBraking(braking) {
      this.isBraking = !!braking;
      tailMat.emissiveIntensity = braking ? 2.2 : 0.8;
    },
    setHeadlights(mode) {
      this.headlightMode = mode || 'off';
      beamPlane.visible = this.headlightMode !== 'off';
      beamMat.opacity = this.headlightMode === 'off' ? 0 : 0.26;
    },
    setPitch(pitchRad) {
      bodyPivot.rotation.x = pitchRad;
    },
    setSteerAngle(rad) {
      const clamped = Math.max(-0.55, Math.min(0.55, rad || 0));
      this.steerAngle = clamped;
      frontSteerPivot.rotation.y = clamped;
      bodyPivot.rotation.z = -clamped * 0.28;
    },
    updateLights(elapsed) {
      const blinkOn = Math.floor(elapsed * 3.2) % 2 === 0;
      const showLeft = this.turnSignal === 'left' || this.turnSignal === 'hazard';
      const showRight = this.turnSignal === 'right' || this.turnSignal === 'hazard';
      leftBlinkerMat.emissiveIntensity = showLeft && blinkOn ? 1.4 : 0.0;
      rightBlinkerMat.emissiveIntensity = showRight && blinkOn ? 1.4 : 0.0;
    },
    spinWheels(dist) {
      const angle = dist / 0.32;
      for (const w of wheels) w.rotation.x -= angle;
    },
  };
  return group;
}

/**
 * مدل سه‌بعدی تونل جاده‌ای با سردر بتنی، نوار احتیاط زرد و مشکی و چراغ‌های سقفی داخل تونل
 */
export function createTunnelModel(length = 44, roadWidth = 14.0, isSoftwareGl = false) {
  const group = new THREE.Group();
  const innerHalfW = roadWidth / 2 + 0.7;
  const tunnelH = 5.8;
  const wallThick = 0.85;

  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88, metalness: 0.04 });
  const innerWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9, metalness: 0.02 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.92, metalness: 0.04 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfde68a, toneMapped: false });

  const wallGeo = new THREE.BoxGeometry(wallThick, tunnelH, length);
  [-innerHalfW - wallThick / 2, innerHalfW + wallThick / 2].forEach((wx) => {
    const wall = new THREE.Mesh(wallGeo, innerWallMat);
    wall.position.set(wx, tunnelH / 2, 0);
    wall.receiveShadow = !isSoftwareGl;
    group.add(wall);
  });

  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(innerHalfW * 2 + wallThick * 2 + 0.4, 0.9, length),
    roofMat,
  );
  ceiling.position.set(0, tunnelH + 0.45, 0);
  ceiling.castShadow = !isSoftwareGl;
  group.add(ceiling);

  const portalGeo = new THREE.BoxGeometry(innerHalfW * 2 + 2.8, 1.45, 0.7);
  [length / 2, -length / 2].forEach((pz) => {
    const portal = new THREE.Mesh(portalGeo, concreteMat);
    portal.position.set(0, tunnelH + 0.45, pz);
    group.add(portal);

    const hazardStrip = new THREE.Mesh(
      new THREE.BoxGeometry(innerHalfW * 2 + 0.4, 0.32, 0.78),
      hazardMat,
    );
    hazardStrip.position.set(0, tunnelH - 0.15, pz);
    group.add(hazardStrip);
  });

  const lightGeo = new THREE.BoxGeometry(0.95, 0.09, 2.2);
  for (let lz = length / 2 - 4.5; lz >= -length / 2 + 4.5; lz -= 8.0) {
    [-innerHalfW * 0.45, innerHalfW * 0.45].forEach((lx) => {
      const lamp = new THREE.Mesh(lightGeo, lampMat);
      lamp.position.set(lx, tunnelH - 0.05, lz);
      group.add(lamp);
    });
  }

  return group;
}

/**
 * چراغ برق خیابانی سبک و زیبا برای حاشیه بلوارهای شهری
 */
export function createStreetLampModel(isSoftwareGl = false) {
  const group = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.2, 0.35, 8),
    sharedMaterials.darkTrim,
  );
  base.position.y = 0.175;

  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.095, 5.4, 8),
    sharedMaterials.pole,
  );
  pole.position.y = 2.85;
  pole.castShadow = !isSoftwareGl;

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.09), sharedMaterials.pole);
  arm.position.set(0.65, 5.45, 0);
  arm.rotation.z = 0.12;

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.24), sharedMaterials.darkTrim);
  head.position.set(1.28, 5.5, 0);

  const bulbMat = markShared(
    sharedMaterials.lampBulb ||
      (sharedMaterials.lampBulb = markShared(
        new THREE.MeshBasicMaterial({ color: 0xfef3c7, toneMapped: false }),
      )),
  );
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.04, 0.18), bulbMat);
  bulb.position.set(1.28, 5.42, 0);

  group.add(base, pole, arm, head, bulb);
  return group;
}
