# Photo Booth

A vintage-film photo booth that runs in the browser. You start in a 3D dressing room, try on
accessories in the mirror (face tracking), walk through the curtain to the booths (Christmas, Tết,
Pink), shoot a strip, then arrange your photos and save the strip and a video.

## Layout

| Path | What it is |
| --- | --- |
| `index.html` | The 3D dressing room (start page). Three.js scene, AR mirror, wardrobe. |
| `booths.html` | The booth row and the inside of a booth: picker, live screen, review and saving. |
| `js/booth-tv.js` | The booth screen: camera, face tracking, backdrop cut-out, shoot, recording, review, drag and drop. |
| `js/perf.js` | Frame pacing: 30 fps on weak devices, 60 fps elsewhere. Picture quality is the same everywhere. |
| `assets/3d/` | Models, textures and the HDR used by the dressing room (see `assets/3d/CREDITS.md`). |
| `assets/props/` | Accessory pictures: Fluent Emoji 3D (MIT, see its `NOTICE.md`) and our own drawings. |
| `prototypes/` | Earlier drafts kept for reference; not linked from the app. |

Three.js and MediaPipe load from jsDelivr / Google storage, so the booth needs internet on first load.

## Run locally

Any static server from the project root, for example:

```
python -m http.server 5500
```

then open http://localhost:5500/. The camera only works on `localhost` or HTTPS.

## Quality override

Add `?q=lite` (30 fps) or `?q=full` (60 fps) to the address once; it is remembered. `?q=auto` goes back to detecting the device.
