// Acoustic + illustration tissue model shared by the ultrasound simulator and the ANATOMY view.
// Values are literature-informed (impedance in MRayl, attenuation in dB/cm/MHz) and then tuned
// visually against clinical hip sonograms.

export const MODEL = {
  FAT: 0, MUSCLE: 1, FIBROUS: 2, NERVE: 3, BLOOD: 4, BONE: 5, HYALINE: 6, FIBROCART: 7, FLUID: 8, NODE: 9,
} as const;

export interface Tissue {
  echo: number;      // mean diffuse backscatter amplitude (relative)
  model: number;     // texture / microstructure model (MODEL.*)
  cell: number;      // microstructure cell size (mm): fascicle, fat lobule, fibril bundle
  elong: number;     // elongation of cells along the fibre direction
  atten: number;     // dB / cm / MHz
  z: number;         // acoustic impedance (MRayl)
  bgain: number;     // boundary (specular) gain multiplier
  diffuse: number;   // fraction of specular echo that survives at oblique incidence (surface roughness)
  color: [number, number, number];  // ANATOMY illustration colour (sRGB 0..1)
  spec: number;      // specular exponent for |cos(incidence)|
  priority: number;  // label priority (higher = labelled first)
}

const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const BACKGROUND: Tissue = {
  // loose areolar + adipose tissue filling all inter-structure space
  echo: 0.24, model: MODEL.FAT, cell: 2.6, elong: 1.0, atten: 0.55, z: 1.38, bgain: 1.0, diffuse: 0.5,
  color: hex('#f2dfa6'), spec: 1.0, priority: 0,
};

const BY_CATEGORY: Record<string, Tissue> = {
  muscle:    { echo: 0.28, model: MODEL.MUSCLE, cell: 1.15, elong: 7, atten: 1.0, z: 1.70, bgain: 1.6, diffuse: 0.30, color: hex('#b8473f'), spec: 2.0, priority: 3 },
  bone:      { echo: 2.4, model: MODEL.BONE, cell: 1.6, elong: 1, atten: 22.0, z: 7.8, bgain: 2.2, diffuse: 0.55, color: hex('#efe5cf'), spec: 1.0, priority: 5 },
  cartilage: { echo: 0.05, model: MODEL.HYALINE, cell: 1, elong: 1, atten: 0.6, z: 1.72, bgain: 0.8, diffuse: 0.4, color: hex('#a9d2e6'), spec: 1.5, priority: 2 },
  labrum:    { echo: 0.95, model: MODEL.FIBROCART, cell: 0.5, elong: 2, atten: 1.2, z: 1.85, bgain: 1.0, diffuse: 0.5, color: hex('#d3e6ee'), spec: 1.5, priority: 6 },
  capsule:   { echo: 0.95, model: MODEL.FIBROUS, cell: 0.42, elong: 10, atten: 1.6, z: 1.95, bgain: 2.0, diffuse: 0.35, color: hex('#e2dccd'), spec: 2.0, priority: 5 },
  ligament:  { echo: 0.95, model: MODEL.FIBROUS, cell: 0.40, elong: 12, atten: 1.6, z: 1.95, bgain: 2.0, diffuse: 0.35, color: hex('#ddd5c2'), spec: 2.0, priority: 3 },
  fascia:    { echo: 1.05, model: MODEL.FIBROUS, cell: 0.35, elong: 14, atten: 1.4, z: 2.05, bgain: 2.6, diffuse: 0.45, color: hex('#e9eef3'), spec: 1.6, priority: 3 },
  bursa:     { echo: 0.02, model: MODEL.FLUID, cell: 1, elong: 1, atten: 0.08, z: 1.50, bgain: 0.6, diffuse: 0.3, color: hex('#8fd0ea'), spec: 2.0, priority: 2 },
  artery:    { echo: 0.012, model: MODEL.BLOOD, cell: 1, elong: 1, atten: 0.15, z: 1.61, bgain: 3.2, diffuse: 0.08, color: hex('#c62f2b'), spec: 3.0, priority: 6 },
  vein:      { echo: 0.010, model: MODEL.BLOOD, cell: 1, elong: 1, atten: 0.15, z: 1.60, bgain: 2.4, diffuse: 0.08, color: hex('#3557a8'), spec: 3.0, priority: 6 },
  nerve:     { echo: 0.85, model: MODEL.NERVE, cell: 0.95, elong: 8, atten: 1.0, z: 1.62, bgain: 1.4, diffuse: 0.35, color: hex('#f2cd38'), spec: 2.0, priority: 7 },
  articular_nerve: { echo: 0.24, model: MODEL.FAT, cell: 2.6, elong: 1, atten: 0.55, z: 1.38, bgain: 0.0, diffuse: 0.0, color: hex('#2fd08a'), spec: 1.0, priority: 8 },
  node:      { echo: 0.30, model: MODEL.NODE, cell: 1.2, elong: 1, atten: 0.8, z: 1.58, bgain: 1.2, diffuse: 0.3, color: hex('#c9a4c4'), spec: 2.0, priority: 2 },
  skin:      { echo: 1.2, model: MODEL.FIBROUS, cell: 0.4, elong: 3, atten: 1.2, z: 1.70, bgain: 1.0, diffuse: 0.5, color: hex('#e8c4ad'), spec: 1.0, priority: 0 },
};

// Per-structure overrides (thicker/brighter/specific microstructure)
const BY_ID: Record<string, Partial<Tissue>> = {
  it_tract: { echo: 1.15, bgain: 2.8 },
  fascia_lata: { bgain: 2.6 },
  fascia_iliaca: { bgain: 2.9, echo: 1.1 },
  inguinal_lig: { echo: 1.0, cell: 0.38 },
  // dense parallel collagen: hyperechoic, fibrillar, strongly anisotropic
  psoas_tendon: { echo: 1.30, cell: 0.30, elong: 16, bgain: 2.4, diffuse: 0.28, color: hex('#f6f1e4'), priority: 7 },
  fn: { cell: 1.0, priority: 9 },
  sciatic: { cell: 1.25, priority: 9 },
  fa: { priority: 8 }, fv: { priority: 8 }, dcia: { priority: 7 },
  psoas: { priority: 4 }, iliacus: { priority: 4 }, pectineus: { priority: 4 },
  sartorius: { priority: 4 }, rectus_fem: { priority: 4 },
  int_oblique: { priority: 4 }, ext_oblique: { priority: 4 }, qf: { priority: 4 }, obt_ext: { priority: 4 },
  piriformis: { priority: 5 }, glut_med: { priority: 4 }, glut_min: { priority: 4 }, isflig: { priority: 5 },
  glut_max: { cell: 1.4, priority: 4 },
  // Fat-rich femoral triangle lymph nodes are typically hypoechoic with echogenic hilum
  ln_sl: { echo: 0.28 }, ln_sm: { echo: 0.28 }, ln_inf: { echo: 0.28 },
};

export interface StructureMeta {
  id: string; name: string; category: string; tris: number;
  center: number[]; min: number[]; max: number[]; note?: string;
}

export function tissueFor(s: StructureMeta): Tissue {
  const base = BY_CATEGORY[s.category] ?? BACKGROUND;
  return { ...base, ...(BY_ID[s.id] ?? {}) };
}

// Pack tissues into a float data texture: width = 256 ids, 4 rows (RGBA each).
export function buildTissueTable(structs: StructureMeta[]): Float32Array {
  const W = 256, H = 4;
  const data = new Float32Array(W * H * 4);
  const put = (id: number, t: Tissue, c: number[]) => {
    const r = (row: number, a: number, b: number, cc: number, d: number) => {
      const o = (row * W + id) * 4;
      data[o] = a; data[o + 1] = b; data[o + 2] = cc; data[o + 3] = d;
    };
    r(0, t.echo, t.model, t.cell, t.elong);
    r(1, t.atten, t.z, t.bgain, t.diffuse);
    r(2, t.color[0], t.color[1], t.color[2], t.spec);
    r(3, c[0], c[1], c[2], t.priority);
  };
  put(0, BACKGROUND, [0, 0, 0]);
  structs.forEach((s, i) => put(i + 1, tissueFor(s), s.center));
  return data;
}
