import * as OBC from "@thatopen/components";
import * as FRAGS from "@thatopen/fragments";
import * as THREE from "three";
import { ModelLoadError, type LoadStage } from "./progress";
import { sortFloorNames } from "./filters";
import { isClick, toModelIdMap, type Selection } from "./selection";
import { isMarkerName, itemName } from "./markers";
import { sectionPlane, type SectionAxis } from "./section";
import { views, type Projection, type ViewName } from "./views";

/** Colour for the selected object. */
const SELECTED_STYLE: FRAGS.MaterialDefinition = {
  color: new THREE.Color("#c026d3"),
  renderedFaces: FRAGS.RenderedFaces.TWO,
  opacity: 1,
  transparent: false,
};

/** First object in a clash: see-through, so an object inside it stays visible. */
const CLASH_FIRST_STYLE: FRAGS.MaterialDefinition = {
  ...SELECTED_STYLE,
  opacity: 0.45,
  transparent: true,
};

/** Colour for the second object in a clash. */
const OTHER_STYLE: FRAGS.MaterialDefinition = {
  ...SELECTED_STYLE,
  color: new THREE.Color("#2563eb"),
};

/** Everything else while a clash or change is shown: faint, so hidden objects show. */
const GHOST_STYLE: FRAGS.MaterialDefinition = {
  color: new THREE.Color("#cbd5e1"),
  renderedFaces: FRAGS.RenderedFaces.TWO,
  opacity: 0.12,
  transparent: true,
};

/** Colours for objects in a model comparison. */
const CHANGE_STYLES: Record<"added" | "changed", FRAGS.MaterialDefinition> = {
  added: { ...SELECTED_STYLE, color: new THREE.Color("#16a34a") },
  changed: { ...SELECTED_STYLE, color: new THREE.Color("#d97706") },
};

/** Removed objects, shown from the previous version: red and see-through. */
const REMOVED_STYLE: FRAGS.MaterialDefinition = {
  ...SELECTED_STYLE,
  color: new THREE.Color("#dc2626"),
  opacity: 0.6,
  transparent: true,
};

/** An object named by its model and IFC GlobalId, as in clash results. */
export type ObjectRef = { system: string; guid: string };

/** Files copied into public/vendor/ by scripts/copy-viewer-assets.mjs. */
const WORKER_URL = "/vendor/thatopen/worker.mjs";
const WASM_PATH = "/vendor/web-ifc/";

export type ModelSource = {
  name: string;
  url: string;
  /** Gets a new link just before the download, for links that expire. */
  freshUrl?: () => Promise<string>;
  /**
   * Set for the previous version of a system, e.g. "Architecture". It stays
   * hidden and is only used to show objects that the newest version removed.
   */
  previousOf?: string;
};

export type StageCallback = (stage: LoadStage, fraction: number | null) => void;

export type Viewer = {
  /** Downloads an IFC file and adds it to the scene. */
  loadIfc: (source: ModelSource, onStage?: StageCallback) => Promise<void>;
  /** Moves the camera so every loaded model is in view. */
  fitAll: (animate?: boolean) => Promise<void>;
  /** A PNG of what the 3D view shows now, or null if the browser cannot make one. */
  snapshot: () => Promise<Blob | null>;
  /** Looks at the models from a fixed direction, e.g. from above. */
  setView: (view: ViewName) => Promise<void>;
  setProjection: (projection: Projection) => Promise<void>;
  /** Highlights one object, or clears the highlight with `null`. */
  select: (selection: Selection | null) => Promise<void>;
  /** Names of the floors in all loaded models, lowest first. */
  listFloors: () => Promise<string[]>;
  /** Shows only one floor, or every floor with `null`. */
  showFloor: (floor: string | null) => Promise<void>;
  /** Names of the loaded models, which are the building systems here. */
  listSystems: () => string[];
  /** Shows or hides a whole model. Works together with the floor filter. */
  setSystemVisible: (system: string, visible: boolean) => Promise<void>;
  /** Highlights the two objects of a clash and zooms to them. False if not found. */
  showClash: (a: ObjectRef, b: ObjectRef) => Promise<boolean>;
  /** Highlights an added or changed object and zooms to it. False if not found. */
  showChange: (ref: ObjectRef, kind: "added" | "changed") => Promise<boolean>;
  /** Highlights the objects of a finding and zooms to them. False if none are found. */
  showObjects: (refs: ObjectRef[]) => Promise<boolean>;
  /** Cuts the models along an axis; `fraction` 0–1 says where. "off" removes it. */
  setSection: (axis: SectionAxis, fraction: number) => void;
  /** Shows an object the newest version removed, from the previous version. */
  showRemoved: (ref: ObjectRef) => Promise<boolean>;
  /** Attributes, type, property sets and quantities of one object. */
  getItemData: (selection: Selection) => Promise<FRAGS.ItemData | null>;
  dispose: () => void;
};

type World = OBC.SimpleWorld<
  OBC.SimpleScene,
  OBC.OrthoPerspectiveCamera,
  OBC.SimpleRenderer
>;

/** Creates a 3D scene inside `container`. Runs only in the browser. */
export async function createViewer(
  container: HTMLElement,
  options: { onSelect?: (selection: Selection | null) => void } = {},
): Promise<Viewer> {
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
    // The renderer keeps this array up to date with the section plane, so
    // clicks pass through what the section cuts away.
    model.useClippingPlanes(world.renderer!.clippingPlanes);
    world.scene.three.add(model.object);
    void fragments.core.update(true);
  });

  const ifcLoader = components.get(OBC.IfcLoader);
  await ifcLoader.setup({
    autoSetWasm: false,
    wasm: { path: WASM_PATH, absolute: true },
  });

  /** Previous versions by system, e.g. "Architecture" → "Architecture (previous)". */
  const previous = new Map<string, string>();

  async function loadIfc(
    { name, url, freshUrl, previousOf }: ModelSource,
    onStage?: StageCallback,
  ) {
    onStage?.("downloading", 0);
    const href = freshUrl ? await freshUrl() : url;
    const bytes = await download(href, name, (fraction) =>
      onStage?.("downloading", fraction),
    );
    onStage?.("converting", 0);
    // `true` lines up models from the same project, e.g. architecture and HVAC.
    await ifcLoader.load(bytes, true, name, {
      processData: {
        progressCallback: (fraction) => onStage?.("converting", fraction),
      },
    });
    if (previousOf) {
      previous.set(previousOf, name);
      const model = fragments.list.get(name);
      if (model) model.object.visible = false;
    }
    const model = fragments.list.get(name);
    const box = model && (await buildingBox(model).catch(() => null));
    if (box) buildingBoxes.set(name, box);
  }

  const isPrevious = (name: string) => [...previous.values()].includes(name);

  // Counts requests to show a removed object, so a slow one cannot show the
  // previous version after the person has moved on.
  let removedRequest = 0;

  /** Hides the previous versions again after a removed object was shown. */
  function hidePrevious() {
    removedRequest += 1;
    for (const name of previous.values()) {
      const model = fragments.list.get(name);
      if (model) model.object.visible = false;
    }
  }

  // Boxes around each model without its origin and geo-reference markers.
  const buildingBoxes = new Map<string, THREE.Box3>();

  async function buildingBox(model: FRAGS.FragmentsModel) {
    const proxies = await model.getItemsOfCategories([
      /^IFCBUILDINGELEMENTPROXY$/,
    ]);
    const ids = Object.values(proxies).flat();
    if (ids.length === 0) return null;
    const data = await model.getItemsData(ids, {
      attributesDefault: false,
      attributes: ["Name"],
    });
    const markers = new Set(
      ids.filter((_, i) => isMarkerName(itemName(data[i]))),
    );
    if (markers.size === 0) return null;
    const keep = (await model.getItemsIdsWithGeometry()).filter(
      (id) => !markers.has(id),
    );
    return keep.length > 0 ? model.getMergedBox(keep) : null;
  }

  function modelsBox() {
    const box = new THREE.Box3();
    for (const [name, model] of fragments.list) {
      if (!isPrevious(name)) box.union(buildingBoxes.get(name) ?? model.box);
    }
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

  async function select(selection: Selection | null) {
    hidePrevious();
    await fragments.resetHighlight();
    if (selection)
      await fragments.highlight(SELECTED_STYLE, toModelIdMap(selection));
    await fragments.core.update(true);
  }

  const classifier = components.get(OBC.Classifier);
  const hider = components.get(OBC.Hider);

  // Objects are grouped by the name of their floor (IfcBuildingStorey).
  // Floors with the same name in different models end up in one group.
  async function listFloors() {
    classifier.list.delete("Floors");
    await classifier.byIfcBuildingStorey({ classificationName: "Floors" });
    const groups = classifier.list.get("Floors");
    return groups ? sortFloorNames([...groups.keys()]) : [];
  }

  async function showFloor(floor: string | null) {
    const group = floor ? classifier.list.get("Floors")?.get(floor) : undefined;
    if (group) {
      await hider.isolate(await group.get());
    } else {
      await hider.set(true);
    }
    // Showing every floor must not bring back the previous versions.
    hidePrevious();
    await fragments.core.update(true);
  }

  function listSystems() {
    return [...fragments.list.keys()].filter((name) => !isPrevious(name));
  }

  // Hiding the model's 3D object, instead of its items, keeps this
  // independent of the floor filter, which hides items.
  async function setSystemVisible(system: string, visible: boolean) {
    const model = fragments.list.get(system);
    if (!model) return;
    model.object.visible = visible;
    await fragments.core.update(true);
  }

  /** Finds an object by GlobalId in the model of its system. */
  async function findObject({ system, guid }: ObjectRef) {
    const ids = (await fragments.guidsToModelIdMap([guid]))[system];
    return ids && ids.size > 0 ? { [system]: ids } : null;
  }

  /** All objects with geometry in the visible models. */
  async function allVisibleItems() {
    const map: Record<string, Set<number>> = {};
    for (const [id, model] of fragments.list) {
      if (model.object.visible)
        map[id] = new Set(await model.getItemsIdsWithGeometry());
    }
    return map;
  }

  /**
   * Highlights each group of objects in its own style and zooms to all of them.
   * Everything else turns faint, so an object inside another one can be seen.
   */
  async function focus(
    parts: {
      map: Record<string, Set<number>>;
      style: FRAGS.MaterialDefinition;
    }[],
    keepPrevious = false,
  ) {
    if (!keepPrevious) hidePrevious();
    await fragments.resetHighlight();
    await fragments.highlight(GHOST_STYLE, await allVisibleItems());
    const box = new THREE.Box3();
    for (const { map, style } of parts) {
      await fragments.highlight(style, map);
      for (const part of await fragments.getBBoxes(map)) box.union(part);
    }
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    sphere.radius *= 1.5;
    await world.camera.controls.fitToSphere(sphere, true);
    await fragments.core.update(true);
  }

  async function showClash(a: ObjectRef, b: ObjectRef) {
    const [mapA, mapB] = await Promise.all([findObject(a), findObject(b)]);
    if (!mapA || !mapB) return false;
    await focus([
      { map: mapA, style: CLASH_FIRST_STYLE },
      { map: mapB, style: OTHER_STYLE },
    ]);
    return true;
  }

  async function showChange(ref: ObjectRef, kind: "added" | "changed") {
    const map = await findObject(ref);
    if (!map) return false;
    await focus([{ map, style: CHANGE_STYLES[kind] }]);
    return true;
  }

  async function showObjects(refs: ObjectRef[]) {
    const maps = (await Promise.all(refs.map(findObject))).filter(
      (map): map is Record<string, Set<number>> => map !== null,
    );
    if (maps.length === 0) return false;
    await focus(maps.map((map) => ({ map, style: CLASH_FIRST_STYLE })));
    return true;
  }

  const clipper = components.get(OBC.Clipper);
  clipper.enabled = true;
  let sectionId: string | null = null;

  function setSection(axis: SectionAxis, fraction: number) {
    // Moving a plane in place does not reach the fragments' materials, so each
    // change replaces it.
    if (sectionId) clipper.list.delete(sectionId);
    sectionId = null;
    if (axis !== "off") {
      const box = modelsBox();
      if (!box.isEmpty()) {
        const { normal, point } = sectionPlane(axis, fraction, box);
        sectionId = clipper.createFromNormalAndCoplanarPoint(
          world,
          normal,
          point,
        );
        // No drag handles: the slider moves the plane.
        const plane = clipper.list.get(sectionId);
        if (plane) plane.visible = false;
      }
    }
    void fragments.core.update(true);
  }

  async function showRemoved({ system, guid }: ObjectRef) {
    hidePrevious();
    const request = removedRequest;
    const current = () => request === removedRequest;
    const name = previous.get(system);
    const model = name ? fragments.list.get(name) : undefined;
    if (!name || !model) return false;
    const ids = (await fragments.guidsToModelIdMap([guid]))[name];
    if (!ids || ids.size === 0) return false;
    // Show only the removed object from the previous version, so it does not
    // overlap the rest of the newest version.
    const all = new Set(await model.getItemsIdsWithGeometry());
    if (!current()) return true;
    await hider.set(false, { [name]: all });
    await hider.set(true, { [name]: ids });
    if (!current()) return true;
    model.object.visible = true;
    await focus([{ map: { [name]: ids }, style: REMOVED_STYLE }], true);
    return true;
  }

  async function getItemData(selection: Selection) {
    const data = await fragments.getData(toModelIdMap(selection), {
      attributesDefault: true,
      relations: {
        IsDefinedBy: { attributes: true, relations: true },
        HasProperties: { attributes: true, relations: false },
        Quantities: { attributes: true, relations: false },
      },
      relationsDefault: { attributes: false, relations: false },
    });
    return data[selection.modelId]?.[0] ?? null;
  }

  // FragmentsManager.raycast also hits hidden models, so only ask the
  // visible ones and keep the closest hit.
  async function raycastVisible(mouse: THREE.Vector2) {
    let closest: FRAGS.RaycastResult | undefined;
    for (const model of fragments.list.values()) {
      if (!model.object.visible) continue;
      const hit = await model.raycast({
        camera: world.camera.three,
        mouse,
        dom: canvas,
      });
      if (hit && (!closest || hit.distance < closest.distance)) closest = hit;
    }
    return closest;
  }

  function snapshot() {
    // Without a working WebGL context the image would be blank or old.
    if (
      !world.renderer!.enabled ||
      world.renderer!.three.getContext().isContextLost()
    ) {
      return Promise.resolve(null);
    }
    // The drawing buffer is cleared after each frame, so draw one right before
    // reading it.
    const renderer = world.renderer!.three;
    renderer.render(world.scene.three, world.camera.three);
    return new Promise<Blob | null>((resolve) =>
      renderer.domElement.toBlob(resolve, "image/png"),
    );
  }

  // Select the object under the pointer on click, but not after a drag,
  // because dragging moves the camera.
  const canvas = world.renderer.three.domElement;
  let down = { x: 0, y: 0 };
  const onPointerDown = (event: PointerEvent) => {
    down = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = async (event: PointerEvent) => {
    if (
      event.button !== 0 ||
      !isClick(down, { x: event.clientX, y: event.clientY })
    ) {
      return;
    }
    const hit = await raycastVisible(
      new THREE.Vector2(event.clientX, event.clientY),
    );
    const selection = hit
      ? { modelId: hit.fragments.modelId, localId: hit.localId }
      : null;
    await select(selection);
    options.onSelect?.(selection);
  };
  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointerup", onPointerUp);

  return {
    loadIfc,
    fitAll,
    snapshot,
    setView,
    setProjection,
    select,
    listFloors,
    showFloor,
    listSystems,
    setSystemVisible,
    showClash,
    showChange,
    showObjects,
    setSection,
    showRemoved,
    getItemData,
    dispose: () => {
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointerup", onPointerUp);
      components.dispose();
    },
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
