/**
 * Procedural parts of the Producer SE based tool.
 *
 * Twin chamber (AMAT tandem chamber patent US5855681, twin-volume chamber US10428426): one machined body holds
 * two cylindrical process regions separated by an interior wall. Each cell keeps the reused CCP stack (liner,
 * pumping baffle, showerhead, heated pedestal); the body around both bores is a square block whose halves meet
 * on the mid-plane. Each cell's exhaust port faces that shared wall and opens into a common exhaust channel
 * that drops below the body to one throttle valve, one isolation valve and one pump. Process gas reaches both
 * cells through one line split by a T; one remote plasma source above the lids feeds both cells through a
 * central gas feed block.
 *
 * Cell A is the active cell (joints, wafer, plasma, sensors). Cell B is a static mirror copy of the cell A body,
 * stack and frame about the mid-plane (its ports mirror those of cell A, so its exhaust also faces the shared
 * wall). Tool skins, idle modules, idle load ports and the frame come from the Blender-built GLB.
 */
import type { AngularInterval } from "../../config/geometry";
import { buildChamberParts, type PartGeometry } from "../../geometry/chamberParts";
import { equipmentUnitMeshes } from "../../geometry/sharedParts";
import {
  boxedShell,
  boxedShellCaps,
  chamferedBox,
  mergeMeshData,
  mirrorRanges,
  mirrorZMeshData,
  rectProfile,
  revolveProfile,
  translateMeshData,
  tubeAlongPath,
  type BoxedShellOptions,
  type MeshData,
  type Vec2,
  type Vec3,
} from "../../geometry/meshlib/index";
import { along, dir, pipeMarker } from "../../geometry/pipeMarkers";
import type { ProducerLayout } from "./layout";

/** Cell assets copied (mirrored) to the idle cell B (static: no joints, no wafer, no plasma). */
export const CELL_B_ASSETS: Record<string, { name: string; kind: "body" | "liner" | "lid" | "electrode" | "insulator" | "support" | "rf" | "gas" | "vacuum" | "frame" }> = {
  chamber_body: { name: "Chamber body (cell B half of the twin body)", kind: "body" },
  chamber_liner: { name: "Chamber liner", kind: "liner" },
  pumping_baffle: { name: "Pumping baffle", kind: "vacuum" },
  lid: { name: "Lid", kind: "lid" },
  showerhead_backing_plate: { name: "Showerhead backing plate", kind: "electrode" },
  plenum_blocker_plate: { name: "Plenum blocker plate", kind: "electrode" },
  showerhead_faceplate: { name: "Showerhead faceplate", kind: "electrode" },
  showerhead_isolator: { name: "Showerhead isolator ring", kind: "insulator" },
  edge_insulator_ring: { name: "Edge insulator ring", kind: "insulator" },
  rf_feedthrough_bushing: { name: "RF feedthrough bushing", kind: "insulator" },
  pedestal: { name: "Heated pedestal", kind: "support" },
  pedestal_heater: { name: "Pedestal heater", kind: "support" },
  edge_ring: { name: "Edge ring", kind: "support" },
  pedestal_shaft: { name: "Pedestal shaft", kind: "support" },
  bellows: { name: "Bellows", kind: "support" },
  gas_inlet: { name: "Gas inlet", kind: "gas" },
  rf_stem: { name: "RF stem", kind: "rf" },
  matching_network: { name: "Matching network", kind: "rf" },
  viewport: { name: "Viewport", kind: "body" },
  frame: { name: "Support frame", kind: "frame" },
};

export const cellBAssetId = (assetId: string) => `cellb_${assetId}`;

/** Cell A parts replaced by the shared exhaust of the twin body. */
const SHARED_EXHAUST_KEYS = new Set(["exhaust_port", "throttle_body", "throttle_actuator", "foreline", "isolation_valve", "pump"]);
/** Cell parts replaced on the twin body (flanges sit inside the square block). */
const REPLACED_BODY_KEYS = new Set(["flange_top", "floor"]);

/**
 * Static mirror copy of a cell A part about the mid-plane z = midZ (cell B axis at z = 2 midZ). Sector parts are
 * rebuilt for the mirrored kept ranges and mirrored back, so the cutaway removes the same azimuths around both axes.
 */
function cellBPart(p: PartGeometry, cellBZ: number): PartGeometry | null {
  if (!(p.assetId in CELL_B_ASSETS)) return null;
  if (p.jointId === "lift_pins_z" || p.assetId === "wafer") return null;
  const base: PartGeometry = { ...p, key: `cellb_${p.key}`, assetId: cellBAssetId(p.assetId), jointId: undefined, stretch: undefined, presenceKey: undefined, signal: undefined };
  if (p.cutaway === "sector") {
    const capBuild = p.capBuild ? (kept: AngularInterval[]) => mirrorZMeshData(p.capBuild!(mirrorRanges(kept))) : undefined;
    return { ...base, axisXZ: [0, cellBZ], build: (kept) => mirrorZMeshData(p.build(mirrorRanges(kept))), capBuild };
  }
  // azimuth-attached and fixed parts: authored in the instance frame around cell A's axis -> mirror and move over
  const moved = translateMeshData(mirrorZMeshData(p.build([])), 0, 0, cellBZ);
  return { ...base, cutaway: "keep", azimuth: undefined, sectorDependent: false, capBuild: undefined, capProfile: undefined, build: () => moved };
}

export function buildProducerParts(L: ProducerLayout): PartGeometry[] {
  const T = L.tool;
  const tb = T.twinBody;
  const ex = T.sharedExhaust;
  const cellBZ = T.cellB[1];
  const parts = buildChamberParts(L, { enclosure: false }).filter((p) => !SHARED_EXHAUST_KEYS.has(p.key) && !REPLACED_BODY_KEYS.has(p.key));

  // ------------------------------------------------------------------ twin body half around cell A (mirrored for cell B)
  const slit = L.ports.slit;
  const slitBlockHalfW = L.cfg.ports.slit.width / 2 + 0.07;
  const exWin = ex.rChannel + 0.006;
  const tunnelHalf = (halfW: number, r: number) => Math.atan2(halfW, r);
  const shellOpts: BoxedShellOptions = {
    // starts inside the wall radius: no chord gaps between the polar block cells and the revolved wall / floor
    rIn: L.rOuter - 0.003,
    x0: tb.x0,
    x1: tb.x1,
    z0: tb.z0,
    z1: tb.midZ,
    y0: tb.y0,
    y1: tb.y1,
    windows: [
      // slit port block (machined face of the cell) fills this wedge
      { azimuth: slit.azimuth, halfAngle: tunnelHalf(slitBlockHalfW, -tb.x0), y0: slit.centerY - 0.1, y1: slit.centerY + 0.1 },
      // viewport and pressure tap bores through the block
      ...(["viewport", "pressure_tap"] as const).map((id) => {
        const p = L.ports[id];
        const r = (p.hole as { radius: number }).radius + (id === "viewport" ? 0.018 : 0.01);
        return { azimuth: p.azimuth, halfAngle: tunnelHalf(r, L.rOuter), y0: p.centerY - r, y1: p.centerY + r };
      }),
      // exhaust port -> common channel in the shared wall, open down through the body bottom
      { azimuth: L.ports.exhaust.azimuth, halfAngle: tunnelHalf(exWin, L.rOuter), y0: tb.y0, y1: ex.portY + exWin },
    ],
    segments: 112,
  };
  const bodyPart: PartGeometry = {
    key: "twin_block",
    assetId: "chamber_body",
    materialRef: "aluminum_machined",
    pickable: true,
    cutaway: "sector",
    castShadow: true,
    sectorDependent: true,
    build: (kept) => boxedShell({ ...shellOpts, ranges: kept }),
    capBuild: (kept) => boxedShellCaps(shellOpts, kept),
  };
  parts.push(bodyPart);
  // cell floor without the bottom flange (the twin block carries the body below the wall)
  // floor bottom raised 0.5 mm so the block bottom (which starts 3 mm inside the wall radius) closes the seam
  const floorProfile = rectProfile(L.rFloorBore, L.rOuter - 0.0005, L.floorBottomY + 0.0005, L.floorTopY);
  parts.push({
    key: "floor",
    assetId: "chamber_body",
    materialRef: "aluminum_machined",
    pickable: true,
    cutaway: "sector",
    castShadow: true,
    sectorDependent: true,
    capProfile: { outer: floorProfile },
    build: (kept) => revolveProfile(floorProfile, { segments: 128, ranges: kept, caps: false, uvScale: 1 }),
  });

  // ------------------------------------------------------------------ cell B: mirror copies of the cell A body, stack and frame
  const cellB: PartGeometry[] = [];
  for (const p of parts) {
    const q = cellBPart(p, cellBZ);
    if (q) cellB.push(q);
  }

  // ------------------------------------------------------------------ common exhaust channel, throttle, isolation valve, pump
  const shared: PartGeometry[] = [];
  const fixed = (key: string, assetId: string, materialRef: PartGeometry["materialRef"], md: MeshData, extra: Partial<PartGeometry> = {}) =>
    shared.push({ key, assetId, materialRef, pickable: true, cutaway: "keep", castShadow: true, sectorDependent: false, build: () => md, ...extra });
  const rc = ex.rChannel;
  const wall = 0.005;
  // horizontal bores from both cells into the mid-plane, vertical drop to below the body (lined channel, shown in x-ray)
  const bore = tubeAlongPath([[ex.x, ex.portY, L.rOuter - 0.004], [ex.x, ex.portY, cellBZ - L.rOuter + 0.004]], rc + wall, { segments: 32 });
  const drop = revolveProfile(rectProfile(rc, rc + wall, ex.throttleY1 + 0.014, ex.portY + rc + wall), { segments: 40, caps: false });
  translateMeshData(drop, ex.x, 0, ex.z);
  const outletFlange = revolveProfile(chamfer(rc, rc + 0.03, ex.bodyBottomY - 0.016, ex.bodyBottomY), { segments: 40 });
  translateMeshData(outletFlange, ex.x, 0, ex.z);
  fixed("common_channel", "common_exhaust_channel", "aluminum_anodized", mergeMeshData([bore, drop, outletFlange]));
  // throttle valve on the vertical line, actuator on the outer side
  const tvR = L.cfg.exhaust_line.throttle_valve_body_diameter / 2;
  const tvFl = L.cfg.ports.exhaust.flange_diameter / 2;
  const tvBody = revolveProfile(chamfer(rc, tvR, ex.throttleY0 + 0.014, ex.throttleY1 - 0.014), { segments: 48 });
  const tvF1 = revolveProfile(chamfer(rc, tvFl, ex.throttleY0, ex.throttleY0 + 0.014), { segments: 48 });
  const tvF2 = revolveProfile(chamfer(rc, tvFl, ex.throttleY1 - 0.014, ex.throttleY1), { segments: 48 });
  const tv = mergeMeshData([tvBody, tvF1, tvF2]);
  translateMeshData(tv, ex.x, 0, ex.z);
  fixed("throttle_body", "throttle_valve", "stainless", tv);
  const tvMid = (ex.throttleY0 + ex.throttleY1) / 2;
  const act = chamferedBox([0.075, 0.07, 0.09], 0.004, [ex.x + tvR + 0.045, tvMid, ex.z]);
  const actStem = tubeAlongPath([[ex.x + tvR - 0.004, tvMid, ex.z], [ex.x + tvR + 0.01, tvMid, ex.z]], 0.008, { segments: 12 });
  fixed("throttle_actuator", "throttle_valve", "painted_housing", mergeMeshData([act, actStem]));
  // foreline: throttle -> isolation valve -> down through the raised floor to the dry pump in the subfab (the pump
  // itself is below the floor and not drawn; the floor penetration collar stands for the vacuum_pump connection)
  const tvp = L.cfg.exhaust_line;
  const pipeR = tvp.pipe_diameter / 2;
  const fy = T.floorY;
  const pipe = tubeAlongPath([[ex.x, ex.throttleY0 + 0.002, ex.z], [ex.x, fy - 0.08, ex.z]], pipeR, { segments: 32 });
  fixed("foreline", "foreline", "stainless", pipe);
  const [ivw, ivh, ivd] = tvp.isolation_valve_size;
  const ivBody = chamferedBox([ivw, ivh, ivd * 0.8], 0.004, [ex.x, ex.isoY, ex.z]);
  const ivAct = tubeAlongPath([[ex.x - ivw / 2 + 0.004, ex.isoY, ex.z], [ex.x - ivw / 2 - 0.11, ex.isoY, ex.z]], 0.03, { segments: 28, caps: true });
  fixed("isolation_valve", "isolation_valve", "stainless", mergeMeshData([ivBody, ivAct]));
  const collar = mergeMeshData([
    translateMeshData(revolveProfile({ outer: rectProfile(0, pipeR + 0.05, fy, fy + 0.012), holes: [rectProfile(0, pipeR + 0.004, fy, fy + 0.012)] }, { segments: 40 }), ex.x, 0, ex.z),
    translateMeshData(revolveProfile({ outer: rectProfile(0, pipeR + 0.02, fy + 0.012, fy + 0.05), holes: [rectProfile(0, pipeR + 0.002, fy + 0.012, fy + 0.05)] }, { segments: 40 }), ex.x, 0, ex.z),
  ]);
  fixed("pump", "vacuum_pump", "aluminum_anodized", collar, { castShadow: false });
  // pipe ID marker on the shared foreline between the isolation valve and the floor collar (flow down to the subfab)
  {
    const yTop = ex.isoY - ivh / 2;
    const yBot = fy + 0.05;
    fixed("marker_foreline", "foreline", "pipe_marker", pipeMarker("pm_foreline", [ex.x, (yTop + yBot) / 2, ex.z], [0, -1, 0], pipeR, { view: [0.5, 0.1, -0.87], length: Math.min(0.16, (yTop - yBot) * 0.6) }), { pickable: false, castShadow: false, lod: "fine" });
  }

  // ------------------------------------------------------------------ process gas T to cell B, shared remote plasma source
  const top = L.gasTubeTopY;
  const lineY = top + 0.06;
  const [gx] = L.cfg.peripherals.gas_panel_center;
  const teeX = gx * 0.4;
  const branch = tubeAlongPath(
    [
      [teeX, lineY, 0],
      [teeX, lineY, cellBZ],
      [0, lineY, cellBZ],
      [0, top + 0.004, cellBZ],
    ],
    L.rGasTube,
    { segments: 20, cornerRadius: 0.035 },
  );
  const tee = chamferedBox([0.026, 0.026, 0.026], 0.003, [teeX, lineY, 0]);
  fixed("gas_line_branch_b", "gas_line", "stainless", mergeMeshData([branch, tee]), { castShadow: false });
  {
    const a: Vec3 = [teeX, lineY, 0];
    const b: Vec3 = [teeX, lineY, cellBZ];
    fixed("marker_gas_branch_b", "gas_line", "pipe_marker", pipeMarker("pm_proc_gas", along(a, b, 0.62), dir(a, b), L.rGasTube, { view: [0.6, 0.6, -0.5], length: 0.1 }), { pickable: false, castShadow: false, lod: "fine" });
  }
  const rp = T.remoteClean;
  const [sw, sh, sd] = rp.size;
  const [cx, cy, cz] = rp.center;
  const srcUnit = equipmentUnitMeshes([sw, sh, sd], [cx, cy, cz], "-x", { feet: false, vents: 5 });
  fixed("rps_body", "remote_plasma_source", "painted_housing", srcUnit.body);
  fixed("rps_panel", "remote_plasma_source", "painted_dark", srcUnit.dark, { pickable: false, castShadow: false });
  fixed("rps_hardware", "remote_plasma_source", "stainless", srcUnit.metal, { pickable: false, castShadow: false, lod: "fine" });
  const [bw, bh, bd] = rp.feedBlockSize;
  const blockY = lineY + 0.07;
  const block = chamferedBox([bw, bh, bd], 0.004, [0, blockY, cz]);
  const feedDown = tubeAlongPath([[cx, cy - sh / 2 + 0.002, cz], [0, blockY + bh / 2 - 0.002, cz]], rp.rFeed + 0.004, { segments: 24 });
  const feeds: MeshData[] = [feedDown];
  for (const z of [0, cellBZ]) feeds.push(tubeAlongPath([[0, blockY, cz], [0, blockY, z], [0, lineY + 0.012, z]], rp.rFeed, { segments: 20, cornerRadius: 0.04 }));
  fixed("rps_feed_block", "remote_plasma_source", "aluminum_machined", block);
  fixed("rps_feed_lines", "remote_plasma_source", "stainless", mergeMeshData(feeds), { castShadow: false });
  // mounting stand: the source sits on a base plate carried by four extruded posts that stand on the twin body top
  // in the gap between the two lids (outside both lid circles), tied together at mid height
  {
    const plateT = 0.012;
    const yTop = cy - sh / 2;
    const yBase = T.twinBody.y1;
    const px = sw / 2 + 0.02;
    // posts at the mid-plane, outside both lid circles (lid radius plus bolt heads)
    const pz = 0.025;
    const post = 0.028;
    const pieces: MeshData[] = [chamferedBox([2 * px + post, plateT, sd + 0.02], 0.002, [cx, yTop - plateT / 2, cz])];
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        pieces.push(chamferedBox([post, yTop - plateT - yBase, post], 0.003, [cx + sx * px, (yTop - plateT + yBase) / 2, cz + sz * pz]));
        pieces.push(chamferedBox([post + 0.024, 0.008, post], 0.002, [cx + sx * px, yBase + 0.004, cz + sz * pz]));
      }
    }
    for (const sz of [-1, 1]) pieces.push(chamferedBox([2 * px, 0.025, 0.02], 0.002, [cx, yBase + 0.2, cz + sz * pz]));
    fixed("rps_stand", "remote_plasma_source", "aluminum_anodized", mergeMeshData(pieces), { castShadow: true });
  }

  // ------------------------------------------------------------------ rear facility interface of the twin module
  const m = T.mod01;
  const zc = (m.z0 + m.z1) / 2;
  const plate = chamferedBox([0.04, 0.7, 0.9], 0.004, [m.x1 + 0.02, fy + 0.75, zc]);
  const fittings: MeshData[] = [];
  for (let i = 0; i < 5; i++) fittings.push(chamferedBox([0.06, 0.06, 0.06], 0.004, [m.x1 + 0.07, fy + 0.55 + i * 0.1, zc - 0.25 + (i % 2) * 0.5]));
  const facility: PartGeometry[] = [
    { key: "facility_plate", assetId: "facility_interface", materialRef: "stainless", pickable: true, cutaway: "keep", castShadow: true, sectorDependent: false, build: () => plate },
    { key: "facility_fittings", assetId: "facility_interface", materialRef: "stainless", pickable: true, cutaway: "keep", castShadow: false, sectorDependent: false, lod: "fine", build: () => mergeMeshData(fittings) },
  ];
  return [...parts, ...cellB, ...shared, ...facility];
}

function chamfer(r0: number, r1: number, y0: number, y1: number): Vec2[] {
  return rectProfile(r0, r1, y0, y1);
}
