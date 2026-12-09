import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const OUT_DIR = path.join(process.cwd(), "public", "uploads", "starter");
const DATA_PATH = path.join(process.cwd(), "data", "wallpapers.json");

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, combined, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB color type (smaller & faster than RGBA)
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 3 + 1;
  const raw = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * stride;
    raw[rowStart] = 0; // filter none
    const srcRow = y * width * 3;
    rgba.copy(raw, rowStart + 1, srcRow, srcRow + width * 3);
  }

  const compressed = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    signature,
    makeChunk("IHDR", ihdr),
    makeChunk("IDAT", compressed),
    makeChunk("IEND", Buffer.alloc(0)),
  ]);
}

function clamp(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function hash2d(x, y) {
  let n = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function renderWallpaper(width, height, painter) {
  const rgb = Buffer.alloc(width * height * 3);
  let idx = 0;
  for (let y = 0; y < height; y++) {
    const ny = y / (height - 1);
    for (let x = 0; x < width; x++) {
      const nx = x / (width - 1);
      const [r, g, b] = painter(nx, ny, x, y, width, height);
      const grain = (hash2d(x * 0.5, y * 0.5) - 0.5) * 4;
      rgb[idx++] = clamp(r + grain);
      rgb[idx++] = clamp(g + grain);
      rgb[idx++] = clamp(b + grain);
    }
  }
  return encodePng(width, height, rgb);
}

const SPECS = [
  {
    id: "starter-emerald-aurora",
    filename: "emerald-aurora.png",
    title: "Emerald Aurora",
    category: "Nature",
    orientation: "portrait",
    width: 1080,
    height: 1920,
    featured: true,
    downloads: 184,
    dominantColor: "#10b981",
    createdAt: "2026-12-01T10:00:00.000Z",
    painter: (nx, ny) => {
      let r = lerp(5, 14, ny);
      let g = lerp(12, 30, ny);
      let b = lerp(28, 52, ny);

      const wave = 0.38 + 0.08 * Math.sin(nx * 6.5) + 0.04 * Math.cos(nx * 13);
      const band = Math.exp(-Math.pow((ny - wave) * 7.5, 2));
      const band2 = Math.exp(-Math.pow((ny - (wave - 0.1)) * 9.5, 2));
      const curtain = 0.65 + 0.35 * Math.sin(nx * 24 + ny * 6);

      r += band * 16 * curtain + band2 * 30;
      g += band * 185 * curtain + band2 * 110;
      b += band * 145 * curtain + band2 * 190;

      // Mountain ridges
      const ridge1 = 0.72 + 0.04 * Math.sin(nx * 8.2) + 0.02 * Math.cos(nx * 19);
      const ridge2 = 0.82 + 0.03 * Math.cos(nx * 10.5 + 1.2) + 0.015 * Math.sin(nx * 27);
      if (ny > ridge1) {
        r = lerp(r, 12, 0.85);
        g = lerp(g, 24, 0.85);
        b = lerp(b, 36, 0.85);
      }
      if (ny > ridge2) {
        r = 6;
        g = 11;
        b = 19;
      }
      return [r, g, b];
    },
  },
  {
    id: "starter-dusk-horizon",
    filename: "dusk-horizon.png",
    title: "Dusk Horizon",
    category: "Nature",
    orientation: "landscape",
    width: 1920,
    height: 1080,
    featured: true,
    downloads: 142,
    dominantColor: "#f97316",
    createdAt: "2026-12-01T11:00:00.000Z",
    painter: (nx, ny) => {
      let r = lerp(24, 248, smoothstep(0.05, 0.68, ny));
      let g = lerp(22, 118, smoothstep(0.05, 0.68, ny));
      let b = lerp(64, 96, smoothstep(0.05, 0.68, ny));

      const dx = (nx - 0.52) * 1.77;
      const dy = ny - 0.56;
      const sunDist = Math.sqrt(dx * dx + dy * dy);
      const sunGlow = Math.exp(-sunDist * 4.5);
      r += sunGlow * 95;
      g += sunGlow * 85;
      b += sunGlow * 35;
      if (sunDist < 0.085) {
        r = 255;
        g = 236;
        b = 195;
      }

      const m1 = 0.64 + 0.03 * Math.sin(nx * 7) + 0.015 * Math.cos(nx * 18);
      const m2 = 0.76 + 0.025 * Math.cos(nx * 9 + 2) + 0.01 * Math.sin(nx * 23);
      if (ny > m1) {
        r = lerp(r, 56, 0.88);
        g = lerp(g, 34, 0.88);
        b = lerp(b, 66, 0.88);
      }
      if (ny > m2) {
        r = 20;
        g = 15;
        b = 32;
      }
      return [r, g, b];
    },
  },
  {
    id: "starter-silk-waves",
    filename: "silk-waves.png",
    title: "Silk Waves",
    category: "Abstract",
    orientation: "portrait",
    width: 1080,
    height: 1920,
    featured: true,
    downloads: 219,
    dominantColor: "#8b5cf6",
    createdAt: "2026-12-02T09:00:00.000Z",
    painter: (nx, ny) => {
      const f1 = Math.sin(nx * 4.2 + ny * 3.1) * 0.5 + 0.5;
      const f2 = Math.cos(nx * 2.8 - ny * 4.6 + f1 * 1.6) * 0.5 + 0.5;
      const r = lerp(24, 210, f1 * 0.7 + f2 * 0.3);
      const g = lerp(18, 95, f2 * 0.8);
      const b = lerp(65, 245, 0.35 + f1 * 0.35 + f2 * 0.3);
      return [r, g, b];
    },
  },
  {
    id: "starter-prism-flow",
    filename: "prism-flow.png",
    title: "Prism Flow",
    category: "Abstract",
    orientation: "landscape",
    width: 1920,
    height: 1080,
    featured: false,
    downloads: 97,
    dominantColor: "#0ea5e9",
    createdAt: "2026-12-02T14:00:00.000Z",
    painter: (nx, ny) => {
      const ribbon = Math.sin(nx * 5.5 + ny * 2.2) * 0.5 + 0.5;
      const ribbon2 = Math.cos(nx * 3.2 - ny * 5.0) * 0.5 + 0.5;
      const r = lerp(14, 244, ribbon2 * 0.75);
      const g = lerp(45, 195, ribbon * 0.65 + ribbon2 * 0.25);
      const b = lerp(95, 250, ribbon * 0.85);
      return [r, g, b];
    },
  },
  {
    id: "starter-quiet-dune",
    filename: "quiet-dune.png",
    title: "Quiet Dune",
    category: "Minimal",
    orientation: "portrait",
    width: 1080,
    height: 1920,
    featured: false,
    downloads: 131,
    dominantColor: "#d6b89c",
    createdAt: "2026-12-03T08:00:00.000Z",
    painter: (nx, ny) => {
      let r = lerp(244, 224, ny);
      let g = lerp(236, 206, ny);
      let b = lerp(225, 188, ny);
      const c1 = 0.52 + 0.08 * Math.sin(nx * 3.5 + 0.4);
      const c2 = 0.72 + 0.07 * Math.cos(nx * 2.9 + 1.1);
      if (ny > c1) {
        r = lerp(218, 196, (ny - c1) * 2);
        g = lerp(192, 166, (ny - c1) * 2);
        b = lerp(168, 142, (ny - c1) * 2);
      }
      if (ny > c2) {
        r = lerp(186, 158, (ny - c2) * 3);
        g = lerp(155, 128, (ny - c2) * 3);
        b = lerp(132, 108, (ny - c2) * 3);
      }
      return [r, g, b];
    },
  },
  {
    id: "starter-nordic-mist",
    filename: "nordic-mist.png",
    title: "Nordic Mist",
    category: "Minimal",
    orientation: "landscape",
    width: 1920,
    height: 1080,
    featured: true,
    downloads: 168,
    dominantColor: "#64748b",
    createdAt: "2026-12-03T12:00:00.000Z",
    painter: (nx, ny) => {
      let r = lerp(232, 198, ny);
      let g = lerp(239, 212, ny);
      let b = lerp(246, 226, ny);
      const h1 = 0.58 + 0.03 * Math.sin(nx * 4.2);
      const h2 = 0.74 + 0.025 * Math.cos(nx * 3.4 + 0.8);
      if (ny > h1) {
        r = 152;
        g = 172;
        b = 192;
      }
      if (ny > h2) {
        r = 88;
        g = 109;
        b = 132;
      }
      return [r, g, b];
    },
  },
  {
    id: "starter-obsidian-pulse",
    filename: "obsidian-pulse.png",
    title: "Obsidian Pulse",
    category: "AMOLED",
    orientation: "portrait",
    width: 1080,
    height: 1920,
    featured: true,
    downloads: 264,
    dominantColor: "#06b6d4",
    createdAt: "2026-12-04T09:00:00.000Z",
    painter: (nx, ny) => {
      const dx = (nx - 0.5) * 0.5625;
      const dy = ny - 0.48;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const ring = Math.exp(-Math.pow((dist - 0.22) * 28, 2));
      const halo = Math.exp(-Math.pow((dist - 0.22) * 8, 2)) * 0.45;
      const angleFactor = 0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * 2 + 0.8);
      const r = (ring + halo) * lerp(10, 125, angleFactor);
      const g = (ring + halo) * lerp(220, 95, angleFactor);
      const b = (ring + halo) * 255;
      return [r, g, b];
    },
  },
  {
    id: "starter-crimson-orbit",
    filename: "crimson-orbit.png",
    title: "Crimson Orbit",
    category: "AMOLED",
    orientation: "landscape",
    width: 1920,
    height: 1080,
    featured: false,
    downloads: 118,
    dominantColor: "#ef4444",
    createdAt: "2026-12-04T15:00:00.000Z",
    painter: (nx, ny) => {
      const dx = (nx - 0.5) * 1.777;
      const dy = ny - 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const arc = Math.exp(-Math.pow((dist - 0.32) * 26, 2));
      const glow = Math.exp(-Math.pow((dist - 0.32) * 6, 2)) * 0.4;
      const fade = smoothstep(-0.3, 0.45, nx - 0.2);
      const intensity = (arc + glow) * fade;
      return [intensity * 255, intensity * 72, intensity * 95];
    },
  },
  {
    id: "starter-brutalist-sun",
    filename: "brutalist-sun.png",
    title: "Brutalist Sun",
    category: "Architecture",
    orientation: "portrait",
    width: 1080,
    height: 1920,
    featured: false,
    downloads: 88,
    dominantColor: "#f59e0b",
    createdAt: "2026-12-05T10:00:00.000Z",
    painter: (nx, ny) => {
      let r = lerp(245, 220, ny);
      let g = lerp(218, 178, ny);
      let b = lerp(178, 138, ny);

      // Architectural blocks
      if (nx > 0.14 && nx < 0.54 && ny > 0.28) {
        const shade = nx > 0.42 ? 0.55 : 0.85;
        r = 68 * shade;
        g = 64 * shade;
        b = 62 * shade;
      }
      if (nx > 0.48 && nx < 0.86 && ny > 0.44) {
        const shade = nx > 0.72 ? 0.48 : 0.92;
        r = 92 * shade;
        g = 86 * shade;
        b = 82 * shade;
      }
      // Diagonal warm light beam
      const beam = Math.exp(-Math.pow((nx * 0.9 - ny * 0.45 - 0.1) * 8, 2));
      r += beam * 42;
      g += beam * 30;
      b += beam * 12;
      return [r, g, b];
    },
  },
  {
    id: "starter-glass-atrium",
    filename: "glass-atrium.png",
    title: "Glass Atrium",
    category: "Architecture",
    orientation: "landscape",
    width: 1920,
    height: 1080,
    featured: false,
    downloads: 79,
    dominantColor: "#3b82f6",
    createdAt: "2026-12-05T16:00:00.000Z",
    painter: (nx, ny) => {
      let r = lerp(218, 32, ny);
      let g = lerp(232, 52, ny);
      let b = lerp(248, 84, ny);

      const gridX = Math.abs(Math.sin(nx * Math.PI * 10));
      const gridY = Math.abs(Math.sin(ny * Math.PI * 6));
      if (gridX < 0.04 || gridY < 0.04) {
        r *= 0.72;
        g *= 0.76;
        b *= 0.82;
      }
      const shaft = Math.exp(-Math.pow((nx - 0.35 - ny * 0.25) * 6, 2));
      r += shaft * 48;
      g += shaft * 58;
      b += shaft * 72;
      return [r, g, b];
    },
  },
  {
    id: "starter-nebula-drift",
    filename: "nebula-drift.png",
    title: "Nebula Drift",
    category: "Space",
    orientation: "portrait",
    width: 1080,
    height: 1920,
    featured: true,
    downloads: 205,
    dominantColor: "#6366f1",
    createdAt: "2026-12-06T09:00:00.000Z",
    painter: (nx, ny, x, y) => {
      const cloud1 = Math.exp(-Math.pow((nx - 0.35) * 2.8, 2) - Math.pow((ny - 0.42) * 2.2, 2));
      const cloud2 = Math.exp(-Math.pow((nx - 0.68) * 3.1, 2) - Math.pow((ny - 0.6) * 2.5, 2));
      let r = 8 + cloud1 * 95 + cloud2 * 165;
      let g = 10 + cloud1 * 80 + cloud2 * 45;
      let b = 22 + cloud1 * 210 + cloud2 * 195;

      const star = hash2d(Math.floor(x / 2), Math.floor(y / 2));
      if (star > 0.9978) {
        r = 255;
        g = 255;
        b = 255;
      }
      return [r, g, b];
    },
  },
  {
    id: "starter-event-horizon",
    filename: "event-horizon.png",
    title: "Event Horizon",
    category: "Space",
    orientation: "landscape",
    width: 1920,
    height: 1080,
    featured: false,
    downloads: 156,
    dominantColor: "#eab308",
    createdAt: "2026-12-06T15:00:00.000Z",
    painter: (nx, ny, x, y) => {
      const dx = (nx - 0.5) * 1.777;
      const dy = ny - 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);

      let r = 6;
      let g = 8;
      let b = 16;

      const star = hash2d(Math.floor(x / 2), Math.floor(y / 2));
      if (star > 0.998 && dist > 0.22) {
        r = 235;
        g = 240;
        b = 255;
      }

      const ring = Math.exp(-Math.pow((dist - 0.22) * 20, 2));
      const disk = Math.exp(-Math.pow(dy * 18, 2)) * Math.exp(-Math.pow(dx * 2.2, 2));
      const glow = ring + disk * 0.9;
      r += glow * 250;
      g += glow * 165;
      b += glow * 65;

      if (dist < 0.16) {
        r = 0;
        g = 0;
        b = 0;
      }
      return [r, g, b];
    },
  },
];

fs.mkdirSync(OUT_DIR, { recursive: true });
fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });

const records = [];
for (const spec of SPECS) {
  const outPath = path.join(OUT_DIR, spec.filename);
  const buf = renderWallpaper(spec.width, spec.height, spec.painter);
  fs.writeFileSync(outPath, buf);
  const sizeKb = Math.round(buf.length / 1024);
  const fileSizeLabel = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;

  records.push({
    id: spec.id,
    title: spec.title,
    category: spec.category,
    orientation: spec.orientation,
    width: spec.width,
    height: spec.height,
    imageUrl: `/uploads/starter/${spec.filename}`,
    featured: spec.featured,
    downloads: spec.downloads,
    createdAt: spec.createdAt,
    fileSizeLabel,
    dominantColor: spec.dominantColor,
    isStarter: true,
  });
  console.log(`Generated ${spec.filename} (${fileSizeLabel})`);
}

fs.writeFileSync(DATA_PATH, JSON.stringify(records, null, 2));
console.log(`Seeded ${records.length} wallpapers into ${DATA_PATH}`);
