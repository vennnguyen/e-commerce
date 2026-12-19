"use client";

import { Component, Suspense, useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import {
  Box3,
  Color,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import {
  GLTFLoader,
  type GLTFLoaderPlugin,
  type GLTFParser,
} from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

const MODEL_URL = "/models/macbook.glb";
/** Longest side of the model, in scene units, once fitted. */
const MODEL_SIZE = 3;
const SPEC_GLOSS = "KHR_materials_pbrSpecularGlossiness";

/**
 * The model's materials use the spec/gloss extension, which three.js no
 * longer reads (everything would render flat grey). Map them to standard
 * materials: diffuse colour and texture become the base colour.
 */
function specGlossPlugin(parser: GLTFParser): GLTFLoaderPlugin {
  const extensionOf = (index: number) =>
    parser.json.materials?.[index]?.extensions?.[SPEC_GLOSS] as
      | {
          diffuseFactor?: number[];
          diffuseTexture?: { index: number; texCoord?: number };
          glossinessFactor?: number;
        }
      | undefined;

  return {
    name: SPEC_GLOSS,
    getMaterialType: (index) =>
      extensionOf(index) ? MeshStandardMaterial : null,
    extendMaterialParams: (index, params) => {
      const ext = extensionOf(index);
      if (!ext) return Promise.resolve();
      const [r, g, b, a] = ext.diffuseFactor ?? [1, 1, 1, 1];
      params.color = new Color(r, g, b);
      params.opacity = a;
      params.metalness = 0.15;
      params.roughness = Math.max(0.35, 1 - (ext.glossinessFactor ?? 1));
      return ext.diffuseTexture
        ? parser.assignTexture(params, "map", ext.diffuseTexture, SRGBColorSpace)
        : Promise.resolve();
    },
  };
}

function MacBook({ onReady }: { onReady: () => void }) {
  const gltf = useLoader(GLTFLoader, MODEL_URL, (loader) => {
    loader.register(specGlossPlugin);
  });

  // Centre the model and scale it to a known size, whatever its units.
  const { scale, offset } = useMemo(() => {
    const box = new Box3().setFromObject(gltf.scene);
    const size = box.getSize(new Vector3());
    const center = box.getCenter(new Vector3());
    return {
      scale: MODEL_SIZE / Math.max(size.x, size.y, size.z),
      offset: center.negate().toArray(),
    };
  }, [gltf.scene]);

  useEffect(() => {
    onReady();
  }, [onReady]);

  return (
    <group scale={scale} rotation={[0.25, -0.6, 0]}>
      <primitive object={gltf.scene} position={offset} />
    </group>
  );
}

/** Drag to turn; no zoom or pan, so the page still scrolls. */
function Controls({ autoRotate }: { autoRotate: boolean }) {
  const camera = useThree((state) => state.camera);
  const domElement = useThree((state) => state.gl.domElement);
  const controls = useMemo(() => {
    const created = new OrbitControls(camera, domElement);
    created.enableZoom = false;
    created.enablePan = false;
    created.enableDamping = true;
    created.minPolarAngle = Math.PI / 3;
    created.maxPolarAngle = Math.PI / 1.6;
    created.autoRotate = autoRotate;
    created.autoRotateSpeed = 0.6;
    return created;
  }, [camera, domElement, autoRotate]);

  useEffect(() => () => controls.dispose(), [controls]);
  useFrame(() => controls.update());
  return null;
}

class ModelErrorBoundary extends Component<
  { children: React.ReactNode; onError: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * The hero's 3D MacBook. Loaded only on large screens (see `HeroModel`), and
 * it stops rendering frames while scrolled out of view.
 */
export default function Laptop3D({
  onReady,
  onError,
}: {
  onReady: () => void;
  onError: () => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const setFrameloop = useRef<((mode: "always" | "never") => void) | null>(
    null,
  );
  const reducedMotion = useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  // Pause the render loop while the hero is off screen.
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      setFrameloop.current?.(entry.isIntersecting ? "always" : "never");
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} className="absolute inset-0">
      <ModelErrorBoundary onError={onError}>
        <Canvas
          dpr={[1, 1.75]}
          camera={{ position: [0, 0.6, 6], fov: 40 }}
          gl={{ alpha: true, antialias: true, powerPreference: "low-power" }}
          frameloop="always"
          onCreated={(state) => {
            setFrameloop.current = state.setFrameloop;
          }}
        >
          <ambientLight intensity={1.1} />
          <directionalLight position={[5, 6, 5]} intensity={1.6} />
          <directionalLight position={[-5, 2, -4]} intensity={0.6} />
          <Suspense fallback={null}>
            <MacBook onReady={onReady} />
          </Suspense>
          <Controls autoRotate={!reducedMotion} />
        </Canvas>
      </ModelErrorBoundary>
    </div>
  );
}
