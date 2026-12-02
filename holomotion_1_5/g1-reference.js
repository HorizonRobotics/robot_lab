import { Matrix4, Quaternion } from './assets/demo/vendor/three/three.module.min.js';

export function readHdf5(file, index, startFrame) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./hdf5-worker.js', import.meta.url));
    worker.onmessage = ({ data }) => {
      worker.terminate();
      if (data.error) reject(new Error(data.error));
      else resolve(data.rows);
    };
    worker.onerror = () => {
      worker.terminate();
      reject(new Error('Could not read this HDF5 file.'));
    };
    worker.postMessage({ file, index, startFrame });
  });
}

// The published G1 LAFAN1 references are XYZ, XYZW and 29 joint angles at 30 Hz.
const lafanRepository = 'https://huggingface.co/datasets/lvhaidong/LAFAN1_Retargeting_Dataset/resolve/07ff884/g1/';

export async function readLafan(clip, config) {
  let response;
  try {
    response = await fetch(new URL(clip.source, lafanRepository), { signal: AbortSignal.timeout(15000) });
    if (!response.ok) throw new Error();
  } catch {
    throw new Error('Could not download this LAFAN1 motion. Try again or choose an in-house recording.');
  }

  const lines = (await response.text()).trim().split(/\r?\n/);
  const sourceRate = 30;
  const start = clip.source_start_seconds * sourceRate;
  const span = Math.ceil((clip.frames - 1) * sourceRate / config.fps) + 1;
  const source = lines.slice(start, start + span).map((line) => line.split(',').map(Number));
  if (source.length !== span || source.some((row) => row.length !== 36 || !row.every(Number.isFinite))) {
    throw new Error('The LAFAN1 file does not contain the expected G1 data.');
  }

  const rows = new Float32Array(clip.frames * 36);
  for (let frame = 0; frame < clip.frames; frame++) {
    const t = frame * sourceRate / config.fps;
    const i = Math.floor(t);
    const blend = t - i;
    const a = source[i], b = source[Math.min(i + 1, source.length - 1)];
    const dot = a[3] * b[3] + a[4] * b[4] + a[5] * b[5] + a[6] * b[6];
    for (let j = 0; j < 36; j++) {
      const end = j >= 3 && j < 7 && dot < 0 ? -b[j] : b[j];
      rows[frame * 36 + j] = (1 - blend) * a[j] + blend * end;
    }
  }
  return packReference(rows, config);
}

export function packReference(rows, config) {
  const frames = rows.length / 36;
  const stride = 36 + 177;
  const buffer = new Float32Array(frames * stride);
  const matrix = new Matrix4();
  const rotation = new Quaternion();
  const rotations = Array.from({ length: frames }, (_, frame) => {
    const i = frame * 36;
    const j = frame * stride;
    if (!rows.subarray(i, i + 36).every(Number.isFinite)) throw new Error('The motion contains invalid numeric values.');
    rotation.fromArray(rows, i + 3);
    if (rotation.lengthSq() < 1e-12) throw new Error('The motion contains a zero root quaternion.');
    rotation.normalize();
    matrix.makeRotationFromQuaternion(rotation);
    buffer.set([rows[i] - rows[0], rows[i + 1] - rows[1], rows[i + 2]], j);
    buffer.set([rotation.w, rotation.x, rotation.y, rotation.z], j + 3);
    config.qids.forEach((address, k) => { buffer[j + address] = rows[i + 7 + k]; });
    const m = matrix.elements;
    return [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]];
  });

  for (let frame = 0; frame < frames; frame++) {
    const current = frame * stride;
    const rot = rotations[frame];
    buffer.set(rot, current + 36);
    for (let future = 0; future < 4; future++) {
      const k = Math.min(frame + 1 + 5 * future, frames - 1);
      const q = k * stride;
      const out = current + 45 + 42 * future;
      const dx = buffer[q] - buffer[current], dy = buffer[q + 1] - buffer[current + 1];
      const dz = buffer[q + 2] - buffer[current + 2];
      for (let i = 0; i < 3; i++) buffer[out + i] = rot[i] * dx + rot[i + 3] * dy + rot[i + 6] * dz;
      buffer.set(rotations[k], out + 3);
      config.qids.forEach((address, i) => { buffer[out + 12 + i] = buffer[q + address]; });
      buffer[out + 41] = buffer[q + 2];
    }
  }

  const initialVelocity = new Float32Array(35);
  for (let i = 0; i < 3; i++) initialVelocity[i] = 50 * (buffer[stride + i] - buffer[i]);
  const next = new Quaternion().fromArray(rows, 39).normalize();
  rotation.fromArray(rows, 3).normalize().invert().multiply(next);
  const length = Math.hypot(rotation.x, rotation.y, rotation.z);
  if (length > 1e-8) {
    const sign = rotation.w < 0 ? -1 : 1;
    const factor = sign * 100 * Math.atan2(length, Math.abs(rotation.w)) / length;
    initialVelocity.set([rotation.x * factor, rotation.y * factor, rotation.z * factor], 3);
  }
  config.vids.forEach((address, i) => {
    const q = config.qids[i];
    initialVelocity[address] = 50 * (buffer[stride + q] - buffer[q]);
  });
  return { buffer, frames, initial_velocity: [...initialVelocity] };
}
