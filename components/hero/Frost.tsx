"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";

interface FrostProps {
  progress: number; // 0 to 1
  canRadius?: number;
  canHeight?: number;
  maxBeads?: number;
}

// Repeatable pseudo-random value in [0, 1), so rendering stays pure.
function seeded(n: number) {
  const x = Math.sin(n * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

// Scratch object for writing instance matrices.
const dummy = new THREE.Object3D();

export function Frost({
  progress,
  canRadius = 0.92,
  canHeight = 3.6,
  maxBeads = 48,
}: FrostProps) {
  const instancedRef = useRef<THREE.InstancedMesh>(null);

  // Procedural droplets (condensation beads) on the cylindrical surface
  const dropletData = useMemo(() => {
    const list: Array<{
      initialY: number;
      speed: number;
      angle: number;
      scale: number;
      offsetProgress: number;
    }> = [];

    for (let i = 0; i < maxBeads; i++) {
      const angle = (i / maxBeads) * Math.PI * 2 + (Math.sin(i * 99) * 0.5);
      const initialY = (seeded(i + 1) - 0.5) * (canHeight * 0.8);
      const speed = 0.4 + seeded(i + 101) * 0.8; // Bead sliding speed
      const scale = 0.02 + seeded(i + 201) * 0.035; // Droplet radius
      const offsetProgress = 0.3 + seeded(i + 301) * 0.3; // Starts appearing after drop settles
      list.push({ initialY, speed, angle, scale, offsetProgress });
    }
    return list;
  }, [maxBeads, canHeight]);

  const dropletGeometry = useMemo(() => {
    return new THREE.SphereGeometry(1, 12, 12);
  }, []);

  // Update the droplets every frame
  useFrame(() => {
    if (instancedRef.current) {
      dropletData.forEach((d, idx) => {
        // Bead visibility and drip growth based on scroll
        const beadProgress = Math.max(
          0,
          Math.min(1, (progress - d.offsetProgress) / (1 - d.offsetProgress + 0.001))
        );

        if (beadProgress <= 0.01) {
          dummy.position.set(0, -999, 0);
          dummy.scale.set(0, 0, 0);
        } else {
          // Slide slowly downward as condensation accumulates
          const dripDistance = beadProgress * d.speed * 0.6;
          const currentY = d.initialY - dripDistance;
          const r = canRadius + 0.015;
          const x = Math.cos(d.angle) * r;
          const z = Math.sin(d.angle) * r;

          // Droplets elongate slightly as they roll down
          const currentScale = d.scale * Math.min(1, beadProgress * 2.5);
          dummy.position.set(x, currentY, z);
          dummy.scale.set(currentScale, currentScale * (1 + dripDistance * 1.5), currentScale);
          dummy.rotation.set(0, d.angle, 0);
        }

        dummy.updateMatrix();
        instancedRef.current?.setMatrixAt(idx, dummy.matrix);
      });
      instancedRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* Condensation beads: physical glass droplets with refraction highlights */}
      <instancedMesh
        ref={instancedRef}
        args={[dropletGeometry, undefined, maxBeads]}
        frustumCulled={false}
        visible={progress > 0.3}
      >
        {/* Additive blending adds only the reflections on top of the can, which
            reads as water without the cost of a transmission pass. */}
        <meshPhysicalMaterial
          color="#16324f"
          metalness={0.35}
          roughness={0.04}
          clearcoat={1.0}
          clearcoatRoughness={0.03}
          envMapIntensity={1.8}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          transparent
          opacity={Math.min(1, Math.max(0, (progress - 0.3) * 2.2))}
        />
      </instancedMesh>
    </group>
  );
}
