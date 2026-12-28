import { createHash } from "node:crypto";
import { copyFile, mkdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const mobile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const artifactAssets = path.join(mobile, ".tools", "tinyasr-f23187c", "artifacts", "assets");
const demoRoot = process.env.TINYASR_DEMO_PATH ?? "E:\\Speech-to-text-Uzbek";
const demoAssets = path.join(demoRoot, "vendor", "tinyasr");
const output = path.join(mobile, "dist", "tinyasr");
const expected = {
  model: "525696FB30A35CA5ADB5615FAEC55553F451B9C2AA5401B33FA15BEC2AE833B6",
  vad: "4F4FD094F7D05A852D037C5C190C91FD2C0B87047F4F788DA63AD7322E7FBC13",
  wasm: "EF3850040ECBE7A8BDDCA33B6329F5614D516246224B0DBEFCD0DF827918C3CF",
};

async function existing(...candidates) {
  for (const file of candidates) {
    try {
      await stat(file);
      return file;
    } catch {
      // Try the next known local artifact location.
    }
  }
  throw new Error(`TinyASR web build asset is missing: ${candidates.join(" or ")}`);
}

async function verify(file, checksum, label) {
  const { createReadStream } = await import("node:fs");
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  if (hash.digest("hex").toUpperCase() !== checksum) throw new Error(`${label} checksum does not match the Android TinyASR model.`);
}

const files = [
  {
    source: await existing(path.join(artifactAssets, "uz.tzf.gzip"), path.join(demoAssets, "models", "uz.tzf.gz")),
    name: "uz.tzf.gz",
    checksum: expected.model,
  },
  {
    source: await existing(path.join(artifactAssets, "silero_vad.onnx.gzip"), path.join(demoAssets, "models", "silero_vad.onnx.gz")),
    name: "silero_vad.onnx.gz",
    checksum: expected.vad,
  },
  {
    source: path.join(mobile, "public", "tinyasr", "tinyasr.wasm"),
    name: "tinyasr.wasm",
    checksum: expected.wasm,
  },
  {
    source: await existing(path.join(artifactAssets, "tinyasr-LICENSE.txt"), path.join(demoAssets, "LICENSE")),
    name: "tinyasr-LICENSE.txt",
  },
];

await mkdir(output, { recursive: true });
for (const file of files) {
  if (file.checksum) await verify(file.source, file.checksum, file.name);
  await copyFile(file.source, path.join(output, file.name));
}
console.log("Prepared the verified Uzbek TinyASR model and WebAssembly runtime in mobile/dist/tinyasr.");
