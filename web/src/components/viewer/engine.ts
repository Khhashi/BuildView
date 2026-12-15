import * as OBC from "@thatopen/components";
import * as THREE from "three";
import { ModelLoadError, type LoadStage } from "./progress";
import { views, type Projection, type ViewName } from "./views";

/** Files copied into public/vendor/ by scripts/copy-viewer-assets.mjs. */
const WORKER_URL = "/vendor/thatopen/worker.mjs";
const WASM_PATH = "/vendor/web-ifc/";

export type ModelSource = {
  name: string;
  url: string;
};

export type StageCallback = (stage: LoadStage, fraction: number | null) => void;

export type Viewer = {
  /** Downloads an IFC file and adds it to the scene. */
  loadIfc: (source: ModelSource, onStage?: StageCallback) => Promise<void>;
  /** Moves the camera so every loaded model is in view. */
  fitAll: (animate?: boolean) => Promise<void>;
  /** Looks at the models from a fixed direction, e.g. from above. */
  setView: (view: ViewName) => Promise<void>;
  setProjection: (projection: Projection) => Promise<void>;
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

  // Models draw with the active camera, which changes with the projection.
  world.camera.projection.onChanged.add(
    (camera: THREE.PerspectiveCamera | THREE.OrthographicCamera) => {
      for (const model of fragments.list.values()) model.useCamera(camera);
      void fragments.core.update(true);
    },
  );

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

  async function loadIfc({ name, url }: ModelSource, onStage?: StageCallback) {
    onStage?.("downloading", 0);
    const bytes = await download(url, name, (fraction) =>
      onStage?.("downloading", fraction),
    );
    onStage?.("converting", 0);
    // `true` lines up models from the same project, e.g. architecture and HVAC.
    await ifcLoader.load(bytes, true, name, {
      processData: {
        progressCallback: (fraction) => onStage?.("converting", fraction),
      },
    });
  }

  function modelsBox() {
    const box = new THREE.Box3();
    for (const model of fragments.list.values()) box.union(model.box);
    return box;
  }

  async function fitAll(animate = false) {
    const box = modelsBox();
    if (box.isEmpty()) return;
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    await world.camera.controls.fitToSphere(sphere, animate);
  }

  async function setView(view: ViewName) {
    const { azimuth, polar } = views[view].angles;
    await world.camera.controls.rotateTo(azimuth, polar, true);
    await fitAll(true);
  }

  async function setProjection(projection: Projection) {
    await world.camera.projection.set(projection);
  }

  return {
    loadIfc,
    fitAll,
    setView,
    setProjection,
    dispose: () => components.dispose(),
  };
}

/** Downloads a file and reports how much has arrived, if the size is known. */
async function download(
  url: string,
  name: string,
  onProgress: (fraction: number | null) => void,
): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new ModelLoadError(
      response.status === 404
        ? `The file for ${name} was not found.`
        : `The file for ${name} could not be downloaded (error ${response.status}).`,
    );
  }

  const total = Number(response.headers.get("Content-Length")) || null;
  if (!response.body || total === null) {
    onProgress(null);
    return new Uint8Array(await response.arrayBuffer());
  }

  // Content-Length is the compressed size if the server zips the file,
  // so collect the parts instead of filling a buffer of that size.
  const chunks: Uint8Array[] = [];
  const reader = response.body.getReader();
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    onProgress(Math.min(1, received / total));
  }

  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}
