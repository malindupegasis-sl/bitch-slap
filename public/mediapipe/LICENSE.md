# MediaPipe files bundled here

Served from our own origin so face detection never touches a CDN (see CLAUDE.md, PRIVACY).

| File | Source | Licence |
|---|---|---|
| `wasm/vision_wasm_internal.js`, `wasm/vision_wasm_internal.wasm` | npm `@mediapipe/tasks-vision@1.2.3` (`node_modules/@mediapipe/tasks-vision/wasm/`) | Apache-2.0 |
| `face_landmarker.task` (sha256 `64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff`) | Google MediaPipe model `face_landmarker/float16/1` | Apache-2.0 |

When upgrading `@mediapipe/tasks-vision`, copy the two wasm files again — a unit test fails if they drift from the installed package.

Apache License 2.0: https://www.apache.org/licenses/LICENSE-2.0
