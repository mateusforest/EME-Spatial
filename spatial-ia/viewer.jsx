import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RotateCcw, Maximize, SunMedium, Camera, Grid2X2, Move3D, ScanLine } from 'lucide-react'
import { IconBtn, download } from './common'
export default function Viewer({ src, onCapture, front }) {
  const host = useRef(),
    stage = useRef(),
    controls = useRef({}),
    [loading, set] = useState('Carregando o modelo…'),
    [level, L] = useState(0.83),
    [height, H] = useState(100)
  useEffect(() => {
    const el = host.current
    let renderer,
      orbit,
      scene,
      draco,
      env,
      ro,
      raf,
      disposed = false
    function dispose(root) {
      root?.traverse((n) => {
        n.geometry?.dispose()
        for (const m of [n.material].flat().filter(Boolean)) {
          for (const x of Object.values(m)) if (x?.isTexture) x.dispose()
          m.dispose()
        }
      })
    }
    async function init() {
      set('Carregando o modelo…')
      renderer = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
      renderer.setPixelRatio(Math.min(Math.max(1.5, window.devicePixelRatio), 2))
      renderer.toneMapping = T.ACESFilmicToneMapping
      renderer.toneMappingExposure = level
      el.appendChild(renderer.domElement)
      scene = new T.Scene()
      scene.background = new T.Color('#dbe0dc')
      const camera = new T.PerspectiveCamera(37, 1, 0.01, 10000)
      orbit = new OrbitControls(camera, renderer.domElement)
      orbit.enableDamping = true
      const room = new RoomEnvironment(),
        pmrem = new T.PMREMGenerator(renderer)
      env = pmrem.fromScene(room, 0.04)
      room.dispose()
      pmrem.dispose()
      scene.environment = env.texture
      scene.environmentIntensity = 0.48
      const hemi = new T.HemisphereLight(0xfffaf2, 0xd8e4e5, 0.85),
        sun = new T.DirectionalLight(0xfff4de, 1.7)
      sun.position.set(4, 8, 3)
      scene.add(sun, hemi)
      let invalidate = () => {}
      const resize = () => {
        const w = el.clientWidth,
          h = el.clientHeight
        if (!w || !h) return
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        invalidate()
      }
      ro = new ResizeObserver(resize)
      ro.observe(el)
      resize()
      const manager = new T.LoadingManager()
      manager.setURLModifier((u) => {
        const v = new URL(u, location.href)
        if (
          ['blob:', 'data:'].includes(v.protocol) ||
          (v.origin === location.origin &&
            (v.pathname.startsWith('/assets/residencial-atlantico/3d/draco/') ||
              v.href === new URL(src, location.href).href))
        )
          return u
        throw Error('Use um GLB com texturas incorporadas.')
      })
      draco = new DRACOLoader(manager).setDecoderPath('/assets/residencial-atlantico/3d/draco/')
      const gltf = await new GLTFLoader(manager).setDRACOLoader(draco).loadAsync(src)
      if (disposed) {
        dispose(gltf.scene)
        return
      }
      const model = gltf.scene
      scene.add(model)
      const box = new T.Box3().setFromObject(model),
        center = box.getCenter(new T.Vector3()),
        size = box.getSize(new T.Vector3())
      if (!size.length()) throw Error('O arquivo não tem geometria visível.')
      model.position.sub(center)
      const radius = size.length() / 2
      const clip = (y) => {
        renderer.clippingPlanes =
          y < 100 ? [new T.Plane(new T.Vector3(0, -1, 0), size.y * (y / 100 - 0.5))] : []
      }
      const cut = src.includes('/apartamento.glb') ? 70 : 100
      H(cut)
      clip(cut)
      camera.near = radius / 1500
      camera.far = radius * 80
      camera.updateProjectionMatrix()
      if (front) {
        orbit.minPolarAngle = 1
        orbit.maxPolarAngle = 2.15
        orbit.minAzimuthAngle = -0.65
        orbit.maxAzimuthAngle = 0.65
      }
      orbit.maxDistance = radius * 16
      orbit.minDistance = radius * 0.02
      if (src.startsWith('blob:')) {
        renderer.shadowMap.enabled = true
        sun.castShadow = true
        sun.position.multiplyScalar(radius / 5)
        sun.shadow.mapSize.set(1024, 1024)
        Object.assign(sun.shadow.camera, {
          left: -radius,
          right: radius,
          top: radius,
          bottom: -radius,
          near: 0.1,
          far: radius * 5,
        })
        sun.shadow.camera.updateProjectionMatrix()
        sun.shadow.normalBias = 0.025
        model.traverse((n) => {
          if (n.isMesh) n.castShadow = n.receiveShadow = true
        })
      }
      const grid = new T.GridHelper(radius * 4, 48, 0xacb7b2, 0xcdd2cf)
      grid.position.y = -size.y / 2 - 0.01
      grid.visible = false
      scene.add(grid)
      const reset = (top = false) => {
        orbit.target.set(0, 0, 0)
        camera.position
          .copy(
            top ? new T.Vector3(0, 1, 0.00001) : front ? new T.Vector3(0, 0, 1) : new T.Vector3(0.7, 1.35, 1),
          )
          .normalize()
          .multiplyScalar((radius * (front ? 3.25 : top ? 2.95 : 3.1)) / Math.min(camera.aspect, 1))
        orbit.update()
      }
      const snapshot = (send) => {
        const size = renderer.getSize(new T.Vector2()),
          ratio = renderer.getPixelRatio()
        try {
          renderer.setPixelRatio(2560 / Math.max(size.x, size.y))
          renderer.render(scene, camera)
          if (send) onCapture(renderer.domElement.toDataURL('image/png'))
          else renderer.domElement.toBlob((blob) => blob && download(blob, 'Spatial-3D.png'))
        } finally {
          renderer.setPixelRatio(ratio)
          renderer.render(scene, camera)
        }
      }
      controls.current = {
        reset,
        clip: (v) => {
          clip(v)
          invalidate()
        },
        light: (v) => {
          renderer.toneMappingExposure = v
          invalidate()
        },
        grid: () => {
          grid.visible = !grid.visible
          invalidate()
        },
        send: () => snapshot(true),
        capture: () => snapshot(false),
      }
      invalidate = () => {
        if (disposed || raf) return
        raf = requestAnimationFrame(() => {
          raf = 0
          if (!disposed) {
            orbit.update()
            renderer.render(scene, camera)
          }
        })
      }
      orbit.addEventListener('change', invalidate)
      reset()
      invalidate()
      set('')
    }
    init().catch((e) => {
      if (!disposed) {
        console.error(e)
        set('Não foi possível exibir o 3D. Verifique o WebGL e use um GLB com texturas incorporadas.')
      }
    })
    return () => {
      disposed = true
      cancelAnimationFrame(raf)
      ro?.disconnect()
      orbit?.dispose()
      draco?.dispose()
      env?.dispose()
      dispose(scene)
      scene?.traverse((n) => n.shadow?.dispose())
      renderer?.dispose()
      renderer?.domElement.remove()
      controls.current = {}
    }
  }, [src])
  return (
    <div className="viewer" ref={stage}>
      <div className="viewport" ref={host} />
      {loading && <div className="loading">{loading}</div>}
      <label className="cut3d">
        <span>Corte · {height === 100 ? 'Inteiro' : height + '%'}</span>
        <input
          type="range"
          min="5"
          max="100"
          step="1"
          aria-label="Altura do corte"
          value={height}
          onChange={(e) => {
            H(+e.target.value)
            controls.current.clip?.(+e.target.value)
          }}
        />
      </label>
      {onCapture && !loading && (
        <button className="btn send3D" onClick={() => controls.current.send?.()}>
          <Camera size={16} />
          Usar no render
        </button>
      )}
      <div className="vtools">
        <IconBtn title="Vista inicial" icon={RotateCcw} onClick={() => controls.current.reset?.()} />
        <IconBtn title="Vista superior" icon={ScanLine} onClick={() => controls.current.reset?.(true)} />
        <IconBtn title="Grade" icon={Grid2X2} onClick={() => controls.current.grid?.()} />
        <SunMedium size={17} />
        <input
          aria-label="Exposição"
          type="range"
          min=".25"
          max="2.5"
          step=".05"
          value={level}
          onChange={(e) => {
            L(+e.target.value)
            controls.current.light?.(+e.target.value)
          }}
        />
        <IconBtn title="Capturar imagem" icon={Camera} onClick={() => controls.current.capture?.()} />
        <IconBtn
          title="Tela cheia"
          icon={Maximize}
          onClick={() =>
            document.fullscreenElement ? document.exitFullscreen() : stage.current.requestFullscreen()
          }
        />
      </div>
    </div>
  )
}
