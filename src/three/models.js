import * as THREE from 'three';
import {
  getContactShadowTexture,
  getSignTexture,
} from './textures.js';

const sharedMaterials = {
  rubber: new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.88, metalness: 0.05 }),
  rim: new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.25, metalness: 0.88 }),
  chrome: new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.94 }),
  darkTrim: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.15 }),
  pole: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.85 }),
  concrete: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92, metalness: 0.02 }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9, metalness: 0.0 }),
  foliage1: new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.82, metalness: 0.0 }),
  foliage2: new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.78, metalness: 0.0 }),
  headlight: new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.3,
    roughness: 0.2,
  }),
};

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
  // y=0 سمت جلوی رد (دقیقاً زیر چرخ عقب)، y=256 ابتدای ترمزگیری با محوشدگی نرم
  grad.addColorStop(0, 'rgba(15, 18, 24, 0.88)');
  grad.addColorStop(0.55, 'rgba(15, 18, 24, 0.78)');
  grad.addColorStop(0.88, 'rgba(15, 18, 24, 0.35)');
  grad.addColorStop(1, 'rgba(15, 18, 24, 0)');
  ctx.fillStyle = grad;
  // منطبق با فاصله عرضی چرخ‌های عقب خودرو (±0.90 متر روی صفحه به عرض 2.10 متر)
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

/**
 * مدل سه‌بعدی خودروی چندبخشی با چراغ راهنمای مستقل چپ و راست، چراغ ترمز و چرخ‌های متحرک
 */
export function createCarModel({
  color = 0xf8fafc,
  isTaxi = false,
  isEmergency = false,
  emergencyType = null, // 'ambulance' | 'police' | null
  isSoftwareGl = false,
  turnSignal = null, // 'left' | 'right' | 'hazard' | null
  headlights = 'off', // 'off' | 'low' | 'high' | 'fog'
} = {}) {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);
  const resolvedEmergType = isEmergency ? (emergencyType || 'ambulance') : null;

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
    metalness: 0.1,
    clearcoat: 1.0,
    transparent: true,
    opacity: isSoftwareGl ? 0.65 : 0.82,
  });

  // ۱. شاسی اصلی
  const chassisShape = new THREE.Shape();
  chassisShape.moveTo(-2.15, 0.26);
  chassisShape.lineTo(2.15, 0.26);
  chassisShape.lineTo(2.18, 0.58);
  chassisShape.lineTo(1.95, 0.78);
  chassisShape.lineTo(1.22, 0.84);
  chassisShape.lineTo(-1.35, 0.86);
  chassisShape.lineTo(-2.08, 0.78);
  chassisShape.lineTo(-2.18, 0.52);
  chassisShape.closePath();

  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  chassisGeo.center();
  chassisGeo.rotateY(Math.PI / 2);
  const chassis = new THREE.Mesh(chassisGeo, bodyMat);
  chassis.position.y = 0.56;
  chassis.castShadow = !isSoftwareGl;
  chassis.receiveShadow = !isSoftwareGl;
  bodyPivot.add(chassis);

  // ۲. کابین شیشه‌ای
  const cabinShape = new THREE.Shape();
  cabinShape.moveTo(-1.18, 0);
  cabinShape.lineTo(1.06, 0);
  cabinShape.lineTo(0.62, 0.54);
  cabinShape.lineTo(-0.78, 0.54);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: 1.44,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  cabinGeo.center();
  cabinGeo.rotateY(Math.PI / 2);
  const cabin = new THREE.Mesh(cabinGeo, glassMat);
  cabin.position.set(0, 1.12, 0.1);
  cabin.castShadow = !isSoftwareGl;
  bodyPivot.add(cabin);

  // ۳. سقف
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.07, 1.44), bodyMat);
  roof.position.set(0, 1.42, 0.14);
  bodyPivot.add(roof);

  // ۴. سپرها و جلوپنجره
  const bumperGeo = new THREE.BoxGeometry(1.82, 0.22, 0.14);
  const frontBumper = new THREE.Mesh(bumperGeo, sharedMaterials.darkTrim);
  frontBumper.position.set(0, 0.34, -2.2);
  const rearBumper = new THREE.Mesh(bumperGeo, sharedMaterials.darkTrim);
  rearBumper.position.set(0, 0.34, 2.2);
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.18, 0.06), sharedMaterials.chrome);
  grille.position.set(0, 0.56, -2.23);
  bodyPivot.add(frontBumper, rearBumper, grille);

  // ۵. چراغ‌های جلو و چراغ ترمز عقب (دارای حالت روشن‌تر هنگام ترمز)
  const lampGeo = new THREE.BoxGeometry(0.32, 0.14, 0.08);
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xdc2626,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    toneMapped: false,
  });
  [-0.58, 0.58].forEach((x) => {
    const hl = new THREE.Mesh(lampGeo, hlMat);
    hl.position.set(x, 0.6, -2.21);
    const tl = new THREE.Mesh(lampGeo, tailMat);
    tl.position.set(x, 0.62, 2.21);
    bodyPivot.add(hl, tl);
  });

  // ۶. مخروط‌های نور چراغ جلو روی آسفالت (نور پایین، نور بالا و مه‌شکن)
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

  // ۷. آینه‌های بغل
  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.11, 0.14);
  [-0.96, 0.96].forEach((x) => {
    const mirror = new THREE.Mesh(mirrorGeo, bodyMat);
    mirror.position.set(x, 0.96, -0.62);
    bodyPivot.add(mirror);
  });

  // ۸. چراغ‌های راهنمای مستقل چپ و راست (جلو، عقب و آینه بغل)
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

  const cornerBlinkerGeo = new THREE.BoxGeometry(0.16, 0.15, 0.16);
  const sideBlinkerGeo = new THREE.BoxGeometry(0.08, 0.06, 0.12);

  // سمت چپ خودرو (در جهت -Z، سمت چپ برابر با -X است)
  const lbFront = new THREE.Mesh(cornerBlinkerGeo, leftBlinkerMat);
  lbFront.position.set(-0.84, 0.61, -2.2);
  const lbRear = new THREE.Mesh(cornerBlinkerGeo, leftBlinkerMat);
  lbRear.position.set(-0.84, 0.62, 2.2);
  const lbMirror = new THREE.Mesh(sideBlinkerGeo, leftBlinkerMat);
  lbMirror.position.set(-1.02, 0.96, -0.62);

  // سمت راست خودرو (+X)
  const rbFront = new THREE.Mesh(cornerBlinkerGeo, rightBlinkerMat);
  rbFront.position.set(0.84, 0.61, -2.2);
  const rbRear = new THREE.Mesh(cornerBlinkerGeo, rightBlinkerMat);
  rbRear.position.set(0.84, 0.62, 2.2);
  const rbMirror = new THREE.Mesh(sideBlinkerGeo, rightBlinkerMat);
  rbMirror.position.set(1.02, 0.96, -0.62);

  bodyPivot.add(lbFront, lbRear, lbMirror, rbFront, rbRear, rbMirror);

  // ۹. چهار چرخ مرکب (دو چرخ جلو داخل محور چرخش فرمان قرار می‌گیرند)
  const wheels = [];
  const frontSteerPivots = [];
  const tireGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.255, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const wheelPositions = [
    [-0.9, 0.34, -1.35, true],
    [0.9, 0.34, -1.35, true],
    [-0.9, 0.34, 1.35, false],
    [0.9, 0.34, 1.35, false],
  ];
  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const wGroup = new THREE.Group();
    wGroup.add(new THREE.Mesh(tireGeo, sharedMaterials.rubber));
    wGroup.add(new THREE.Mesh(rimGeo, sharedMaterials.rim));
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

  // ۱۰. تاکسی، پلیس یا آمبولانس با نوارهای بدنه و چراغ گردان
  let emergencyLenses = null;
  if (isTaxi) {
    const taxiSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.18, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xfef08a,
        emissive: 0xfacc15,
        emissiveIntensity: 0.7,
        roughness: 0.3,
      }),
    );
    taxiSign.position.set(0, 1.54, 0.1);
    bodyPivot.add(taxiSign);
  }

  if (resolvedEmergType === 'police') {
    const policeStripeMat = new THREE.MeshStandardMaterial({ color: 0x0f5132, roughness: 0.3, metalness: 0.2 });
    const doorBand = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.32, 1.85), policeStripeMat);
    doorBand.position.set(0, 0.56, 0.05);
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 1.05), policeStripeMat);
    hoodStripe.position.set(0, 0.87, -1.45);
    bodyPivot.add(doorBand, hoodStripe);
  } else if (resolvedEmergType === 'ambulance') {
    const ambRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3 });
    const sideBand = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.22, 3.2), ambRedMat);
    sideBand.position.set(0, 0.56, 0.0);
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.16), ambRedMat);
    crossH.position.set(0, 0.87, -1.48);
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.55), ambRedMat);
    crossV.position.set(0, 0.87, -1.48);
    bodyPivot.add(sideBand, crossH, crossV);
  }

  if (isEmergency) {
    const barBase = new THREE.Mesh(
      new THREE.BoxGeometry(0.96, 0.08, 0.24),
      sharedMaterials.darkTrim,
    );
    barBase.position.set(0, 1.48, 0.12);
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
    const leftBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.2), redBeaconMat);
    leftBeacon.position.set(-0.28, 1.56, 0.12);
    const rightBeacon = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.2), blueBeaconMat);
    rightBeacon.position.set(0.28, 1.56, 0.12);
    bodyPivot.add(leftBeacon, rightBeacon);
    emergencyLenses = { redBeaconMat, blueBeaconMat };
  }

  addContactShadow(group, 2.4, 4.9, 0.52);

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
      const angle = dist / 0.34;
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

  // ۱. پایه بتنی زمینی
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.24, 0.22, 12),
    sharedMaterials.concrete,
  );
  base.position.set(0, 0.11, -0.09);
  group.add(base);

  // ۲. میله فلزی کاملاً پشت صفحه تابلو (در z = -0.09)
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 2.85, 12),
    sharedMaterials.pole,
  );
  pole.position.set(0, 1.48, -0.09);
  pole.castShadow = !isSoftwareGl;
  group.add(pole);

  // ۳. بست اتصال پشت تابلو
  const clamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.16, 0.36, 0.08),
    sharedMaterials.darkTrim,
  );
  clamp.position.set(0, 2.85, -0.04);
  group.add(clamp);

  // ۴. صفحه پشتی فلزی پخ‌خورده (در z = 0..0.04)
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

  // ۵. روی تابلو کاملاً در جلوی صفحه (در z = +0.055)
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
 * چراغ راهنمایی سه‌رنگ سه‌بعدی با رنگ‌های خالص قرمز، زرد و سبز (بدون رنگ‌پریدگی ACES)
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

  // بدنه تیره با کنتراست بالا برای دیده شدن بهتر رنگ‌ها
  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f17,
    roughness: 0.75,
    metalness: 0.2,
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.88, 0.48), housingMat);
  box.position.set(-3.4, 4.75, 0);
  box.castShadow = !isSoftwareGl;
  group.add(box);

  // لنزهای سه‌رنگ خالص (toneMapped: false برای حفظ رنگ قرمز/زرد/سبز خالص)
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

  // سایبان بالای هر لنز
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

export function createTreeModel(scale = 1) {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 1.6, 8), sharedMaterials.trunk);
  trunk.position.y = 0.8;

  const crown1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.05, 0), sharedMaterials.foliage1);
  crown1.position.y = 2.1;
  const crown2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 0), sharedMaterials.foliage2);
  crown2.position.set(0.25, 2.85, -0.15);

  group.add(trunk, crown1, crown2);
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

export function createBuildingModel(w, h, d, wallColor = 0x334155) {
  const group = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.88, metalness: 0.05 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
  body.position.y = h / 2;
  const parapet = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.35, d + 0.3), roofMat);
  parapet.position.y = h + 0.17;
  group.add(body, parapet);

  const floors = Math.max(1, Math.floor(h / 3.2));
  const winBandGeo = new THREE.BoxGeometry(w + 0.06, 0.9, d * 0.78);
  for (let f = 0; f < floors; f++) {
    const band = new THREE.Mesh(winBandGeo, winMat);
    band.position.y = 2.0 + f * 3.1;
    group.add(band);
  }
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
    emissiveIntensity: 0.2,
    roughness: 0.2,
    metalness: 0.25,
  });
  const redEmblemMat = new THREE.MeshStandardMaterial({
    color: 0xdc2626,
    emissive: 0xef4444,
    emissiveIntensity: 0.45,
    roughness: 0.3,
  });

  // بدنه اصلی
  const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 9.6, 11.4), wallMat);
  body.position.y = 4.8;
  body.castShadow = !isSoftwareGl;
  group.add(body);

  // قرنیز فیروزه‌ای بالا
  const roofBand = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.55, 11.7), trimMat);
  roofBand.position.y = 9.75;
  group.add(roofBand);

  // نوارهای شیشه‌ای طبقات
  for (let f = 0; f < 2; f++) {
    const winBand = new THREE.Mesh(new THREE.BoxGeometry(9.28, 1.35, 9.2), glassMat);
    winBand.position.y = 4.2 + f * 2.8;
    group.add(winBand);
  }

  // سایبان ورودی در سمت جاده (-X چون بیمارستان در سمت راست جاده قرار می‌گیرد)
  const canopy = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.28, 4.4), trimMat);
  canopy.position.set(-5.6, 2.75, 0);
  const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.5, 3.2), glassMat);
  doorGlass.position.set(-4.65, 1.25, 0);
  group.add(canopy, doorGlass);

  // تابلو و صلیب قرمز بیمارستان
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

  // پایه‌های ضربدری اخطار راه‌آهن (سنت اندرو) با چراغ چشمک‌زن قرمز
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

  // دست بالا برای علامت ایست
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
 * مدل سه‌بعدی موتورسیکلت و راکب با کلاه ایمنی و چرخ جلوی چرخان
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
    roughness: 0.25,
    metalness: 0.4,
    clearcoat: 0.85,
  });
  const jacketMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const helmetMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.2, clearcoat: 0.9 });
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.1, metalness: 0.4 });
  const hlMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 1.4,
    roughness: 0.2,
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

  // چرخ‌ها
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.15, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const rearWheel = new THREE.Group();
  rearWheel.position.set(0, 0.32, 0.78);
  rearWheel.add(new THREE.Mesh(wheelGeo, sharedMaterials.rubber));
  rearWheel.add(new THREE.Mesh(rimGeo, sharedMaterials.rim));
  group.add(rearWheel);

  const frontSteerPivot = new THREE.Group();
  frontSteerPivot.position.set(0, 0, -0.78);
  group.add(frontSteerPivot);

  const frontWheel = new THREE.Group();
  frontWheel.position.set(0, 0.32, 0);
  frontWheel.add(new THREE.Mesh(wheelGeo, sharedMaterials.rubber));
  frontWheel.add(new THREE.Mesh(rimGeo, sharedMaterials.rim));
  frontSteerPivot.add(frontWheel);

  // دوشاخ جلو، فرمان و چراغ جلو
  const fork = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.68, 0.08), sharedMaterials.chrome);
  fork.position.set(0, 0.66, 0.08);
  fork.rotation.x = 0.28;
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.68, 8), sharedMaterials.darkTrim);
  handlebar.rotation.z = Math.PI / 2;
  handlebar.position.set(0, 0.98, 0.16);
  const frontLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.12), hlMat);
  frontLamp.position.set(0, 0.88, -0.06);
  frontSteerPivot.add(fork, handlebar, frontLamp);

  // بدنه، باک، زین و اگزوز
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 1.35), sharedMaterials.darkTrim);
  frame.position.set(0, 0.56, 0.05);
  frame.castShadow = !isSoftwareGl;
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.24, 0.58), paintMat);
  tank.position.set(0, 0.82, -0.22);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.68), sharedMaterials.rubber);
  seat.position.set(0, 0.78, 0.36);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.82, 8), sharedMaterials.chrome);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0.2, 0.36, 0.58);
  const tailLamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), tailMat);
  tailLamp.position.set(0, 0.74, 0.96);

  const lb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), leftBlinkerMat);
  lb.position.set(-0.18, 0.72, 0.9);
  const rb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.08), rightBlinkerMat);
  rb.position.set(0.18, 0.72, 0.9);

  // راکب با کلاه ایمنی
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.38, 4, 8), jacketMat);
  torso.position.set(0, 1.15, 0.24);
  torso.rotation.x = -0.32;
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), helmetMat);
  helmet.position.set(0, 1.54, 0.08);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.14), visorMat);
  visor.position.set(0, 1.54, -0.02);

  bodyPivot.add(frame, tank, seat, exhaust, tailLamp, lb, rb, torso, helmet, visor);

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

  // دیوارهای جانبی چپ و راست
  const wallGeo = new THREE.BoxGeometry(wallThick, tunnelH, length);
  [-innerHalfW - wallThick / 2, innerHalfW + wallThick / 2].forEach((wx) => {
    const wall = new THREE.Mesh(wallGeo, innerWallMat);
    wall.position.set(wx, tunnelH / 2, 0);
    wall.receiveShadow = !isSoftwareGl;
    group.add(wall);
  });

  // سقف یکپارچه تونل
  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(innerHalfW * 2 + wallThick * 2 + 0.4, 0.9, length),
    roofMat,
  );
  ceiling.position.set(0, tunnelH + 0.45, 0);
  ceiling.castShadow = !isSoftwareGl;
  group.add(ceiling);

  // سردر ورودی و خروجی تونل به همراه نوار هشدار زرد بالای ورودی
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

  // چراغ‌های روشنایی سدیم سقفی در طول تونل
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

