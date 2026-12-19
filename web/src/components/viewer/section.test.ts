import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { sectionPlane } from "./section";

const box = new THREE.Box3(
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(10, 6, 20),
);

function keeps(
  axis: Parameters<typeof sectionPlane>[0],
  fraction: number,
  p: number[],
) {
  const { normal, point } = sectionPlane(axis, fraction, box);
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(normal, point);
  return plane.distanceToPoint(new THREE.Vector3(...p)) >= 0;
}

describe("sectionPlane", () => {
  it("cuts horizontally at a height and keeps what is below", () => {
    const { point } = sectionPlane("horizontal", 0.5, box);
    expect(point.y).toBe(3);
    expect(keeps("horizontal", 0.5, [5, 1, 10])).toBe(true);
    expect(keeps("horizontal", 0.5, [5, 5, 10])).toBe(false);
  });

  it("cuts front to back and side to side", () => {
    expect(sectionPlane("front", 0.25, box).point.z).toBe(5);
    expect(keeps("front", 0.25, [5, 3, 2])).toBe(true);
    expect(keeps("front", 0.25, [5, 3, 8])).toBe(false);
    expect(sectionPlane("side", 1, box).point.x).toBe(10);
  });

  it("stays inside the box", () => {
    expect(sectionPlane("horizontal", -1, box).point.y).toBe(0);
    expect(sectionPlane("horizontal", 2, box).point.y).toBe(6);
  });
});
