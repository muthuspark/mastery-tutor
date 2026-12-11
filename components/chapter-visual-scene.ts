import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { projectileMetrics, type ChapterVisual } from "@/lib/chapter-visuals";

export function mountChapterVisual(host: HTMLElement, visual: ChapterVisual, onUnavailable?: () => void) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.domElement.setAttribute("aria-label", visual.title);
  renderer.domElement.setAttribute("role", "img");
  const contextLost = (event: Event) => { event.preventDefault(); onUnavailable?.(); };
  renderer.domElement.addEventListener("webglcontextlost", contextLost);
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 500);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = false;
  controls.enablePan = false;
  controls.minDistance = 3;
  controls.maxDistance = 220;
  // Leave vertical touch scrolling to the reading page; touch rotation uses two fingers.
  controls.touches.ONE = THREE.TOUCH.PAN;
  controls.touches.TWO = THREE.TOUCH.DOLLY_ROTATE;
  renderer.domElement.style.touchAction = "pan-y";
  let viewBounds: { width: number; height: number } | undefined;
  let marker: THREE.Mesh | undefined;
  let metrics: ReturnType<typeof projectileMetrics> | undefined;
  const ink = 0x3d3d3a;
  const secondary = 0x8b7355;
  const line = (points: THREE.Vector3[], color: number, dashed = false) => {
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    const material = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.3, gapSize: 0.15 }) : new THREE.LineBasicMaterial({ color });
    const object = new THREE.Line(geometry, material);
    object.computeLineDistances();
    scene.add(object);
  };
  const arrow = (from: THREE.Vector3, to: THREE.Vector3, color: number) => {
    const delta = to.clone().sub(from);
    if (delta.length() > 0) scene.add(new THREE.ArrowHelper(delta.clone().normalize(), from, delta.length(), color, 0.35, 0.2));
  };
  if (visual.type === "projectile") {
    metrics = projectileMetrics(visual.speed, visual.angle);
    const { vx, vy, duration } = metrics;
    const span = 92;
    // Keep the physical scale fixed as speed/angle change so comparisons remain honest.
    viewBounds = { width: 102, height: 55 };
    line([new THREE.Vector3(-1, 0, 0), new THREE.Vector3(94, 0, 0)], secondary);
    line(Array.from({ length: 101 }, (_, i) => {
      const time = duration * i / 100;
      return new THREE.Vector3(vx * time, Math.max(0, vy * time - 0.5 * 9.81 * time * time), 0);
    }), ink);
    marker = new THREE.Mesh(new THREE.SphereGeometry(span * 0.009, 16, 12), new THREE.MeshBasicMaterial({ color: secondary }));
    scene.add(marker);
    controls.target.set(46, 23, 0);
    camera.position.set(46, 23, 150);
    controls.enableRotate = false;
  } else if (visual.type === "vectors") {
    const origin = new THREE.Vector3();
    const a = new THREE.Vector3(...visual.a, 0);
    const b = new THREE.Vector3(...visual.b, 0);
    const sum = a.clone().add(b);
    const extent = Math.max(5, Math.abs(a.x), Math.abs(a.y), Math.abs(b.x), Math.abs(b.y), Math.abs(sum.x), Math.abs(sum.y)) * 1.15;
    line([new THREE.Vector3(-extent, 0, 0), new THREE.Vector3(extent, 0, 0)], 0xcccbc8);
    line([new THREE.Vector3(0, -extent, 0), new THREE.Vector3(0, extent, 0)], 0xcccbc8);
    // A's projections show how perpendicular components reconstruct the diagonal.
    line([origin, new THREE.Vector3(a.x, 0, 0), a, new THREE.Vector3(0, a.y, 0), origin], secondary, true);
    arrow(origin, a, secondary);
    arrow(a, sum, secondary);
    arrow(origin, sum, ink);
    line([origin, b, sum], secondary, true);
    viewBounds = { width: extent * 2.2, height: extent * 2.2 };
    camera.position.set(0, 0, 35);
    controls.enableRotate = false;
  } else {
    const size = visual.size;
    const geometry = visual.shape === "cube" ? new THREE.BoxGeometry(size * 2, size * 2, size * 2)
      : visual.shape === "sphere" ? new THREE.SphereGeometry(size, 32, 20)
      : visual.shape === "cylinder" ? new THREE.CylinderGeometry(size, size, size * 2, 32)
      : new THREE.ConeGeometry(size, size * 2, 32);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: 0xe3dacc, roughness: 0.85 }));
    scene.add(mesh);
    scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 25), new THREE.LineBasicMaterial({ color: ink })));
    scene.add(new THREE.HemisphereLight(0xfaf9f5, 0x87867f, 2));
    const light = new THREE.DirectionalLight(0xfaf9f5, 3);
    light.position.set(3, 5, 4);
    scene.add(light);
    camera.position.set(9, 7, 11);
  }
  const render = () => renderer.render(scene, camera);
  const resize = () => {
    const width = Math.max(host.clientWidth, 1);
    const height = Math.max(host.clientHeight, 1);
    renderer.setSize(width, height);
    camera.aspect = width / height;
    if (viewBounds) camera.position.z = Math.max(viewBounds.height / 2, viewBounds.width / (2 * camera.aspect)) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.08;
    camera.updateProjectionMatrix();
    render();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  controls.addEventListener("change", render);
  controls.update();
  resize();
  return {
    progress(value: number) {
      if (marker && metrics) {
        const time = value * metrics.duration;
        marker.position.set(metrics.vx * time, Math.max(0, metrics.vy * time - 0.5 * 9.81 * time * time), 0);
        render();
      }
    },
    rotate() { camera.position.applyAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 8); controls.update(); },
    dispose() {
      renderer.domElement.removeEventListener("webglcontextlost", contextLost);
      observer.disconnect();
      controls.dispose();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse(object => {
        const mesh = object as THREE.Mesh;
        if (mesh.geometry) geometries.add(mesh.geometry);
        if (mesh.material) for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
