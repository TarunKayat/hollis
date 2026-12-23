import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ACESFilmicToneMapping, Object3D, PCFShadowMap, PerspectiveCamera, Plane, Raycaster, Vector2, Vector3,
} from 'three';
import { bridge } from '../bridge';
import { prefs } from '../prefs';
import { useStore } from '../store';
import { loadHollis } from './model';
import { Rig, clamp } from './Rig';

/** 24 mm of sensor height behind a 50 mm lens. */
const FOV_50MM = (2 * Math.atan(12 / 50) * 180) / Math.PI;

/** Frames Hollis right of centre, or above the text on tall screens. */
function Framing() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera;
  const { width, height } = useThree((s) => s.size);
  useEffect(() => {
    const aspect = width / height;
    const tall = aspect < 0.95;
    const distance = tall ? Math.max(9.8, 5.3 / aspect) : aspect < 1.5 ? 9.8 : 8.9;
    camera.fov = FOV_50MM;
    camera.position.set(0, 0.68, distance);
    camera.lookAt(0, 0.6, 0);
    // Shift the lens rather than turn the camera, so he is not distorted.
    const x = tall ? 0 : -0.225;
    const y = tall ? 0.17 : -0.005;
    camera.setViewOffset(width, height, x * width, y * height, width, height);
  }, [camera, width, height]);
  return null;
}

/** Seamless studio paper, lit from behind the shoulders. */
const backdrop = {
  uniforms: {},
  vertexShader: `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec2 vP;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
    void main(){
      float d = length((vP - vec2(-.3, .2)) * vec2(.8, 1.));
      vec3 c = mix(vec3(.71, .735, .665), vec3(.27, .3, .262), smoothstep(.2, 7.2, d));
      gl_FragColor = vec4(c + (h(gl_FragCoord.xy) - .5) * .008, 1.);
      #include <colorspace_fragment>
    }`,
};
function Backdrop() {
  return (
    <mesh position={[0, 0, -4]}>
      <planeGeometry args={[34, 24]} />
      <shaderMaterial args={[backdrop]} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Lights() {
  const target = useMemo(() => {
    const o = new Object3D();
    o.position.set(0, 0.5, 0);
    return o;
  }, []);
  const size = 1024;
  return (
    <>
      <primitive object={target} />
      <spotLight
        target={target} position={[-3.6, 4.6, 5.2]} angle={0.42} penumbra={1} intensity={150} color="#ffe9cf"
        castShadow shadow-mapSize={[size, size]} shadow-bias={-0.0006} shadow-normalBias={0.02} shadow-radius={3.5}
        shadow-camera-near={3} shadow-camera-far={13}
      />
      <spotLight target={target} position={[4.4, 2.4, -3]} angle={0.6} penumbra={1} intensity={130} color="#bcd3ff" />
      <spotLight target={target} position={[-4.2, 2, -3.2]} angle={0.6} penumbra={1} intensity={60} color="#fff1dd" />
    </>
  );
}

/** A small photo studio rendered once into a floating-point environment map. */
function Studio() {
  return (
    <Environment resolution={256} frames={1} environmentIntensity={0.72}>
      <color attach="background" args={['#5c625a']} />
      <Lightformer form="rect" intensity={5} color="#fff2e0" position={[-4.5, 4, 4]} scale={[3.4, 3.4, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={3} color="#d4e2ff" position={[5.5, 1.5, 0.5]} scale={[1.1, 6, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={2} color="#ffffff" position={[0, 6, -1]} scale={[7, 2, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={0.05} color="#1c1a17" position={[0, -4, 3]} scale={[12, 5, 1]} target={[0, 0, 0]} />
      <Lightformer form="rect" intensity={0.12} color="#26292a" position={[1.5, 0, 7]} scale={[6, 6, 1]} target={[0, 0, 0]} />
    </Environment>
  );
}

function Hollis({ root }: { root: Object3D }) {
  const rig = useMemo(() => new Rig(root), [root]);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const tools = useMemo(
    () => ({ ray: new Raycaster(), plane: new Plane(new Vector3(0, 0, 1), -2.6), ndc: new Vector2(), hit: new Vector3(), look: { yaw: 0, pitch: 0 } }),
    [],
  );

  useEffect(() => {
    bridge.attach(rig);
    return () => bridge.detach();
  }, [rig]);

  useFrame(({ clock }, dt) => {
    const time = clock.elapsedTime;
    const { phase } = useStore.getState();
    const target = bridge.gaze(performance.now());
    if (target) {
      tools.ndc.set((target.x / size.width) * 2 - 1, 1 - (target.y / size.height) * 2);
      tools.ray.setFromCamera(tools.ndc, camera);
      if (tools.ray.ray.intersectPlane(tools.plane, tools.hit)) {
        const d = tools.hit.sub(rig.headWorld);
        tools.look.yaw = clamp(Math.atan2(d.x, d.z), -1.1, 1.1);
        tools.look.pitch = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.7, 0.7);
      }
    } else {
      // Nobody to watch: glance about, holding each look for a few seconds.
      const beat = Math.floor(time / 3.1);
      const r = (n: number) => { const s = Math.sin((beat + n) * 91.7) * 4375.5; return (s - Math.floor(s)) * 2 - 1; };
      tools.look.yaw = r(1) * 0.42 - 0.08;
      tools.look.pitch = r(5) * 0.16;
    }
    rig.update(dt, time, {
      ...tools.look,
      awake: phase !== 'asleep',
      thinking: phase === 'thinking',
      speaking: phase === 'speaking' || phase === 'greeting',
      reduced: prefs.reduced,
    });
  });
  return <primitive object={root} />;
}

/** Tells the page the first real frame is on screen. */
function Ready({ onReady }: { onReady: () => void }) {
  const frames = useRef(0);
  useFrame(() => {
    if (++frames.current === 3) onReady();
  });
  return null;
}

export default function Scene({ onReady, onLost }: { onReady: () => void; onLost: () => void }) {
  const [root, setRoot] = useState<Object3D | null>(null);
  const [dpr, setDpr] = useState(Math.min(devicePixelRatio, prefs.mobile ? 1.5 : 2));
  // Shader compilation makes the first frames slow; do not judge those.
  const [settled, setSettled] = useState(false);
  const [visible, setVisible] = useState(!document.hidden);

  useEffect(() => {
    let live = true;
    void loadHollis(prefs.mobile ? 0.7 : 1).then((r) => {
      if (!live) return;
      document.documentElement.dataset.model = r.source;
      setRoot(r.root);
    });
    const onVisibility = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const ready = () => {
    onReady();
    setTimeout(() => setSettled(true), 3000);
  };

  return (
    <Canvas
      className="stage"
      shadows={{ type: PCFShadowMap }}
      dpr={dpr}
      frameloop={visible ? 'always' : 'never'}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: 0.95 }}
      camera={{ fov: FOV_50MM, near: 1, far: 30, position: [0, 0.2, 8] }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          onLost();
        });
      }}
      aria-hidden="true"
    >
      <color attach="background" args={['#a9ad9f']} />
      {settled && <PerformanceMonitor
        bounds={() => (prefs.mobile ? [32, 58] : [50, 59])}
        flipflops={2}
        onDecline={() => setDpr((d) => Math.max(0.75, d * 0.82))}
      />}
      <Framing />
      <Lights />
      <Studio />
      <Backdrop />
      {root && (
        <>
          <Hollis root={root} />
          <Ready onReady={ready} />
        </>
      )}
    </Canvas>
  );
}
