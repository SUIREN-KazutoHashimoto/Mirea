# Quest Browser video playback

Mirea uses its normal HTML video player for flat video. In a compatible browser on a
trusted HTTPS origin, the player adds a **VR形式** (VR format) selector under the video
controls. Open a video, choose **180°** or **360°** and **2D**, **3D 左右** (side-by-side),
or **3D 上下** (top-bottom), then select **VRで見る**. The right side or bottom half is
the right eye. The format is chosen manually for each player; **通常（2D）** remains
the default. Use the controller trigger to pause/resume, and the system controls to
leave immersive mode. The existing video and playback position are retained.

The VR modes expect an equirectangular projection. Dual-fisheye, cubemap and other
projections are not converted. The existing server and browser still decide what can
be decoded; a support check does not guarantee high-resolution codecs or all files.
Browsers without the immersive media layer keep the unchanged 2D player. No access
or server settings need to change for this feature.

## Verification

Run the normal player/stream tests. For the isolated browser check, set
`MIREA_QUEST_FIXTURE` to a synthetic MP4, then run
`node scripts/check-quest-video.mjs` from the checkout. It opens a loopback-only
server with no accounts or private media and uses an actual 2D video plus a mock
XR device. It checks all six XR layouts, source reuse, pause, exit, rejection and
cleanup. It does not test headset rendering.

Before release, use the actual Quest Browser on an authorized, private HTTPS
test instance. Play a flat file, a front-marked 180° clip, and a marked 360° clip.
Use distinct left and right markers for the SBS/TB variants. Verify directions,
eye order, no stretch or wrap at the seams, audio, resume position on return,
seeking after exit, controller input, an unsupported file and safe access for
authorized users only. Record the headset/browser versions and the sample formats.

Implementation references: [Meta WebXR Layers](https://developers.meta.com/vr/documentation/web/webxr-layers/)
and [W3C WebXR Layers](https://www.w3.org/TR/webxrlayers-1/).
