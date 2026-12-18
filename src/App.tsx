import { useEffect, useMemo, useRef, type ComponentRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Bloom, EffectComposer, ToneMapping, Vignette } from '@react-three/postprocessing'
import { AddEquation, CustomBlending, OneFactor, ZeroFactor, type BufferGeometry, type Points, type ShaderMaterial } from 'three'
import { direct, distance, footprint, targetHeight } from './camera'
import { advance, lighting } from './light'
import { handoff, shot } from './opening'
import { createMusic } from './music'
import { createLayers } from './emitters'
import { screen, night } from './sky'

type Layer = ReturnType<typeof createLayers>[number]
type Light = ReturnType<typeof lighting>

function Particles({ layer, light }: { layer: Layer, light: Light }) {
  const points = useRef<Points<BufferGeometry, ShaderMaterial>>(null)
  useFrame(() => {
    if (!points.current) return
    const t = light.uTime.value
    const active = t >= layer.start && t < layer.until
    // Warm dormant programs without writing a single pixel, including lake copies.
    points.current.visible = active || t < 0.09
    points.current.material.colorWrite = active
  })
  return (
    <points ref={points} geometry={layer.geometry} frustumCulled={false}>
      <shaderMaterial
        colorWrite={layer.start === 0}
        uniforms={light} vertexShader={layer.vertex} fragmentShader={layer.fragment}
        transparent blending={CustomBlending} blendEquation={AddEquation} blendSrc={OneFactor} blendDst={OneFactor} blendEquationAlpha={AddEquation} blendSrcAlpha={ZeroFactor} blendDstAlpha={OneFactor} depthWrite={false} depthTest={false}
      />
    </points>
  )
}

function Scene() {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null)
  const music = useRef<ReturnType<typeof createMusic> | null>(null)
  useEffect(() => {
    const score = createMusic()
    music.current = score
    return () => {
      music.current = null
      score.dispose()
    }
  }, [])
  const light = useMemo(lighting, [])
  const reflection = useMemo(() => ({ ...light, uMirror: { value: true } }), [light])
  const layers = useMemo(createLayers, [])
  useEffect(() => () => {
    for (const layer of layers) layer.geometry.dispose()
  }, [layers])
  const size = useThree(s => s.size)
  const aspect = Math.max(0.1, size.width / Math.max(1, size.height))
  const fit = distance(aspect)
  const previousFit = useRef(fit)
  const free = useRef(false)

  // Run before drei updates its spherical coordinates. The last authored
  // pose and the first interactive pose share both camera and target.
  useFrame(({ camera, gl }, delta) => {
    const dt = Math.min(delta, 0.08)
    const t = advance(light, dt)
    music.current?.tick(t)
    light.uHeight.value = gl.domElement.height
    light.uDpr.value = gl.getPixelRatio()
    light.uWidth.value = footprint(aspect)
    const orbit = controls.current
    if (!orbit) return
    if (!free.current) {
      direct(camera, Math.min(t, handoff), aspect)
      if (t >= handoff) {
        orbit.target.set(0,targetHeight,0)
        orbit.enabled = true
        free.current = true
      }
    } else if (previousFit.current !== fit) {
      camera.position.sub(orbit.target).multiplyScalar(fit/previousFit.current).add(orbit.target)
    }
    previousFit.current = fit
    orbit.autoRotateSpeed = shot.orbit*Math.min(1, Math.max(0,t-handoff)*0.6)*0.26*dt*60
  }, -2)

  return (
    <>
      <OrbitControls ref={controls} enabled={false} enablePan={false} enableDamping
        dampingFactor={0.075} rotateSpeed={0.58} autoRotate
        minPolarAngle={0.94} maxPolarAngle={Math.PI/2 + Math.min(0.1, 5/fit)}
        minDistance={fit*0.62} maxDistance={fit*1.52} />
      <mesh frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial uniforms={light} vertexShader={screen} fragmentShader={night}
          depthWrite={false} depthTest={false} />
      </mesh>
      {layers.map(layer => <Particles key={layer.name} layer={layer} light={light} />)}
      {layers.filter(layer => layer.mirror).map(layer =>
        <Particles key={layer.name+'-lake'} layer={layer} light={reflection} />)}
      <EffectComposer multisampling={0} depthBuffer={false}>
        <Bloom luminanceThreshold={0.95} luminanceSmoothing={0.28}
          intensity={0.62} radius={0.54} mipmapBlur />
        <Vignette offset={0.32} darkness={0.43} />
        <ToneMapping />
      </EffectComposer>
    </>
  )
}

export default function App() {
  // Budget the half-float colour buffers and bloom chain on HiDPI displays.
  const pixels = Math.max(1, window.innerWidth * window.innerHeight)
  const dpr = Math.max(0.8, Math.min(window.devicePixelRatio, 1.5, Math.sqrt(2700000 / pixels)))
  return (
    <Canvas dpr={dpr} gl={{ antialias: false, alpha: false }}
      camera={{ position: [0, 14.9, 41], fov: 43, near: 0.1, far: 600 }}>
      <Scene />
    </Canvas>
  )
}
