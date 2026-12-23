import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { WallBox } from "./walls";

/**
 * Draws traced walls as boxes in `container`, which the person can turn and
 * zoom. Returns a way to change their height and thickness, and to clean up.
 */
export function drawWalls(container: HTMLElement, boxes: WallBox[]) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setClearColor("#eef3f8");
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#9db6cf", 2));
  const sun = new THREE.DirectionalLight("#ffffff", 1.5);
  sun.position.set(10, 20, 8);
  scene.add(sun);

  const reach = Math.max(
    4,
    ...boxes.map((b) => Math.hypot(b.x, b.z) + b.length / 2),
  );
  // About a metre per square, but never more than 100 squares, so a huge
  // plan cannot ask for millions of lines.
  const size = reach * 2.5;
  scene.add(
    new THREE.GridHelper(
      size,
      Math.min(100, Math.ceil(size)),
      "#9db6cf",
      "#d6e2ee",
    ),
  );

  const material = new THREE.MeshStandardMaterial({ color: "#f3f6f9" });
  const edges = new THREE.LineBasicMaterial({ color: "#16324f" });
  const group = new THREE.Group();
  scene.add(group);

  function build(height: number, thickness: number) {
    for (const child of [...group.children]) {
      group.remove(child);
      if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments)
        child.geometry.dispose();
    }
    for (const box of boxes) {
      // A little longer than the line, so walls overlap at the corners.
      const geometry = new THREE.BoxGeometry(
        box.length + thickness,
        height,
        thickness,
      );
      const wall = new THREE.Mesh(geometry, material);
      wall.position.set(box.x, height / 2, box.z);
      wall.rotation.y = -box.angle;
      const outline = new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        edges,
      );
      outline.position.copy(wall.position);
      outline.rotation.copy(wall.rotation);
      group.add(wall, outline);
    }
  }

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, reach * 20);
  camera.position.set(reach * 1.2, reach * 1.1, reach * 1.4);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 1, 0);
  controls.update();

  function resize() {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const sizes = new ResizeObserver(resize);
  sizes.observe(container);
  resize();
  renderer.setAnimationLoop(() => renderer.render(scene, camera));

  return {
    build,
    dispose() {
      renderer.setAnimationLoop(null);
      sizes.disconnect();
      controls.dispose();
      build(0, 0);
      material.dispose();
      edges.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
