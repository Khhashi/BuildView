import * as THREE from "three";

/** Line segments per building system, in centimetres: x1 y1 z1 x2 y2 z2 … */
export type HeroEdges = Record<string, number[]>;

const COLOURS: Record<string, string> = {
  Architecture: "#e3eaf1",
  Structure: "#9db6cf",
  HVAC: "#e8a317",
};

/** Radius in metres of a sphere around every point, centred on the origin. */
export function sceneRadius(edges: HeroEdges) {
  let largest = 0;
  for (const values of Object.values(edges)) {
    for (let i = 0; i + 2 < values.length; i += 3) {
      const [x = 0, y = 0, z = 0] = values.slice(i, i + 3);
      largest = Math.max(largest, Math.hypot(x, y, z));
    }
  }
  return largest / 100;
}

/**
 * The building seen from the same corner as the 3D drawing, flattened to 2D
 * lines for an SVG. Used when the browser cannot draw WebGL.
 */
export function flatDrawing(edges: HeroEdges) {
  const radius = sceneRadius(edges) || 1;
  const eye = new THREE.Vector3(radius * 2, radius * 1.4, radius * 2);
  const forward = new THREE.Vector3(0, radius * 0.25, 0).sub(eye).normalize();
  const right = forward
    .clone()
    .cross(new THREE.Vector3(0, 1, 0))
    .normalize();
  const up = right.clone().cross(forward);
  const lines: Record<string, string> = {};
  for (const [system, values] of Object.entries(edges)) {
    const parts: string[] = [];
    for (let i = 0; i + 5 < values.length; i += 6) {
      const ends = [0, 3].map((o) => {
        const [x = 0, y = 0, z = 0] = values.slice(i + o, i + o + 3);
        const point = new THREE.Vector3(x, y, z).divideScalar(100).sub(eye);
        // SVG's y axis points down.
        return `${point.dot(right).toFixed(2)} ${(-point.dot(up)).toFixed(2)}`;
      });
      parts.push(`M${ends[0]}L${ends[1]}`);
    }
    lines[system] = parts.join("");
  }
  const half = radius * 1.05;
  return { lines, viewBox: `${-half} ${-half} ${half * 2} ${half * 2}` };
}

export const SYSTEM_COLOURS = COLOURS;

/**
 * Draws the building as line work in `container` and turns it slowly, unless
 * the person prefers less motion. Returns a function that stops and cleans up.
 * Throws if the browser cannot draw WebGL.
 */
export function drawHero(container: HTMLElement, edges: HeroEdges) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const building = new THREE.Group();
  for (const [system, values] of Object.entries(edges)) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(
        values.map((v) => v / 100),
        3,
      ),
    );
    const material = new THREE.LineBasicMaterial({
      color: COLOURS[system] ?? "#e3eaf1",
      transparent: true,
      opacity: system === "Architecture" ? 0.85 : 0.7,
    });
    building.add(new THREE.LineSegments(geometry, material));
  }
  scene.add(building);

  const radius = sceneRadius(edges) || 1;
  const camera = new THREE.OrthographicCamera();
  camera.position.set(radius * 2, radius * 1.4, radius * 2);
  camera.lookAt(0, radius * 0.25, 0);

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height);
    const aspect = width / height;
    const half = radius * 1.05;
    camera.left = -half * Math.max(aspect, 1);
    camera.right = half * Math.max(aspect, 1);
    camera.top = half / Math.min(aspect, 1);
    camera.bottom = -half / Math.min(aspect, 1);
    camera.near = 0.1;
    camera.far = radius * 10;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  const sizes = new ResizeObserver(resize);
  sizes.observe(container);
  resize();

  // Turn only while on screen and when motion is welcome.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visible = true;
  const seen = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
  });
  seen.observe(container);
  // Turn by the time since the last frame, so a pause does not make it jump.
  let last: number | null = null;
  renderer.setAnimationLoop((time) => {
    const elapsed = last === null ? 0 : time - last;
    last = time;
    if (!visible || still.matches) return;
    building.rotation.y += elapsed / 9000;
    renderer.render(scene, camera);
  });

  return () => {
    renderer.setAnimationLoop(null);
    sizes.disconnect();
    seen.disconnect();
    building.traverse((part) => {
      if (part instanceof THREE.LineSegments) {
        part.geometry.dispose();
        (part.material as THREE.Material).dispose();
      }
    });
    renderer.dispose();
    renderer.domElement.remove();
  };
}
