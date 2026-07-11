const manifestPath = "apps/web/dist/.vite/manifest.json";
const manifest = (await Bun.file(manifestPath).json()) as Record<string, { file: string; isEntry?: boolean }>;
const entry = Object.values(manifest).find((item) => item.isEntry);
if (!entry) throw new Error("Vite manifest has no entry chunk");
const size = Bun.file(`apps/web/dist/${entry.file}`).size;
const maximum = 500_000;
if (size > maximum) throw new Error(`Entry chunk is ${size} bytes; maximum is ${maximum}`);
console.log(`Entry chunk: ${size} bytes (${entry.file})`);
