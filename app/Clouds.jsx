"use client";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { fragmentShader } from "./sky";

let cachedVoxels;
function getVoxels() {
  if (cachedVoxels) return cachedVoxels;
  // Bake tileable cellular noise once. Each voxel stores the distance
  // to the nearest scattered nucleus, plus independent erosion noise.
  let seed = 917;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const cells = Float32Array.from({ length: 8 ** 3 * 3 }, random);
  const voxels = new Uint8Array(64 ** 3 * 2);
  for (let i = 0; i < 64 ** 3; i++) {
    const x = (i & 63)/8, y = ((i >> 6) & 63)/8, z = (i >> 12)/8;
    let nearest = 1.5;
    for (let k = (z|0)-1; k <= (z|0)+1; k++)
      for (let j = (y|0)-1; j <= (y|0)+1; j++)
        for (let l = (x|0)-1; l <= (x|0)+1; l++) {
          const cell = 3*((k&7)*64+(j&7)*8+(l&7));
          const dx=l+cells[cell]-x, dy=j+cells[cell+1]-y, dz=k+cells[cell+2]-z;
          nearest=Math.min(nearest,dx*dx+dy*dy+dz*dz);
        }
    voxels[i*2] = Math.max(0,255-215*Math.sqrt(nearest));
    voxels[i*2+1] = random()*255;
  }
  cachedVoxels = voxels;
  return voxels;
}

export default function Clouds() {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false });
    if (!gl) {
      canvas.classList.add("ready");
      return;
    }
    const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
    const caption = canvas.parentElement.querySelector("section");
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 2);
    camera.position.z = 1;

    const noise = new THREE.Data3DTexture(getVoxels(), 64, 64, 64);
    noise.format = THREE.RGFormat;
    noise.magFilter = noise.minFilter = THREE.LinearFilter;
    noise.wrapS = noise.wrapT = noise.wrapR = THREE.RepeatWrapping;
    noise.needsUpdate = true;

    const uniforms = {
      field: { value: noise },
      eye: { value: new THREE.Vector3() }, roll: { value: 0 },
      pitch: { value: 0 }, time: { value: 0 }, aspect: { value: 1 }, look: { value: new THREE.Vector2() }
    };
    const material = new THREE.ShaderMaterial({
      uniforms, fragmentShader,
      vertexShader: `varying vec2 coord;
        void main(){coord=uv; gl_Position=vec4(position.xy,0.,1.);}`
    });
    const plane = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(plane, material);
    scene.add(quad);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const target = new THREE.Vector2();
    let frame, last = 0, elapsed = 0;
    let budget = 360000;
    let slowFrames = 0;
    let height, centerY;
    function draw(renderClouds = true) {
      const t = motion.matches ? 6 : elapsed;
      const remaining = Math.max(0, 1 - t / 1.9) ** 2;
      const roll = .018 * remaining + .003 * Math.sin(.32*t);
      const pitch = .154 - .018 * remaining;
      const look = uniforms.look.value;
      const eye = uniforms.eye.value;
      eye.set(-.045*remaining, 1.18 - .145*remaining + .006*Math.sin(t*.44), -.78*remaining);
      uniforms.time.value = t;
      uniforms.roll.value = roll;
      uniforms.pitch.value = pitch;

      // Project a fixed world-space plane through the same lens as the clouds.
      // Keep real HTML on the plane for selectable text and a live email link.
      const depth = .88;
      const scale = depth / (depth - eye.z);
      const x = -.95 * eye.x / (depth - eye.z);
      const y = ((centerY + .154)*depth + .95*(1.18-eye.y)) / (depth-eye.z) - pitch;
      const dx = (x*Math.cos(roll) + y*Math.sin(roll) - look.x*.038)*height;
      const dy = (centerY + x*Math.sin(roll) - y*Math.cos(roll) + look.y*.038)*height;
      caption.style.transform = 'translate3d('+dx+'px,'+dy+'px,0) rotate('+roll+'rad) scale('+scale+')';
      caption.style.opacity = String(1 - .32*remaining);
      if (renderClouds) renderer.render(scene, camera);
      if (!canvas.classList.contains("ready")) canvas.classList.add("ready");
    }
    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      height = h;
      centerY = .5 - (caption.offsetTop + caption.offsetHeight/2) / h;
      uniforms.aspect.value = w / h;
      const scale = Math.min(devicePixelRatio, Math.sqrt(budget / (w*h)));

      const width = Math.round(w*scale), rows = Math.round(h*scale);
      if (canvas.width !== width || canvas.height !== rows) {
        renderer.setSize(width, rows, false);
      }
      if (motion.matches) draw();
    }
    // Keep the lightweight HTML projection smooth independently of the GPU.
    let lastCloud = -Infinity;
    function animate(now) {
      const dt = now - last;
      const renderClouds = now - lastCloud >= 1000 / 26;
      if (renderClouds || elapsed < 2) {
        last = now;
        const intro = !canvas.classList.contains("ready") && caption.getAnimations()[0];
        if (intro && intro.currentTime != null) elapsed = intro.currentTime / 1000;
        else elapsed += dt / 1000;
        if (renderClouds) {
          if (now - lastCloud > 72) slowFrames++;
          else slowFrames = Math.max(0, slowFrames - 1);
          lastCloud = now;
          if (slowFrames >= 6 && budget > 180000) {
            budget = Math.max(180000, budget * .7);
            slowFrames = 0;
            resize();
          }
        }
        uniforms.look.value.lerp(target, 1 - Math.exp(-dt * .002));
        draw(renderClouds);
      }
      frame = requestAnimationFrame(animate);
    }
    function pointer(e) {
      target.set(e.clientX / innerWidth - .5, .5 - e.clientY / innerHeight);
    }
    function start() {
      cancelAnimationFrame(frame);
      last = performance.now();
      if (!motion.matches && !document.hidden) frame = requestAnimationFrame(animate);
      else if (motion.matches) draw();
    }
    resize();
    start();
    const observer = new ResizeObserver(resize);
    observer.observe(caption);
    window.addEventListener("pointermove", pointer);
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", start);
    motion.addEventListener("change", start);
    return () => {
      observer.disconnect();
      canvas.classList.remove("ready");
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", start);
      motion.removeEventListener("change", start);
      plane.dispose(); material.dispose(); noise.dispose(); renderer.dispose();
    };
  }, []);
  return <canvas ref={ref} aria-hidden="true" />;
}
