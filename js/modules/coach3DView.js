import { getTranslation } from '../i18n/index.js';
import { railwayStore } from '../state/store.js';
import { escapeHtml } from '../utils/dom.js';

const THREE_CDN_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

let activeSceneCleanup = null;

export function getCoachDensityInfo(coach) {
  const total = Math.max(1, Number(coach.totalBerths || coach.berths?.length || 1));
  const vacant = Number(coach.vacantCount ?? 0);
  const ratio = vacant / total;
  const occupancyPercent = Math.round(((total - vacant) / total) * 100);

  if (vacant === 0) {
    return { tier: 'CROWDED', colorHex: 0xff4d6d, cssColor: '#ff4d6d', occupancyPercent };
  }
  if (ratio < 0.15) {
    return { tier: 'MODERATE', colorHex: 0xf59e0b, cssColor: '#f59e0b', occupancyPercent };
  }
  return { tier: 'HIGH', colorHex: 0x00e5ff, cssColor: '#00e5ff', occupancyPercent };
}

export function dispose3DScene() {
  if (typeof activeSceneCleanup === 'function') {
    activeSceneCleanup();
    activeSceneCleanup = null;
  }
}

async function mountThreeWireframeRake(hostEl, coaches, selectedCoachName, onCoachFocus) {
  dispose3DScene();

  if (!hostEl || typeof window === 'undefined') return;

  let THREE;
  try {
    THREE = await import(/* @vite-ignore */ THREE_CDN_URL);
  } catch {
    hostEl.innerHTML = `<div class="twin3d-fallback-msg">3D WebGL engine offline — telemetry overlay active.</div>`;
    return;
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    hostEl.innerHTML = `<div class="twin3d-fallback-msg">WebGL not supported in this browser — telemetry overlay active.</div>`;
    return;
  }

  const width = hostEl.clientWidth || 720;
  const height = hostEl.clientHeight || 420;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(width, height);
  hostEl.innerHTML = '';
  hostEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 200);

  const grid = new THREE.GridHelper(90, 45, 0x00e5ff, 0x102a4d);
  grid.position.y = -1.25;
  grid.material.opacity = 0.35;
  grid.material.transparent = true;
  scene.add(grid);

  const coachSpacing = 4.9;
  const startX = -((coaches.length - 1) * coachSpacing) / 2;

  const coachMeshes = [];
  const disposables = [];

  coaches.forEach((coach, idx) => {
    const density = getCoachDensityInfo(coach);
    const isSelected = coach.coachName === selectedCoachName;
    const x = startX + idx * coachSpacing;

    const group = new THREE.Group();
    group.position.set(x, 0, 0);

    const bodyGeo = new THREE.BoxGeometry(4.1, 1.55, 1.45);
    const fillMat = new THREE.MeshBasicMaterial({
      color: density.colorHex,
      transparent: true,
      opacity: isSelected ? 0.24 : 0.1,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, fillMat);
    bodyMesh.userData = { coachName: coach.coachName };
    group.add(bodyMesh);
    coachMeshes.push(bodyMesh);

    const edgesGeo = new THREE.EdgesGeometry(bodyGeo);
    const lineMat = new THREE.LineBasicMaterial({
      color: density.colorHex,
      transparent: true,
      opacity: isSelected ? 1.0 : 0.72,
    });
    const wireframe = new THREE.LineSegments(edgesGeo, lineMat);
    group.add(wireframe);

    disposables.push(bodyGeo, fillMat, edgesGeo, lineMat);
    scene.add(group);
  });

  const selectedIdx = Math.max(
    0,
    coaches.findIndex((c) => c.coachName === selectedCoachName)
  );
  const targetX = startX + selectedIdx * coachSpacing;
  const targetLook = new THREE.Vector3(targetX, 0, 0);
  const desiredCamPos = new THREE.Vector3(targetX + 3.8, 3.6, 8.2);
  camera.position.copy(desiredCamPos);
  camera.lookAt(targetLook);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();

  function onPointerClick(event) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(coachMeshes, false);
    if (hits.length > 0) {
      const hitName = hits[0].object.userData?.coachName;
      if (hitName) onCoachFocus(hitName);
    }
  }

  function onResize() {
    const w = hostEl.clientWidth || 720;
    const h = hostEl.clientHeight || 420;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  }

  renderer.domElement.addEventListener('click', onPointerClick);
  window.addEventListener('resize', onResize);

  let animId = 0;
  function animate() {
    animId = window.requestAnimationFrame(animate);
    camera.position.lerp(desiredCamPos, 0.08);
    camera.lookAt(targetLook);
    renderer.render(scene, camera);
  }
  animate();

  activeSceneCleanup = () => {
    window.cancelAnimationFrame(animId);
    renderer.domElement.removeEventListener('click', onPointerClick);
    window.removeEventListener('resize', onResize);
    for (const item of disposables) {
      item.dispose?.();
    }
    renderer.dispose();
  };
}

export function renderCoach3DView(container, state, { onOpen2DCoach }) {
  const coaches = state.chartData?.coaches;
  if (!Array.isArray(coaches) || coaches.length === 0) {
    dispose3DScene();
    container.innerHTML = '';
    return;
  }

  const t = getTranslation(state.language);
  const activeCoach =
    coaches.find((c) => c.coachName === state.selectedCoachName) ?? coaches[0];
  const density = getCoachDensityInfo(activeCoach);

  container.innerHTML = `
    <div class="twin3d-stage" data-testid="twin3d-stage">
      <div class="twin3d-canvas-host" id="twin3d-canvas-host"></div>

      <aside class="twin3d-overlay" aria-label="3D Coach Telemetry">
        <div class="twin3d-overlay__head">
          <span class="twin3d-overlay__title">${escapeHtml(activeCoach.coachName)} &middot; ${escapeHtml(activeCoach.classCode)}</span>
          <span class="twin3d-density-pill density--${density.tier}">${escapeHtml(density.tier)}</span>
        </div>

        <div class="twin3d-stats">
          <div class="twin3d-stat-box">
            <span class="twin3d-stat-label">${escapeHtml(t.phase3.vacantLabel)}</span>
            <span class="twin3d-stat-val">${escapeHtml(activeCoach.vacantCount)} / ${escapeHtml(activeCoach.totalBerths)}</span>
          </div>
          <div class="twin3d-stat-box">
            <span class="twin3d-stat-label">${escapeHtml(t.dashboard.occupancy)}</span>
            <span class="twin3d-stat-val">${escapeHtml(density.occupancyPercent)}%</span>
          </div>
        </div>

        <div class="heatmap-label">${escapeHtml(t.phase3.coachVisualizerTitle)} Heatmap</div>
        <div class="heatmap-dots" aria-label="Coach berth heatmap">
          ${(activeCoach.berths ?? [])
            .map(
              (b) =>
                `<span class="heatmap-dot heatmap-dot--${escapeHtml(b.status)}" title="#${escapeHtml(b.berthNo)} (${escapeHtml(b.status)})"></span>`
            )
            .join('')}
        </div>

        <button type="button" class="btn btn-primary" style="width: 100%; padding: 0.5rem 0.75rem; font-size: 0.76rem;" data-action="open-2d-coach">
          Open 2D Seat Map (${escapeHtml(activeCoach.coachName)})
        </button>
      </aside>

      <div class="twin3d-bottom-bar" role="tablist" aria-label="3D Coach Selector">
        ${coaches
          .map((c, idx) => {
            const cDensity = getCoachDensityInfo(c);
            const activeCls = c.coachName === activeCoach.coachName ? 'twin3d-pill--active' : '';
            return `
              <button
                type="button"
                class="twin3d-pill ${activeCls}"
                data-3d-coach="${escapeHtml(c.coachName)}"
                aria-selected="${c.coachName === activeCoach.coachName ? 'true' : 'false'}"
              >
                <span class="twin3d-pill__dot" style="background: ${cDensity.cssColor};"></span>
                <span>${idx + 1} | ${escapeHtml(c.coachName)}</span>
              </button>
            `;
          })
          .join('')}
      </div>
    </div>
  `;

  container.querySelector('[data-action="open-2d-coach"]')?.addEventListener('click', () => {
    dispose3DScene();
    onOpen2DCoach(activeCoach.coachName);
  });

  container.querySelectorAll('[data-3d-coach]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const name = btn.getAttribute('data-3d-coach');
      if (name) {
        railwayStore.selectCoach(name);
      }
    });
  });

  const hostEl = container.querySelector('#twin3d-canvas-host');
  mountThreeWireframeRake(hostEl, coaches, activeCoach.coachName, (clickedName) => {
    railwayStore.selectCoach(clickedName);
  });
}
