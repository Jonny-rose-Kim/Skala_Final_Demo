import { describe, expect, it } from "vitest";
import { floorFootprints } from "../../src/scene/contactShadows";

describe("contact shadow footprints", () => {
  const floorY = -0.782;
  const box = (min: [number, number, number], max: [number, number, number]) => ({ min, max });

  it("keeps meshes that stand on the floor and drops raised, flat or sub-floor ones", () => {
    const rects = floorFootprints(
      [
        box([0, floorY, 0], [1, floorY + 1.8, 0.6]), // cabinet on the floor
        box([2, floorY + 0.5, 0], [2.4, floorY + 1.2, 0.4]), // box held above the floor
        box([3, floorY, 0], [3.5, floorY + 0.01, 0.5]), // plate lying on the floor
        box([4, floorY - 0.6, 0], [4.1, floorY - 0.1, 0.1]), // sub-fab line below the floor
        box([5, floorY + 0.04, 5], [5.03, floorY + 0.9, 5.03]), // leg on a levelling foot
      ],
      floorY,
      0.08,
    );
    expect(rects).toEqual([
      [0, 0, 1, 0.6],
      [5, 5, 5.03, 5.03],
    ]);
  });
});
