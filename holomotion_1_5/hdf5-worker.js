importScripts('./assets/demo/vendor/h5wasm/h5wasm.js');

self.onmessage = async ({ data: { file, index, startFrame } }) => {
  let fs, h5;
  try {
    const module = await h5wasm.ready;
    fs = module.FS;
    const plugin = await fetch('./assets/demo/vendor/h5wasm/libH5Zlzf.so');
    if (!plugin.ok) throw new Error('Could not load the HDF5 LZF reader.');
    fs.mkdir('/filters');
    fs.writeFile('/filters/libH5Zlzf.so', new Uint8Array(await plugin.arrayBuffer()));
    module.insert_plugin_search_path('/filters', 0);
    fs.mkdir('/clip');
    fs.mount(fs.filesystems.WORKERFS, { blobs: [{ name: 'motion.h5', data: file }] }, '/clip');
    h5 = new h5wasm.File('/clip/motion.h5', 'r');
    const pelvis = h5.get('ref_root_pos');
    const rotation = h5.get('ref_root_rot');
    const joints = h5.get('ref_dof_pos');
    const total = joints?.shape?.[0];
    if (joints?.shape?.length !== 2 || joints.shape[1] !== 29 ||
        pelvis?.shape?.join(',') !== `${total},3` || rotation?.shape?.join(',') !== `${total},4`) {
      throw new Error('Expected G1 HDF5 with ref_root_pos, ref_root_rot and ref_dof_pos (29 joints).');
    }

    const fps = h5.attrs.fps?.value;
    if (fps !== undefined && Number(fps) !== 50) throw new Error('Export the G1 reference at 50 Hz.');
    const starts = h5.get('clips/start');
    const lengths = h5.get('clips/length');
    const count = starts?.shape?.[0] ?? 1;
    if (index < 0 || index >= count) throw new Error(`This file has ${count} clip${count === 1 ? '' : 's'}.`);
    const clipStart = starts ? Number(starts.slice([[index, index + 1]])[0]) : 0;
    const clipLength = lengths ? Number(lengths.slice([[index, index + 1]])[0]) : total;
    const start = clipStart + startFrame;
    const end = Math.min(start + 501, clipStart + clipLength);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) ||
        end - start < 2 || start < 0 || end > total) {
      throw new Error('Choose a start time with at least two frames remaining in the clip.');
    }
    const root = pelvis.slice([[start, end], []]);
    const quat = rotation.slice([[start, end], []]);
    const dof = joints.slice([[start, end], []]);
    const rows = new Float32Array((end - start) * 36);
    for (let i = 0; i < end - start; i++) {
      rows.set(root.subarray(i * 3, i * 3 + 3), i * 36);
      rows.set(quat.subarray(i * 4, i * 4 + 4), i * 36 + 3);
      rows.set(dof.subarray(i * 29, i * 29 + 29), i * 36 + 7);
    }
    self.postMessage({ rows }, [rows.buffer]);
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'Unable to read this HDF5 file.' });
  } finally {
    h5?.close();
    if (fs) fs.unmount('/clip');
  }
};
