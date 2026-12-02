import * as THREE from './assets/demo/vendor/three/three.module.min.js';

async function load(name, format) {
  const response = await fetch(new URL(`./assets/demo/${name}`, import.meta.url));
  if (!response.ok) throw new Error(`Could not load ${name}`);
  return response[format]();
}

export async function makeG1View(canvas, config) {
  const [parts, packed] = await Promise.all([
    load('g1-geometry.json', 'json'),
    load('g1-geometry.bin', 'arrayBuffer'),
  ]);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9f1fa);
  scene.fog = new THREE.Fog(0xe9f1fa, 5, 14);
  scene.add(new THREE.HemisphereLight(0xf3f9ff, 0x667687, 2.15));
  const key = new THREE.DirectionalLight(0xffffff, 2.8);
  key.position.set(3, -4, 6);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xc4deff, 1.6);
  rim.position.set(-4, 2, 4);
  scene.add(rim);

  const grid = new THREE.GridHelper(26, 52, 0xa9bfd5, 0xc4d5e5);
  grid.rotation.x = Math.PI / 2;
  scene.add(grid);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 28), new THREE.MeshBasicMaterial({ color: 0xe1ebf6 }));
  floor.position.z = -.005;
  scene.add(floor);

  const finish = new THREE.MeshStandardMaterial({ color: 0xb0bdc8, metalness: .2, roughness: .45 });
  const goal = new THREE.MeshBasicMaterial({ color: 0x2b9f9f, opacity: .32, transparent: true, depthWrite: false });
  const robot = config.body_names.map(() => new THREE.Group());
  const reference = config.body_names.map(() => new THREE.Group());
  scene.add(...robot, ...reference);
  for (const part of parts) {
    const geometry = new THREE.BufferGeometry();
    const coordinates = new Float32Array(packed, part.offset, part.vertices * 3);
    const indices = new Uint32Array(packed, part.offset + coordinates.byteLength, part.indices);
    geometry.setAttribute('position', new THREE.BufferAttribute(coordinates, 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    robot[part.body].add(new THREE.Mesh(geometry, finish));
    reference[part.body].add(new THREE.Mesh(geometry, goal));
  }

  const camera = new THREE.PerspectiveCamera(37, 1, .025, 32);
  camera.up.set(0, 0, 1);
  let yaw = -.67, pointerX = 0, redraw = () => {};
  let width = 0, height = 0;

  function position(groups, data) {
    const xyz = data?.xpos, quat = data?.xquat;
    groups.forEach((group, i) => {
      group.visible = Boolean(data);
      if (!data) return;
      group.position.fromArray(xyz, 3 * i);
      const k = 4 * i;
      group.quaternion.set(quat[k + 1], quat[k + 2], quat[k + 3], quat[k]);
    });
  }

  function draw(sim, ref) {
    const nextWidth = canvas.clientWidth || 960;
    const nextHeight = canvas.clientHeight || 520;
    if (width !== nextWidth || height !== nextHeight) {
      width = nextWidth;
      height = nextHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    position(robot, sim);
    position(reference, ref);
    const [x, y] = sim.qpos;
    grid.position.set(Math.round(x * 2) / 2, Math.round(y * 2) / 2, 0);
    floor.position.set(grid.position.x, grid.position.y, -.005);
    const distance = 2.85;
    camera.position.set(x + distance * Math.cos(yaw), y + distance * Math.sin(yaw), 1.48);
    camera.lookAt(x, y, .69);
    renderer.render(scene, camera);
  }

  canvas.addEventListener('pointerdown', (event) => {
    pointerX = event.clientX;
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!canvas.hasPointerCapture(event.pointerId)) return;
    yaw += (event.clientX - pointerX) * .012;
    pointerX = event.clientX;
    redraw();
  });
  canvas.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    yaw += event.key === 'ArrowLeft' ? -.14 : .14;
    redraw();
  });
  new ResizeObserver(() => redraw()).observe(canvas);
  return { draw, onOrbit: (callback) => { redraw = callback; } };
}
