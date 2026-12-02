import { packReference, readHdf5, readLafan } from './g1-reference.js';
import { makeG1View } from './g1-view.js';
import loadMuJoCo from './assets/demo/vendor/mujoco/mujoco.js';
import * as ort from './assets/demo/vendor/ort/ort.wasm.min.mjs';

const asset = (name) => new URL(`./assets/demo/${name}`, import.meta.url).href;
const stride = 36 + 177;
const memoryShape = [1, 2, 1, 8, 4, 64];
const get = (id) => document.getElementById(id);
const tensor = (data, size) => new ort.Tensor('float32', data, size);

async function load(name, kind) {
  const response = await fetch(asset(name));
  if (!response.ok) throw new Error(`Could not load ${name}`);
  return response[kind]();
}

export async function startDemo() {
  // Single-threaded WASM avoids requiring cross-origin isolation on Pages.
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = asset('vendor/ort/');
  const [mj, session, config, xml] = await Promise.all([
    loadMuJoCo(),
    ort.InferenceSession.create(asset('generalist.onnx'), { executionProviders: ['wasm'] }),
    load('generalist.json', 'json'),
    load('g1.xml', 'text'),
  ]);
  if (config.checkpoint !== 150000 || config.fps !== 50) throw new Error('Invalid policy configuration');
  const model = mj.MjModel.from_xml_string(xml);
  const sim = new mj.MjData(model);
  const reference = new mj.MjData(model);
  const canvas = get('demo-view');
  const chooser = get('demo-clips');
  const toggle = get('demo-toggle');
  const status = get('demo-status');
  const time = get('demo-time');
  const overlay = get('demo-reference');
  const painter = await makeG1View(canvas, config);
  const buttons = [];
  const defaultClip = config.clips.findIndex((entry) => !entry.source);
  let selected = defaultClip;
  const cache = new Map();
  let clip, frames, tick, memory, previous;
  let playing = false, generation = 0;

  function paint() {
    if (!frames) return;
    if (overlay.checked) {
      reference.qpos.set(frames.subarray(tick * stride, tick * stride + 36));
      mj.mj_forward(model, reference);
    }
    painter.draw(sim, overlay.checked ? reference : null);
    time.value = `${(tick / 50).toFixed(1)} s`;
  }
  function pause() {
    playing = false;
    generation++;
    toggle.textContent = 'Play';
  }
  function setClip(chosen, data, index) {
    if (data.length !== chosen.frames * stride) throw new Error('Invalid reference data');
    clip = chosen;
    selected = index;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === selected)));
    frames = data;
    tick = 0;
    memory = new Float32Array(2 * 8 * 4 * 64);
    previous = new Float32Array(29);
    mj.mj_resetData(model, sim);
    sim.qpos.set(frames.subarray(0, 36));
    sim.qvel.set(clip.initial_velocity);
    mj.mj_forward(model, sim);
    status.textContent = `${clip.name} · Stage 1 generalist · 50 Hz`;
    toggle.disabled = false;
    paint();
  }

  function reset() {
    pause();
    setClip(clip, frames, selected);
  }

  async function select(index) {
    pause();
    const request = generation;
    const chosen = config.clips[index];
    toggle.disabled = true;
    status.textContent = 'Loading reference…';
    try {
      if (!cache.has(index)) {
        let preview = null;
        const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
        if (chosen.source && local) {
          preview = await load(chosen.file, 'arrayBuffer').catch(() => null);
        }
        const entry = chosen.source && !preview
          ? await readLafan(chosen, config)
          : { ...chosen, buffer: new Float32Array(preview ?? await load(chosen.file, 'arrayBuffer')) };
        cache.set(index, entry);
      }
      if (request !== generation) return;
      const entry = cache.get(index);
      setClip({ ...chosen, ...entry }, entry.buffer, index);
    } catch (error) {
      if (request !== generation) return;
      throw error;
    }
  }

  function reportError(error) {
    console.error(error);
    pause();
    status.textContent = error.message || 'Simulation stopped. Choose a reference to retry.';
    toggle.disabled = !clip;
  }

  async function step(request) {
    if (!playing || request !== generation) return;
    const start = performance.now();
    const q = sim.qpos, dq = sim.qvel;
    const proprio = new Float32Array(65);
    config.qids.forEach((address, i) => { proprio[i] = q[address]; });
    config.vids.forEach((address, i) => { proprio[29 + i] = dq[address]; });
    proprio.set(dq.subarray(3, 6), 58);
    proprio.set(q.subarray(3, 7), 61);
    const offset = tick * stride + 36;
    const outputs = await session.run({
      proprio: tensor(proprio, [1, 65]),
      reference: tensor(frames.subarray(offset, offset + 177), [1, 177]),
      previous_action: tensor(previous, [1, 29]),
      memory: tensor(memory, memoryShape),
      step: new ort.Tensor('int64', BigInt64Array.of(BigInt(tick)), [1]),
    });
    if (request !== generation) return;
    previous = Float32Array.from(outputs.actions.data);
    memory = Float32Array.from(outputs.present_memory.data);
    if (!previous.every(Number.isFinite)) throw new Error('Invalid actor output');
    for (let sub = 0; sub < 4; sub++) {
      const q = sim.qpos, dq = sim.qvel, applied = sim.qfrc_applied;
      for (let i = 0; i < 29; i++) {
        const target = config.default[i] + config.scales[i] * previous[i];
        const force = config.kp[i] * (target - q[config.qids[i]]) - config.kd[i] * dq[config.vids[i]];
        applied[config.vids[i]] = Math.max(-config.torque[i], Math.min(config.torque[i], force));
      }
      mj.mj_step(model, sim);
    }
    mj.mj_forward(model, sim);
    tick++;
    paint();
    if (tick + 1 >= clip.frames) {
      pause();
      toggle.textContent = 'Replay';
      status.textContent = 'Clip finished';
      return;
    }
    setTimeout(() => step(request).catch(reportError), Math.max(0, 20 - (performance.now() - start)));
  }

  chooser.replaceChildren();
  for (const group of new Set(config.clips.map((entry) => entry.group || 'In-house'))) {
    const section = document.createElement('div');
    const label = document.createElement('h3');
    label.textContent = group;
    section.append(label);
    config.clips.forEach((entry, i) => {
      if ((entry.group || 'In-house') !== group) return;
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = entry.name;
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', () => select(i).catch(reportError));
      section.append(button);
      buttons[i] = button;
    });
    chooser.append(section);
  }
  await select(defaultClip);
  toggle.addEventListener('click', async () => {
    if (playing) { pause(); return; }
    try {
      if (tick + 1 >= clip.frames) reset();
      playing = true;
      toggle.textContent = 'Pause';
      await step(++generation);
    } catch (error) { reportError(error); }
  });
  get('demo-reset').addEventListener('click', reset);
  get('demo-import-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const file = get('demo-file').files[0];
    if (!file) return;
    pause();
    const request = generation;
    toggle.disabled = true;
    status.textContent = 'Reading local reference…';
    try {
      const rows = await readHdf5(file, Number(get('demo-file-index').value) - 1,
        Math.round(Number(get('demo-file-start').value) * config.fps));
      if (request !== generation) return;
      const reference = packReference(rows, config);
      setClip({ ...reference, name: file.name }, reference.buffer, -1);
    } catch (error) {
      if (request === generation) reportError(error);
    }
  });
  get('demo-import').hidden = false;
  overlay.addEventListener('change', paint);
  painter.onOrbit(paint);
  canvas.hidden = false;
  get('demo-controls').hidden = false;
  paint();
  return { pause: () => { if (playing) pause(); } };
}
