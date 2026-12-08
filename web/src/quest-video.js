const modes = Object.freeze({
  '180-mono': ['180° / 2D', Math.PI, 'mono'],
  '180-sbs': ['180° / 3D 左右', Math.PI, 'stereo-left-right'],
  '180-tb': ['180° / 3D 上下', Math.PI, 'stereo-top-bottom'],
  '360-mono': ['360° / 2D', 2*Math.PI, 'mono'],
  '360-sbs': ['360° / 3D 左右', 2*Math.PI, 'stereo-left-right'],
  '360-tb': ['360° / 3D 上下', 2*Math.PI, 'stereo-top-bottom'],
});

export function vrLayerOptions(mode, space) {
  if (!Object.hasOwn(modes, mode)) throw new RangeError('Unknown VR video format');
  const [,centralHorizontalAngle,layout] = modes[mode];
  return {space, layout, centralHorizontalAngle, upperVerticalAngle:Math.PI/2,
    lowerVerticalAngle:-Math.PI/2, radius:8};
}

export function mountQuestVideo(root, video, doc = document) {
  const win = doc.defaultView;
  const xr = win?.navigator?.xr;
  const Binding = win?.XRMediaBinding;
  if (!win?.isSecureContext || !xr?.isSessionSupported || !xr.requestSession ||
      typeof Binding?.prototype?.createEquirectLayer !== 'function') return () => {};
  const controls = root.querySelector('.player-mode-controls');
  if (!controls) return () => {};
  const group = doc.createElement('div');
  group.className = 'player-vr';
  const label = doc.createElement('label');
  label.textContent = 'VR形式 ';
  const select = doc.createElement('select');
  const empty = doc.createElement('option');
  empty.value = '';
  empty.textContent = '通常（2D）';
  select.append(empty);
  for (const [value,[name]] of Object.entries(modes)) {
    const option = doc.createElement('option');
    option.value = value;
    option.textContent = name;
    select.append(option);
  }
  label.append(select);
  const button = doc.createElement('button');
  button.type = 'button';
  button.textContent = 'VRで見る';
  button.title = 'VR中はトリガーで再生・一時停止。Metaボタンから終了できます。';
  const status = doc.createElement('span');
  status.className = 'player-vr-status';
  status.setAttribute('role','status');
  group.append(label,button,status);
  let disposed = false, available = false, pending = false, session = null;
  const refresh = () => {
    button.disabled = !available || pending || Boolean(session) ||
      !select.value || !video.videoWidth || video.readyState < 1;
    select.disabled = pending || Boolean(session);
  };
  const availability = async () => {
    try {
      const supported = await xr.isSessionSupported('immersive-vr');
      if (disposed) return;
      available = supported;
      if (available && !group.parentNode) controls.prepend(group);
      else if (!available) group.remove();
      refresh();
    } catch { /* A non-XR browser retains the normal video player. */ }
  };
  void availability();
  xr.addEventListener?.('devicechange',availability);
  const mediaEvents = ['loadedmetadata','loadstart','emptied','error','resize'];
  for (const event of mediaEvents) video.addEventListener(event,refresh);
  select.addEventListener('change',() => { status.textContent = ''; refresh(); });
  const stop = value => { try { return Promise.resolve(value?.end()).catch(() => {}); } catch { return Promise.resolve(); } };
  button.addEventListener('click',async () => {
    if (disposed || button.disabled) return;
    const mode = select.value;
    pending = true;
    status.textContent = '';
    refresh();
    let current;
    try {
      // No awaited work before requestSession: the controller click provides activation.
      current = await xr.requestSession('immersive-vr',{requiredFeatures:['layers']});
      if (disposed) { await stop(current); return; }
      session = current;
      current.addEventListener('end',() => {
        if (session === current) { session = null; refresh(); }
      },{once:true});
      const space = await current.requestReferenceSpace('local');
      if (disposed || session !== current) return;
      const layer = new Binding(current).createEquirectLayer(video,vrLayerOptions(mode,space));
      current.updateRenderState({layers:[layer]});
      // Keep one XR callback pending so the compositor can present and update the media.
      const frame = () => {
        if (!disposed && session === current) current.requestAnimationFrame(frame);
      };
      current.requestAnimationFrame(frame);
      const resume = () => {
        try { Promise.resolve(video.play()).catch(() => {}); } catch { /* Try again using the trigger. */ }
      };
      current.addEventListener('select',() => {
        if (disposed || session !== current) return;
        if (video.paused) resume(); else video.pause();
      });
      if (video.paused) resume();
    } catch {
      if (session === current) session = null;
      if (!disposed) status.textContent = 'VRを開始できません。通常の再生は引き続き使えます。';
      await stop(current);
    } finally { pending = false; if (!disposed) refresh(); }
  });
  refresh();
  return () => {
    disposed = true;
    xr.removeEventListener?.('devicechange',availability);
    for (const event of mediaEvents) video.removeEventListener(event,refresh);
    const current = session;
    session = null;
    void stop(current);
    group.remove();
  };
}
