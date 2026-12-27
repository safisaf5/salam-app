// Gets the files that are too large for git, and checks each one against its checksum.
//   npm run setup        the two recitation models (46 MB)
//   npm run setup:ios    also ONNX Runtime for iOS, rebuilt from Microsoft's NuGet package (125 MB, needs a Mac)
// Files already there are left alone, so it can be run again at any time.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createReadStream, createWriteStream, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const APP = path.join(import.meta.dirname, '..');
const hf = (depot, version) => `https://huggingface.co/safisaf5/${depot}/resolve/${version}/onnx/model-int8.onnx`;
const MODELES = [
  { ou: 'assets/model/salam.onnx', url: hf('salam-hafs', '80f997f69dcbcc7779af0499a80d3d52b41e13ae'), sha256: 'ac562e4e1c1a7dc563ad895d08eb6f9393d845b4fef7142f5d5c7a1d4ea0aa49' },
  { ou: 'assets/model/salam-warsh.onnx', url: hf('salam-warsh', '487b0b85171fb74d167536464215e184da40d098'), sha256: 'bc39d574cfcce6b9507d9df329f75c59a05a37bf94e0f50915ccd848046461f1' },
];
const ORT = {   // download.onnxruntime.ai, the address used by the official pod, no longer answers
  ou: 'plugins/ort/pod-archive-onnxruntime-c-1.24.3.zip',
  url: 'https://api.nuget.org/v3-flatcontainer/microsoft.ml.onnxruntime/1.24.3/microsoft.ml.onnxruntime.1.24.3.nupkg',
  sha256: 'e4ab3b236c1b803e1e7167fe9a75caa1b82a2fd4ae82abbd130937c07517bcdb',
};

const empreinte = async (f) => { const h = createHash('sha256'); await pipeline(createReadStream(f), h); return h.digest('hex'); };

async function telecharger(url, f, sha256) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  mkdirSync(path.dirname(f), { recursive: true });
  const partiel = `${f}.partiel`;
  await pipeline(Readable.fromWeb(r.body), createWriteStream(partiel));
  const vu = await empreinte(partiel);
  if (vu !== sha256) { rmSync(partiel); throw new Error(`${url}: wrong checksum (${vu}), nothing was kept`); }
  renameSync(partiel, f);
}

for (const m of MODELES) {
  const f = path.join(APP, m.ou);
  if (existsSync(f)) {
    // a model of your own is kept, never replaced
    console.log((await empreinte(f)) === m.sha256 ? `ok          ${m.ou}` : `different   ${m.ou} (kept: delete it to get the published one)`);
    continue;
  }
  await telecharger(m.url, f, m.sha256);
  console.log(`downloaded  ${m.ou}`);
}

if (process.argv.includes('ios')) {
  const f = path.join(APP, ORT.ou);
  if (existsSync(f)) console.log(`ok          ${ORT.ou}`);
  else {
    const d = mkdtempSync(path.join(tmpdir(), 'ort-')), pod = path.join(d, 'pod'), dans = (...a) => execFileSync(...a, { cwd: pod, stdio: ['ignore', 'ignore', 'inherit'] });
    try {
      mkdirSync(pod);
      await telecharger(ORT.url, path.join(d, 'ort.nupkg'), ORT.sha256);
      dans('unzip', ['-qoj', '../ort.nupkg', 'LICENSE', 'runtimes/ios/native/onnxruntime.xcframework.zip']);
      dans('unzip', ['-qo', 'onnxruntime.xcframework.zip']);
      rmSync(path.join(pod, 'onnxruntime.xcframework.zip'));
      dans('cp', ['-R', 'onnxruntime.xcframework/ios-arm64/onnxruntime.framework/Headers', 'Headers']);
      dans('zip', ['-qry', '../pod.zip', '.']);
      execFileSync('mv', [path.join(d, 'pod.zip'), f]);
      console.log(`built       ${ORT.ou}`);
    } finally { rmSync(d, { recursive: true, force: true }); }
  }
}
