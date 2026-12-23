import { afterEach } from "vitest";

// Choices kept in the tab must not leak from one test into the next.
afterEach(() => {
  if (typeof sessionStorage !== "undefined") sessionStorage.clear();
});
