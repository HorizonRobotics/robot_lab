# HoloMotion-1.5 project page

Serve the `robot_lab` directory with `python3 -m http.server 8765` and open
`/holomotion_1_5/`. The public path matches the technical report.

Open **Demo** from the project header to load the simulator. Closing the
dialog pauses playback. The browser runs the Stage 1 150K generalist in
ONNX Runtime Web, advances the
29-joint G1 plant in MuJoCo, and renders its meshes in Three.js. The optional
reference overlay shows the target motion. Benchmark results on the page refer
to the complete model in the paper's benchmark environments.

The ONNX export keeps the shared weights. All 27 shared parameter tensors were
verified against the released policy, including four FFN tensors that moved
namespaces. The position tables cover 512 policy steps. The demo can play up to
10 seconds from a selected offset.

## Use your own G1 motion

Run the [official conversion](https://github.com/HorizonRobotics/HoloMotion/blob/master/docs/motion_retargeting.md#build-robot-training-h5)
at 50 Hz, then choose a generated `.h5` shard under **Use your own G1 motion**.
The browser reads `ref_root_pos`, `ref_root_rot` (xyzw), and `ref_dof_pos` in
the training joint order. The clip index is one-based. The file is read locally
and only the selected slice is loaded into simulation.

The motion library includes in-house PICO and Noitom captures and short excerpts
from the [LAFAN1 G1 Retargeting Dataset](https://huggingface.co/datasets/lvhaidong/LAFAN1_Retargeting_Dataset).
When selected, LAFAN1 motions are fetched from the source and resampled in the
browser. The built-in PICO and Noitom recordings are bundled.

Vendored versions are `@mujoco/mujoco@4.1.0`, `onnxruntime-web@1.23.2`,
`three@0.183.2` and `h5wasm@0.10.3`. Notices are in `assets/demo/vendor/`.
The project film uses *Digital Clouds* by Alejandro Magaña (A. M.) under
the [Mixkit Stock Music Free License](https://mixkit.co/license/#musicFree).
