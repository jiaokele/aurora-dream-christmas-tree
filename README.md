# Aurora Dream Christmas Tree

A full-screen, UI-free 3D WebGL particle installation built with **React**, **Three.js (React Three Fiber)**, custom **GLSL shaders**, and a procedural **Web Audio API** soundtrack.

在极光星湖之上呈现一棵全屏、零文字零按钮的 3D 梦幻粒子圣诞树：包含 **4 套随机电影级开场动画**、**粒子守恒烟花汇聚**、**空间流光波随机换色（含梦幻 RGB 棱镜流光）**、**动态流光光晕雪花**、**远景极光直线流星**，以及纯代码实时合成的 **Web Audio 原创冬夜配乐**。

---

## Live Preview & Standalone HTML / 在线预览与离线单文件

- **Online Demo (GitHub Pages)**: https://jiaokele.github.io/aurora-dream-christmas-tree/
- **Offline Single-File HTML**: Download `aurora-dream-christmas-tree.html` from [Releases](https://github.com/jiaokele/aurora-dream-christmas-tree/releases) and double-click to open directly in any modern browser (zero server, zero internet required).

---

## Core Features / 核心特性

### 1. Four Randomized Cinematic Intros / 四套随机电影入场剧本
Every page load randomly selects a distinct 12.4-second cinematic opening (avoiding consecutive repeats via `sessionStorage`), seamlessly handing camera control to `OrbitControls` once the tree settles:

- **`skip`（星辰点水）**：A glowing comet swoops over the aurora lake, skipping across the water 3 times with splashes and concentric luminous ripples before spiraling to the apex.
- **`firefly`（萤火虫星群汇聚）**：Hundreds of warm glowing firefly particles drift and shimmer over the lake with mirror reflections, then stream spirally into the lake center and rise in a luminous column.
- **`meteor`（流星雨坠湖汇聚）**：5–7 straight, radiant meteors plunge from the upper aurora sky into the lake, sparking expanding ripples and splashes before an anti-gravity stardust waterfall surges skyward.
- **`vortex`（极光天幕星涡倾泻）**：A celestial vortex condenses high in the aurora curtains and cascades down to the lake, rebounding in a double helix toward the apex.

### 2. Particle-Conserving Burst & Formation / 粒子守恒无缝炸裂汇聚
- At `t = 5.32s`, the exact particles that compose the nebula tree, 3-lane spiral ribbons, 4-pointed star jewels, and upright particle 5-pointed top star erupt outward from the apex in one of 3 randomized 3D firework patterns (**willow**, **rings**, or **galaxy**).
- Rather than fading out and spawning a separate tree, the very same glowing burst particles decelerate and swirl inward into the grand 7-tier aurora nebula tree (`~24.2` height, `~10.3` base radius) and refined upright 5-pointed particle crown.

### 3. Spatial Flowing Color Sweeps & Random RGB Prism Theme / 流光波随机换色与 RGB 棱镜主题
- **20 curated aurora palettes** with subtle procedural HSL variations — randomized on load and on every automatic color transition.
- Color changes travel as a **spatial luminous wavefront** across the lake ripples, spiraling up the tree and ribbons, and sweeping across the aurora sky.
- **~28% chance of RGB Prismatic Mode**: transitions via the same spatial wavefront into a soft, ethereal full-spectrum aurora tree with 120° phase-offset tricolor spiral ribbons and prismatic sparkles.

### 4. Atmospheric Details / 极光细节氛围
- **Upright 5-Pointed Particle Top Star**: Constructed purely from glowing particles with traveling ridge light pulses, corner flares, and trailing stardust — never a solid mesh block.
- **Dynamic Luminous Halo Snowflakes**: Soft 6-petal glowing halo snowflakes with per-flake depth/focus variation, breathing scale pulses, and flowing iridescent shimmer — plus ~8% lucky flakes carrying delicate RGB prism dispersion.
- **360° Polar Aurora Sky, Distant Mountains & Lake Reflections**: Analytic sky dome with flowing vertical aurora curtains, straight far-background shooting stars occluded by the mountain silhouette, and real-time rippled particle reflections on the lake.
- **HalfFloat-Safe Rendering**: Uses custom RGB-additive / alpha-preserving blending and bounded radiance clamps to keep `Bloom` crisp without white blowout or dark alpha-overflow artifacts.

### 5. Procedural Web Audio Soundtrack / 纯代码原生 Web Audio 原创配乐
- Zero external audio files or audio libraries — synthesized in real time via Web Audio API (`src/music.ts`).
- Features a **32-bar, 80-second looping 3/4 winter waltz** with celesta, starlight harp arpeggios, lush aurora pad, warm bass swell, procedural stereo convolution reverb, and ping-pong delay.
- Synchronized opening cues tailored to all 4 intro scripts, plus subtle harp flourishes on color sweeps.
- **Controls (Zero UI)**:
  - **Drag / Scroll**: Orbit and zoom freely after the 12.4s intro.
  - **Click / Drag / Scroll once**: Smoothly unlocks & fades in audio (1.12s) if paused by browser autoplay policies.
  - **Press `M`**: Smoothly mute / unmute audio.

---

## Quick Start / 快速运行

Requires **Node.js 18+**.

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

Build a self-contained offline single-file HTML (`dist-single/aurora-dream-christmas-tree.html`, double-click runnable via `file://`):

```bash
npm run build:single
```

### Optional Preview Query Parameters / 可选定向预览参数
By default, both the intro script and color palette are randomized on every load. You can optionally pin them via URL query parameters:

- `?intro=skip` | `?intro=firefly` | `?intro=meteor` | `?intro=vortex` — Preview a specific cinematic opening.
- `?rgb=1` — Start directly in the RGB prismatic flowing aurora theme.
- Combine freely, e.g. `/?intro=firefly&rgb=1`.

---

## Project Architecture / 项目结构

```text
src/
├── App.tsx        # Scene assembly, CustomBlending particle pipeline, post-processing (Bloom / Vignette / ToneMapping)
├── opening.ts     # Randomized director state for 4 intro scripts, 3 firework patterns, and URL preview overrides
├── light.ts       # 20 harmonic aurora palettes, HSL variation, RGB prism shader helpers, and spatial sweep timeline
├── camera.ts      # Choreographed camera tracks for all 4 intros and seamless OrbitControls handoff
├── intro.ts       # Shaders for skip comet, firefly swarm, meteor plunge, aurora vortex funnel, splashes, and shockwave
├── tree.ts        # Particle-conserving firework-to-tree morph shaders (nebula tree, 3-lane ribbons, 4-point jewels, particle star)
├── sky.ts         # 360° aurora sky dome, mountain silhouette, straight background meteors, lake surface & concentric ripples
├── sprites.ts     # Shared point emitter, mirror reflection distortion, 4-point star glint, and dynamic luminous halo snowflakes
├── emitters.ts    # Deterministic GPU particle geometry builders
└── music.ts       # Procedural Web Audio API synthesizer & script-synchronized sound cues
```

---

## Tech Stack / 技术栈

- **React 18** + **TypeScript** + **Vite 5**
- **Three.js** + **@react-three/fiber** + **@react-three/drei**
- **@react-three/postprocessing** (Bloom, Vignette, ToneMapping)
- **Web Audio API** (native browser synthesizer)

---

## License

Released under the [MIT License](./LICENSE).
