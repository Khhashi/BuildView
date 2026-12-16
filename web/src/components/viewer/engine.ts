import * as OBC from "@thatopen/components";
import * as THREE from "three";

/** Files copied into public/vendor/ by scripts/copy-viewer-assets.mjs. */
const WORKER_URL = "/vendor/thatopen/worker.mjs";
const WASM_PATH = "/vendor/web-ifc/";

export type ModelSource = {
  name: string;
  url: string;
};

export type Viewer = {
  /** Downloads an IFC file and adds it to the scene. */
  loadIfc: (source: ModelSource) => Promise<void>;
  /** Moves the camera so every loaded model is in view. */
  fitAll: () => Promise<void>;
  dispose: () => void;
};

type World = OBC.SimpleWorld<
  OBC.SimpleScene,
  OBC.OrthoPerspectiveCamera,
  OBC.SimpleRenderer
>;

/** Creates a 3D scene inside `container`. Runs only in the browser. */
export async function createViewer(container: HTMLElement): Promise<Viewer> {
  const components = new OBC.Components();
  const world: World = components.get(OBC.Worlds).create();

  world.scene = new OBC.SimpleScene(components);
  world.scene.setup();
  world.scene.three.background = null;
  world.renderer = new OBC.SimpleRenderer(components, container);
  world.camera = new OBC.OrthoPerspectiveCamera(components);
  components.init();
  components.get(OBC.Grids).create(world);

  const fragments = components.get(OBC.FragmentsManager);
  fragments.init(WORKER_URL);

  // Fragments only stream in the detail the camera can see, so ask for an
  // update whenever the camera stops moving.
  world.camera.controls.addEventListener("rest", () => {
    void fragments.core.update(true);
  });

  fragments.list.onItemSet.add(({ value: model }) => {
    model.useCamera(world.camera.three);
    world.scene.three.add(model.object);
    void fragments.core.update(true);
  });

  const ifcLoader = components.get(OBC.IfcLoader);
  await ifcLoader.setup({
    autoSetWasm: false,
    wasm: { path: WASM_PATH, absolute: true },
  });

  async function loadIfc({ name, url }: ModelSource) {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Could not download ${name} (HTTP ${response.status}).`);
    }
    const bytes = new Uint8Array(await response.arrayBuffer());
    // `true` lines up models from the same project, e.g. architecture and HVAC.
    await ifcLoader.load(bytes, true, name);
  }

  async function fitAll() {
    const box = new THREE.Box3();
    for (const model of fragments.list.values()) {
      box.union(model.box);
    }
    if (box.isEmpty()) {
      return;
    }
    // Look from a corner and from above, then zoom to fit.
    await world.camera.controls.rotateTo(Math.PI / 4, Math.PI / 3, false);
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    await world.camera.controls.fitToSphere(sphere, false);
  }

  return {
    loadIfc,
    fitAll,
    dispose: () => components.dispose(),
  };
}
