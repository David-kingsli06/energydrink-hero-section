"use client";

import React, { Suspense, useEffect, useMemo } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { Environment, ContactShadows } from "@react-three/drei";
import * as THREE from "three";
import { Tin } from "./Tin";
import { Frost } from "./Frost";

interface TinSceneProps {
  progress: number;
  brandName?: string;
  brandColor?: string;
  prefersReducedMotion?: boolean;
  isVisible?: boolean;
}

// Draws one fresh frame whenever the scene comes back into view or progress moves.
function Redraw({ progress, isVisible }: { progress: number; isVisible: boolean }) {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    if (isVisible) invalidate();
  }, [progress, isVisible, invalidate]);
  return null;
}

function LightingRig({ progress }: { progress: number }) {
  const keyLightColor = useMemo(() => {
    const warm = new THREE.Color("#f8fafc");
    const ice = new THREE.Color("#bae6fd");
    return warm.lerp(ice, progress);
  }, [progress]);

  return (
    <>
      <ambientLight intensity={0.6 + progress * 0.2} color="#f0f9ff" />
      <directionalLight
        position={[4, 6, 4]}
        intensity={2.4}
        color={keyLightColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0001}
      />
      <directionalLight position={[-4, 2, -2]} intensity={1.4} color="#38bdf8" />
      <spotLight position={[2, 4, -4]} intensity={2.8} angle={0.6} penumbra={0.8} color="#fde047" />
      <pointLight position={[0, -2, 2]} intensity={0.6} color="#7dd3fc" />
    </>
  );
}

// Mounts once the environment map has downloaded, and redraws so the can picks
// up its reflections. A second frame covers materials that recompile for it.
function RedrawOnLoad() {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    invalidate();
    const timer = window.setTimeout(() => invalidate(), 100);
    return () => window.clearTimeout(timer);
  }, [invalidate]);
  return null;
}

export function TinScene({
  progress,
  brandName = "AURA",
  brandColor = "#0284c7",
  prefersReducedMotion = false,
  isVisible = true,
}: TinSceneProps) {
  return (
    <div className="w-full h-full">
      <Canvas
        camera={{ position: [0, 0, 5.0], fov: 42 }}
        dpr={[1, 1.5]}
        // Render only when something changes, and not at all off screen.
        frameloop={isVisible ? "demand" : "never"}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: "high-performance",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.1,
        }}
        shadows="percentage"
      >
        <Redraw progress={progress} isVisible={isVisible} />
        <LightingRig progress={progress} />
        <Suspense fallback={null}>
          <group position={[0, -0.1, 0]}>
            <Tin
              progress={progress}
              brandName={brandName}
              brandColor={brandColor}
              prefersReducedMotion={prefersReducedMotion}
            />
            <Frost progress={progress} canRadius={0.94} canHeight={3.6} maxBeads={52} />
          </group>
        </Suspense>
        <Suspense fallback={null}>
          <Environment preset="city" />
          <RedrawOnLoad />
        </Suspense>
        <ContactShadows
          position={[0, -1.9, 0]}
          opacity={0.65}
          scale={7}
          blur={2.4}
          far={3}
          color="#030712"
        />
      </Canvas>
    </div>
  );
}
