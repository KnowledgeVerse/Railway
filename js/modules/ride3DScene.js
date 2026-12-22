/**
 * Cinematic Three.js 3D Ride / Chase View for KV RailRadar.
 * Lazy-loaded only when the user toggles 3D mode (zero impact on initial 2D load).
 */

const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
const ORBIT_CDN =
  'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/controls/OrbitControls.js';

export const LANDUSE_PALETTE = {
  grass: 0x8fb06d,
  wood: 0x6f9454,
  forest: 0x5f8547,
  farmland: 0xaab57a,
  soil: 0x8d7b5e,
  residential: 0xbcb8ad,
  road: 0x3b4252,
  ballast: 0x66645c,
  sleeper: 0x3e3229,
  rail: 0xb0bac5,
};

export const LIVERY_SPECS = {
  vande: {
    label: 'Vande Bharat',
    body: 0xe8edf3,
    roof: 0xcbd5e1,
    stripe: 0x1d4ed8,
    accent: 0xf97316,
    door: 0xdbeafe,
  },
  premium: {
    label: 'Tejas / Rajdhani LHB',
    body: 0xc84324,
    roof: 0xbcc4ce,
    stripe: 0xf8fafc,
    accent: 0xfacc15,
    door: 0xe2e8f0,
  },
  local: {
    label: 'MEMU / EMU Local',
    body: 0xe2e8f0,
    roof: 0x94a3b8,
    stripe: 0xfacc15,
    accent: 0x2563eb,
    door: 0x1e3a8a,
  },
  express: {
    label: 'Express LHB',
    body: 0xb91c1c,
    roof: 0xc4cbd4,
    stripe: 0xe2e8f0,
    accent: 0x38bdf8,
    door: 0xdbeafe,
  },
};

/**
 * Classifies train rolling-stock livery from type/category/name.
 */
export function classifyTrainLivery(trainData = {}) {
  const hay = `${trainData.type || ''} ${trainData.category || ''} ${trainData.trainName || ''} ${trainData.schedule?.trainName || ''} ${trainData.live?.train?.type || ''} ${trainData.live?.train?.name || ''}`.toLowerCase();
  if (/vande|namo/.test(hay)) return 'vande';
  if (/rajdhani|shatabdi|tejas|duronto|amrit|humsafar|garib/.test(hay)) return 'premium';
  if (/local|emu|memu|suburban|demu|metro|passenger/.test(hay)) return 'local';
  return 'express';
}

/**
 * Computes realistic IST (UTC+05:30) sky/lighting phase for dynamic Day/Sunset/Night 3D visuals.
 */
export function getISTTimePhase(dateObj = new Date()) {
  const utcMs = dateObj.getTime();
  const ist = new Date(utcMs + 5.5 * 3600 * 1000);
  const hour = ist.getUTCHours() + ist.getUTCMinutes() / 60;

  if (hour >= 7 && hour < 16.5) {
    return {
      phase: 'day',
      label: 'Daylight',
      skyTop: '#5b8cc4',
      skyHorizon: '#cfe0ee',
      fogHex: 0xc9d9e8,
      fogDensity: 0.0042,
      hemiSky: 0xf8fafc,
      hemiGround: 0x5c6b4f,
      hemiIntensity: 1.15,
      dirColor: 0xfffbeb,
      dirIntensity: 1.35,
      windowColor: 0x1e3a5f,
      windowEmissive: 0x000000,
      lampIntensity: 0,
      groundTint: 1.0,
    };
  }
  if ((hour >= 16.5 && hour < 18.8) || (hour >= 5.3 && hour < 7)) {
    return {
      phase: 'sunset',
      label: hour < 12 ? 'Dawn' : 'Golden Hour',
      skyTop: '#24345a',
      skyHorizon: '#f29f74',
      fogHex: 0xd99b7c,
      fogDensity: 0.0048,
      hemiSky: 0xfed7aa,
      hemiGround: 0x3f4a3c,
      hemiIntensity: 0.95,
      dirColor: 0xffb36b,
      dirIntensity: 1.15,
      windowColor: 0x263f66,
      windowEmissive: 0x6b4714,
      lampIntensity: 0.4,
      groundTint: 0.88,
    };
  }
  if (hour >= 18.8 && hour < 20.0) {
    return {
      phase: 'twilight',
      label: 'Twilight',
      skyTop: '#0d1833',
      skyHorizon: '#42365d',
      fogHex: 0x242840,
      fogDensity: 0.0052,
      hemiSky: 0x94a3b8,
      hemiGround: 0x2d3a2e,
      hemiIntensity: 0.82,
      dirColor: 0xbfd4ff,
      dirIntensity: 0.72,
      windowColor: 0x223b5e,
      windowEmissive: 0x8a5d1c,
      lampIntensity: 0.9,
      groundTint: 0.76,
    };
  }
  return {
    phase: 'night',
    label: 'Night',
    skyTop: '#091124',
    skyHorizon: '#1c2947',
    fogHex: 0x162138,
    fogDensity: 0.0048,
    hemiSky: 0x8ba2c7,
    hemiGround: 0x3b4834,
    hemiIntensity: 0.85,
    dirColor: 0xcbd5f5,
    dirIntensity: 0.65,
    windowColor: 0x243b55,
    windowEmissive: 0x9a6d2a,
    lampIntensity: 1.4,
    groundTint: 0.74,
  };
}

/**
 * Computes track lateral curvature offset at longitudinal z (curved smoothly ahead).
 */
export function computeTrackCurveX(z, curvature = 0.0014) {
  if (z >= 10) return 0;
  const d = 10 - z;
  return -curvature * d * d * 0.6;
}

function buildSkyTexture(THREE, skyPhase) {
  const cvs = document.createElement('canvas');
  cvs.width = 512;
  cvs.height = 256;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, skyPhase.skyTop);
  grad.addColorStop(0.47, skyPhase.skyTop);
  grad.addColorStop(0.54, skyPhase.skyHorizon);
  grad.addColorStop(1.0, skyPhase.phase === 'day' ? '#7a8a74' : '#1b2430');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  if (skyPhase.phase === 'night' || skyPhase.phase === 'twilight') {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    for (let i = 0; i < 85; i += 1) {
      const sx = (i * 197) % 512;
      const sy = (i * 61) % 105;
      const r = i % 5 === 0 ? 1.4 : 0.75;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildGroundTexture(THREE, tint = 1.0) {
  const cvs = document.createElement('canvas');
  cvs.width = 512;
  cvs.height = 512;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;

  const scaleHex = (hex) => {
    const r = Math.min(255, Math.round(((hex >> 16) & 255) * tint));
    const g = Math.min(255, Math.round(((hex >> 8) & 255) * tint));
    const b = Math.min(255, Math.round((hex & 255) * tint));
    return `rgb(${r},${g},${b})`;
  };

  ctx.fillStyle = scaleHex(LANDUSE_PALETTE.farmland);
  ctx.fillRect(0, 0, 512, 512);

  // Farmland / meadow patchwork inspired by Indian Gangetic plains
  const patches = [
    [0, 0, 170, 160, LANDUSE_PALETTE.grass],
    [180, 10, 180, 140, LANDUSE_PALETTE.soil],
    [370, 0, 142, 180, LANDUSE_PALETTE.wood],
    [12, 170, 150, 155, LANDUSE_PALETTE.soil],
    [175, 165, 195, 175, LANDUSE_PALETTE.grass],
    [380, 195, 132, 145, LANDUSE_PALETTE.farmland],
    [0, 340, 210, 172, LANDUSE_PALETTE.farmland],
    [225, 355, 165, 157, LANDUSE_PALETTE.soil],
    [400, 355, 112, 157, LANDUSE_PALETTE.wood],
  ];
  for (const [x, y, w, h, col] of patches) {
    ctx.fillStyle = scaleHex(col);
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 9);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSignboardTexture(THREE, stationText) {
  const cvs = document.createElement('canvas');
  cvs.width = 320;
  cvs.height = 104;
  const ctx = cvs.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 320, 104);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 310, 94);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(stationText || 'STATION').toUpperCase().slice(0, 14), 160, 52);

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildCoachMesh(THREE, livery, skyPhase, isLead = false) {
  const g = new THREE.Group();
  const len = isLead ? 10.6 : 10.4;
  const width = 2.38;
  const height = 2.48;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: livery.body,
    roughness: 0.42,
    metalness: 0.25,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: livery.roof,
    roughness: 0.55,
    metalness: 0.35,
  });
  const stripeMat = new THREE.MeshBasicMaterial({ color: livery.stripe });
  const accentMat = new THREE.MeshBasicMaterial({ color: livery.accent });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.7 });
  const winMat = new THREE.MeshStandardMaterial({
    color: skyPhase.windowColor,
    emissive: skyPhase.windowEmissive,
    emissiveIntensity: skyPhase.phase === 'day' ? 0 : 0.75,
    roughness: 0.2,
    metalness: 0.6,
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: livery.door, roughness: 0.45 });

  // Underframe & Bogies
  const frame = new THREE.Mesh(new THREE.BoxGeometry(width - 0.14, 0.28, len - 0.2), darkMat);
  frame.position.set(0, 0.48, 0);
  g.add(frame);

  for (const bz of [-3.3, 3.3]) {
    const bogie = new THREE.Mesh(new THREE.BoxGeometry(width - 0.2, 0.32, 1.9), darkMat);
    bogie.position.set(0, 0.28, bz);
    g.add(bogie);
    for (const wz of [-0.62, 0.62]) {
      const axle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, width - 0.1, 10),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6 })
      );
      axle.rotation.z = Math.PI / 2;
      axle.position.set(0, 0.24, bz + wz);
      g.add(axle);
    }
  }

  // Main Coach Body
  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height - 0.35, len), bodyMat);
  body.position.set(0, 1.68, 0);
  g.add(body);

  // Curved / Crowned Silver Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.28, len + 0.02), roofMat);
  roof.position.set(0, 2.88, 0);
  g.add(roof);

  // Roof AC Pods / Exhaust Units
  for (const pz of [-2.8, 2.8]) {
    const pod = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.22, isLead ? 1.5 : 1.75),
      new THREE.MeshStandardMaterial({ color: isLead ? livery.body : 0x64748b, roughness: 0.5 })
    );
    pod.position.set(0, 3.09, pz);
    g.add(pod);
  }

  // Side Stripes
  for (const side of [-1, 1]) {
    const sx = side * (width / 2 + 0.01);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.24, len + 0.01), stripeMat);
    band.position.set(sx, 1.05, 0);
    g.add(band);

    const topTrim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, len + 0.01), accentMat);
    topTrim.position.set(sx, 2.52, 0);
    g.add(topTrim);

    // Double Sliding Doors (Near Ends)
    for (const dz of [-len / 2 + 1.05, len / 2 - 1.05]) {
      if (isLead && dz < 0) continue;
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.85, 1.1), doorMat);
      door.position.set(sx, 1.56, dz);
      g.add(door);
      const slit = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.82, 0.05), darkMat);
      slit.position.set(sx, 1.56, dz);
      g.add(slit);
      const dWin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.42), winMat);
      dWin.position.set(sx, 1.98, dz - 0.26);
      const dWin2 = dWin.clone();
      dWin2.position.z = dz + 0.26;
      g.add(dWin, dWin2);
    }

    // Recessed Side Windows
    const winPositions = isLead ? [-1.5, 0.2, 1.9] : [-2.6, -1.3, 0, 1.3, 2.6];
    for (const wz of winPositions) {
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.72, 0.96), winMat);
      wMesh.position.set(sx, 1.92, wz);
      g.add(wMesh);
    }
  }

  // Lead Locomotive Nose + Windshield + Pantograph + Headlamp Cone
  if (isLead) {
    const nose = new THREE.Mesh(
      new THREE.CylinderGeometry(width * 0.48, width * 0.52, 2.15, 12, 1, false, Math.PI / 2, Math.PI),
      bodyMat
    );
    nose.position.set(0, 1.68, -len / 2 + 0.05);
    g.add(nose);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(width - 0.36, 0.72, 0.2), winMat);
    windshield.position.set(0, 2.12, -len / 2 - 0.45);
    g.add(windshield);

    const cap = new THREE.Mesh(new THREE.BoxGeometry(width - 0.24, 0.26, 0.9), roofMat);
    cap.position.set(0, 2.86, -len / 2 - 0.15);
    g.add(cap);

    // Raised Single-Arm Pantograph touching catenary
    const pantoBase = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 1.1), darkMat);
    pantoBase.position.set(0, 3.06, -0.4);
    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.65, 0.08), darkMat);
    arm1.rotation.x = 0.55;
    arm1.position.set(0, 3.72, -0.1);
    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.55, 0.08), darkMat);
    arm2.rotation.x = -0.58;
    arm2.position.set(0, 4.78, -0.35);
    const collector = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.06, 0.18), darkMat);
    collector.position.set(0, 5.26, -0.78);
    g.add(pantoBase, arm1, arm2, collector);

    // Headlamp + Beam Cone
    const lamp = new THREE.Mesh(
      new THREE.CircleGeometry(0.22, 12),
      new THREE.MeshBasicMaterial({ color: 0xfef9c3 })
    );
    lamp.rotation.y = Math.PI;
    lamp.position.set(0, 2.66, -len / 2 - 0.62);
    g.add(lamp);

    if (skyPhase.lampIntensity > 0) {
      const beam = new THREE.Mesh(
        new THREE.ConeGeometry(4.5, 22, 16, 1, true),
        new THREE.MeshBasicMaterial({
          color: 0xfef3c7,
          transparent: true,
          opacity: 0.11 * skyPhase.lampIntensity,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      beam.rotation.x = -Math.PI / 2;
      beam.position.set(0, 1.55, -len / 2 - 11.4);
      g.add(beam);
    }
  } else {
    // Black Rubber Vestibule Bellows connecting coaches
    const bellow = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.02, 0.56), darkMat);
    bellow.position.set(0, 1.62, -len / 2 - 0.28);
    g.add(bellow);
  }

  return g;
}

export async function mountRide3DScene(stageEl, { trainData, getCameraMode }) {
  if (!stageEl || typeof window === 'undefined') return () => {};

  let THREE;
  let OrbitControls = null;
  try {
    THREE = await import(/* @vite-ignore */ THREE_CDN);
  } catch {
    stageEl.innerHTML = `<div style="display:flex;height:100%;align-items:center;justify-content:center;color:#94a3b8;font-size:0.85rem;">3D Chase View requires WebGL &amp; Three.js CDN.</div>`;
    return () => {};
  }
  try {
    const mod = await import(/* @vite-ignore */ ORBIT_CDN);
    OrbitControls = mod.OrbitControls || null;
  } catch {
    OrbitControls = null;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch {
    stageEl.innerHTML = `<div style="display:flex;height:100%;align-items:center;justify-content:center;color:#94a3b8;">WebGL unavailable in this browser.</div>`;
    return () => {};
  }

  const skyPhase = getISTTimePhase(new Date());
  const liveryKey = classifyTrainLivery(trainData);
  const livery = LIVERY_SPECS[liveryKey];
  const w = stageEl.clientWidth || window.innerWidth || 1280;
  const h = stageEl.clientHeight || window.innerHeight || 720;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  stageEl.innerHTML = '';
  stageEl.appendChild(renderer.domElement);

  // Floating minimal 3D telemetry HUD
  const hud = document.createElement('div');
  hud.className = 'radar-3d-hud';
  const live = trainData?.live ?? {};
  hud.innerHTML = `
    <strong>${trainData?.trainNo || 'TRAIN'} &mdash; ${trainData?.trainName || livery.label}</strong>
    <span>${livery.label} &middot; ${skyPhase.label}</span>
    <span>At ${live.currentStationName || live.currentStation || 'Corridor'}${live.speedKmh ? ` &middot; ${live.speedKmh} km/h` : ''}</span>
  `;
  stageEl.appendChild(hud);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(skyPhase.fogHex);
  scene.fog = new THREE.FogExp2(skyPhase.fogHex, skyPhase.fogDensity);

  // Sky Dome
  const skyTex = buildSkyTexture(THREE, skyPhase);
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(280, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex || undefined, color: skyTex ? 0xffffff : skyPhase.skyTop, side: THREE.BackSide, fog: false })
  );
  scene.add(skyDome);

  // Lights
  scene.add(new THREE.HemisphereLight(skyPhase.hemiSky, skyPhase.hemiGround, skyPhase.hemiIntensity));
  const dirLight = new THREE.DirectionalLight(skyPhase.dirColor, skyPhase.dirIntensity);
  dirLight.position.set(28, 42, 18);
  scene.add(dirLight);

  // Multi-patch textured plains ground
  const groundTex = buildGroundTexture(THREE, skyPhase.groundTint);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(520, 520),
    new THREE.MeshLambertMaterial({ map: groundTex || undefined, color: groundTex ? 0xffffff : LANDUSE_PALETTE.farmland })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.18;
  scene.add(ground);

  // Build Curved Dual-Track Corridor using CatmullRomCurve3
  const curvePts = [];
  for (let z = 130; z >= -220; z -= 14) {
    curvePts.push(new THREE.Vector3(computeTrackCurveX(z, 0.0012), 0, z));
  }
  const mainCurve = new THREE.CatmullRomCurve3(curvePts);

  const railMat = new THREE.MeshStandardMaterial({ color: LANDUSE_PALETTE.rail, metalness: 0.72, roughness: 0.3 });
  const ballastMat = new THREE.MeshLambertMaterial({ color: LANDUSE_PALETTE.ballast });
  const sleeperMat = new THREE.MeshLambertMaterial({ color: LANDUSE_PALETTE.sleeper });

  const trackOffsets = [0, -4.6];
  const sleeperGeo = new THREE.BoxGeometry(2.55, 0.09, 0.28);
  const sleeperCount = 150;
  const dummy = new THREE.Object3D();
  const sleeperGroups = [];

  for (const xOff of trackOffsets) {
    const offsetPts = curvePts.map((p) => new THREE.Vector3(p.x + xOff, p.y - 0.08, p.z));
    const bedCurve = new THREE.CatmullRomCurve3(offsetPts);
    const bed = new THREE.Mesh(new THREE.TubeGeometry(bedCurve, 90, 1.55, 4, false), ballastMat);
    bed.scale.y = 0.14;
    bed.position.y = -0.05;
    scene.add(bed);

    for (const rSide of [-0.84, 0.84]) {
      const rPts = curvePts.map((p) => new THREE.Vector3(p.x + xOff + rSide, 0.06, p.z));
      const rCurve = new THREE.CatmullRomCurve3(rPts);
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(rCurve, 90, 0.055, 5, false), railMat));
    }

    const inst = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
    sleeperGroups.push({ inst, xOff });
    scene.add(inst);
  }

  // OHE Electrification Masts & Sagging Dual Catenary Wires
  const mastMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.4 });
  const wireMat = new THREE.LineBasicMaterial({ color: 0x0f172a });
  const mastPositions = [];

  for (let t = 0.04; t <= 0.96; t += 0.065) {
    const pt = mainCurve.getPoint(t);
    const tan = mainCurve.getTangent(t);
    const yaw = Math.atan2(tan.x, tan.z);

    const gMast = new THREE.Group();
    gMast.position.set(pt.x, 0, pt.z);
    gMast.rotation.y = yaw;

    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.24, 6.4, 0.24), mastMat);
    pole.position.set(2.35, 3.2, 0);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.13, 0.13), mastMat);
    arm.position.set(1.05, 5.75, 0);
    const diag = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.08), mastMat);
    diag.rotation.z = 0.42;
    diag.position.set(1.35, 5.1, 0);
    gMast.add(pole, arm, diag);
    scene.add(gMast);

    mastPositions.push(new THREE.Vector3(pt.x, 5.3, pt.z));
  }

  // Continuous Contact Wire + Sagging Catenary Wire
  for (let i = 0; i < mastPositions.length - 1; i += 1) {
    const p1 = mastPositions[i];
    const p2 = mastPositions[i + 1];
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p1, p2]), wireMat));

    const sagPts = [];
    for (let s = 0; s <= 10; s += 1) {
      const f = s / 10;
      const sag = 0.85 - 4 * 0.42 * f * (1 - f);
      sagPts.push(new THREE.Vector3().lerpVectors(p1, p2, f).add(new THREE.Vector3(0, sag, 0)));
    }
    scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(sagPts), wireMat));
  }

  // Station Platform & Yellow Signboard (shown when at halt or alongside mid-distance)
  if (live.isHalt || live.currentStation) {
    const platGroup = new THREE.Group();
    const px = computeTrackCurveX(-22, 0.0012);
    platGroup.position.set(px + 3.9, 0, -22);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.9, 64), new THREE.MeshLambertMaterial({ color: 0x9ca3af }));
    deck.position.y = 0.42;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 64), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
    strip.position.set(-1.92, 0.89, 0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 40), new THREE.MeshLambertMaterial({ color: 0x64748b }));
    roof.position.set(0, 4.1, 0);
    platGroup.add(deck, strip, roof);

    const signTex = buildSignboardTexture(THREE, live.currentStationName || live.currentStation);
    if (signTex) {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(3.3, 1.05, 0.16),
        new THREE.MeshBasicMaterial({ map: signTex })
      );
      board.position.set(-0.2, 2.35, -18);
      platGroup.add(board);
    }
    scene.add(platGroup);
  }

  // Distant Clustered Trees via InstancedMesh (smooth 60 FPS!)
  const treeCount = 95;
  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.26, 2.2, 6),
    new THREE.MeshLambertMaterial({ color: 0x5c4033 }),
    treeCount
  );
  const crownInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1.65, 1),
    new THREE.MeshLambertMaterial({ color: LANDUSE_PALETTE.forest }),
    treeCount
  );
  for (let i = 0; i < treeCount; i += 1) {
    const side = i % 2 === 0 ? -1 : 1;
    const dist = 16 + ((i * 29) % 130);
    const tz = -195 + ((i * 47) % 300);
    const tx = computeTrackCurveX(tz, 0.0012) + side * dist;
    const sc = 0.7 + ((i * 13) % 7) * 0.12;
    dummy.position.set(tx, 1.0 * sc, tz);
    dummy.scale.set(sc, sc, sc);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.1 * sc, tz);
    dummy.scale.set(sc * 1.05, sc * 0.92, sc);
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
  }
  scene.add(trunkInst, crownInst);

  // Train Consist (1 Lead + 7 Detailed Coaches aligned along curve)
  const trainGroup = new THREE.Group();
  const coaches = [];
  for (let i = 0; i < 8; i += 1) {
    const c = buildCoachMesh(THREE, livery, skyPhase, i === 0);
    trainGroup.add(c);
    coaches.push(c);
  }
  const trainStartZ = 18;
  coaches.forEach((c, idx) => {
    const z = trainStartZ + idx * 10.95;
    const cx = computeTrackCurveX(z, 0.0012);
    const dx = computeTrackCurveX(z - 1, 0.0012) - computeTrackCurveX(z + 1, 0.0012);
    c.position.set(cx, 0, z);
    c.rotation.y = Math.atan2(dx, -2) + Math.PI;
  });
  scene.add(trainGroup);

  // Camera + OrbitControls
  const camera = new THREE.PerspectiveCamera(46, w / h, 0.2, 420);
  camera.position.set(6.8, 6.4, 34);
  const controls = OrbitControls ? new OrbitControls(camera, renderer.domElement) : null;
  if (controls) {
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;
    controls.minDistance = 8;
    controls.maxDistance = 85;
    controls.target.set(0, 2.0, 12);
  }

  let lastCamMode = '';
  let scrollPhase = 0;
  let animId = 0;

  const updateSleepers = () => {
    for (const { inst, xOff } of sleeperGroups) {
      for (let i = 0; i < sleeperCount; i += 1) {
        const z = -195 + ((i * 2.15 + scrollPhase) % 322);
        const cx = computeTrackCurveX(z, 0.0012);
        const dx = computeTrackCurveX(z - 1, 0.0012) - computeTrackCurveX(z + 1, 0.0012);
        dummy.position.set(cx + xOff, 0.01, z);
        dummy.rotation.set(0, Math.atan2(dx, -2), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    }
  };
  updateSleepers();

  const onResize = () => {
    const nw = stageEl.clientWidth || window.innerWidth || 1280;
    const nh = stageEl.clientHeight || window.innerHeight || 720;
    camera.aspect = nw / nh;
    camera.updateProjectionMatrix();
    renderer.setSize(nw, nh);
  };
  window.addEventListener('resize', onResize);

  const animate = () => {
    animId = window.requestAnimationFrame(animate);
    scrollPhase = (scrollPhase + (live.isHalt ? 0 : 0.42)) % 2.15;
    updateSleepers();

    const mode = getCameraMode ? getCameraMode() : 'chase';
    if (mode !== 'free' || mode !== lastCamMode) {
      if (mode === 'chase') {
        camera.position.lerp(new THREE.Vector3(6.8, 6.4, 34), 0.06);
        const tgt = new THREE.Vector3(-1.2, 2.0, -8);
        if (controls) controls.target.lerp(tgt, 0.06);
        else camera.lookAt(tgt);
      } else if (mode === 'front') {
        camera.position.lerp(new THREE.Vector3(-2.5, 4.4, 2.0), 0.06);
        const tgt = new THREE.Vector3(0, 1.8, 22);
        if (controls) controls.target.lerp(tgt, 0.06);
        else camera.lookAt(tgt);
      } else if (mode === 'side') {
        camera.position.lerp(new THREE.Vector3(24, 5.2, 26), 0.06);
        const tgt = new THREE.Vector3(0, 1.8, 26);
        if (controls) controls.target.lerp(tgt, 0.06);
        else camera.lookAt(tgt);
      }
      lastCamMode = mode;
    }

    if (controls) controls.update();
    renderer.render(scene, camera);
  };
  animate();

  return () => {
    window.cancelAnimationFrame(animId);
    window.removeEventListener('resize', onResize);
    if (controls) controls.dispose();
    skyTex?.dispose?.();
    groundTex?.dispose?.();
    renderer.dispose();
  };
}
