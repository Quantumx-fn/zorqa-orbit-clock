"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { asset } from "@/lib/format";
import { fromCompact } from "@/lib/compact";
import { band } from "@/lib/counter";
import { SAT_ICONS, iconFor, iconIndex, type SatIcon } from "@/lib/icons";
import type { CompactTable, Satellite } from "@/lib/types";

/** Validated for the navy surface with the dataviz palette checker: before, near, beyond. */
export const BAND_COLORS = { before: "#338ced", near: "#2fa88a", beyond: "#e76624" } as const;
const SELECTED = new THREE.Color("#ffffff");

export interface LiveReading {
  id: number;
  lat: number;
  lon: number;
  altKm: number;
  speedKms: number | null;
  periodMin: number;
}

interface Props {
  sats: Satellite[];
  visible: Uint8Array | null;
  scenarioYear: number;
  selectedId: number | null;
  onSelect: (id: number | null) => void;
  onStatus?: (text: string) => void;
  onLive?: (live: LiveReading | null) => void;
}

interface Live {
  points: THREE.Points;
  ids: number[];
  satIndex: Int32Array;
  index: Map<number, number>;
  worker: Worker;
}

const VERT = `
attribute vec3 aColor;
attribute float aSize;
attribute float aIcon;
uniform float uScale;
uniform float uCap;
varying vec3 vColor;
varying float vIcon;
varying float vPx;
void main() {
  vColor = aColor;
  vIcon = aIcon;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  // Grows as the camera comes closer, up to uCap times the base size. uCap stays small when zoomed out,
  // so a satellite passing close to the camera stays a dot, and rises as you zoom in so dots become pictures.
  float px = min(aSize * uScale * (3.2 / -mv.z), aSize * uScale * uCap);
  gl_PointSize = px;
  vPx = px / uScale;
  gl_Position = projectionMatrix * mv;
}`;

/** Cells per side in the sprite atlas. */
const GRID = 4;
const CELL = 128;

const FRAG = `
uniform sampler2D uAtlas;
uniform float uAtlasReady;
varying vec3 vColor;
varying float vIcon;
varying float vPx;
const float GRID = ${GRID.toFixed(1)};
void main() {
  vec2 p = gl_PointCoord;
  vec2 c = p - 0.5;
  float dotA = dot(c, c) > 0.25 ? 0.0 : 1.0;
  // Each satellite is drawn as the picture of its type. Only very small points fall back to a round dot.
  vec2 cell = vec2(mod(vIcon, GRID), floor(vIcon / GRID));
  float iconA = texture2D(uAtlas, vec2((cell.x + p.x) / GRID, 1.0 - (cell.y + p.y) / GRID)).a;
  float k = uAtlasReady * smoothstep(3.5, 5.5, vPx);
  if (mix(dotA, iconA, k) < 0.45) discard;
  gl_FragColor = vec4(vColor, 1.0);
}`;

export function Globe({ sats, visible, scenarioYear, selectedId, onSelect, onStatus, onLive }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const live = useRef<Live | null>(null);
  const cb = useRef({ onSelect, onStatus, onLive });
  cb.current = { onSelect, onStatus, onLive };
  const selectedRef = useRef<number | null>(selectedId);
  const visibleRef = useRef<Uint8Array | null>(visible);
  visibleRef.current = visible;
  const flyTo = useRef<((id: number) => void) | null>(null);
  const setTrack = useRef<((buf: Float32Array | null) => void) | null>(null);
  const [liveReady, setLiveReady] = useState(0);
  const [tip, setTip] = useState<{ x: number; y: number; text: string; icon: SatIcon } | null>(null);

  // Scene, camera, Earth, controls, worker. Runs once per catalogue.
  useEffect(() => {
    const el = host.current;
    if (!el || sats.length === 0) return;
    let disposed = false;
    const status = (t: string) => cb.current.onStatus?.(t);
    status("Loading live orbits");

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-label", "Interactive globe of active satellites");
    renderer.domElement.setAttribute("role", "img");

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 200);
    camera.position.set(0.9, 1.1, 4.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.minDistance = 1.25;
    controls.maxDistance = 18;
    controls.enablePan = false;
    controls.rotateSpeed = 0.6;
    controls.zoomSpeed = 0.8;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.3;
    let touched = false;
    const stopSpin = () => {
      controls.autoRotate = false;
      touched = true;
    };
    renderer.domElement.addEventListener("pointerdown", stopSpin);
    renderer.domElement.addEventListener("wheel", stopSpin, { passive: true });

    const tex = new THREE.TextureLoader().load(asset("/textures/earth.jpg"));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    const earth = new THREE.Mesh(
      new THREE.SphereGeometry(1, 96, 64),
      new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.56, 0.62, 0.76) }),
    );
    scene.add(earth);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(1.03, 64, 48),
      new THREE.MeshBasicMaterial({
        color: 0x6f9bff,
        transparent: true,
        opacity: 0.12,
        side: THREE.BackSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    scene.add(halo);

    // Sprite atlas of the satellite pictures in public/sats, one cell per icon in SAT_ICONS order.
    const atlasCanvas = document.createElement("canvas");
    atlasCanvas.width = atlasCanvas.height = GRID * CELL;
    const atlas = new THREE.CanvasTexture(atlasCanvas);
    atlas.minFilter = THREE.LinearMipmapLinearFilter;
    atlas.anisotropy = 4;

    const material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        uScale: { value: renderer.getPixelRatio() },
        uCap: { value: 1.8 },
        uAtlas: { value: atlas },
        uAtlasReady: { value: 0 },
      },
    });

    const ctx = atlasCanvas.getContext("2d");
    Promise.all(
      SAT_ICONS.map(
        (name, i) =>
          new Promise<void>((done) => {
            const img = new Image();
            img.onload = () => {
              ctx?.drawImage(img, (i % GRID) * CELL + 8, Math.floor(i / GRID) * CELL + 8, CELL - 16, CELL - 16);
              done();
            };
            img.onerror = () => done();
            img.src = asset(`/sats/${name}.svg`);
          }),
      ),
    ).then(() => {
      if (disposed || !ctx) return;
      atlas.needsUpdate = true;
      material.uniforms.uAtlasReady.value = 1;
    });

    // Orbit path of the selected satellite
    const trackGeo = new THREE.BufferGeometry();
    const track = new THREE.Line(
      trackGeo,
      new THREE.LineBasicMaterial({ color: 0xc8a55c, transparent: true, opacity: 0.9 }),
    );
    track.visible = false;
    scene.add(track);
    setTrack.current = (buf) => {
      if (!buf) {
        track.visible = false;
        return;
      }
      trackGeo.setAttribute("position", new THREE.BufferAttribute(buf, 3));
      trackGeo.computeBoundingSphere();
      track.visible = true;
    };

    const resize = () => {
      const w = el.clientWidth || 1;
      const h = el.clientHeight || 1;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Lift the Earth a little so the counter deck along the bottom does not cover it.
      camera.setViewOffset(w, h, 0, Math.round(h * 0.08), w, h);
      camera.updateProjectionMatrix();
      // Until someone touches the globe, frame the Earth at about a third of the shorter side.
      if (!touched) {
        const tanHalf = Math.tan(((camera.fov / 2) * Math.PI) / 180);
        const want = 0.33 * Math.min(w, h);
        const alpha = Math.atan((want / (h / 2)) * tanHalf);
        camera.position.setLength(1 / Math.sin(alpha));
      }
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // Smooth turn towards a satellite, keeping the zoom
    let fly: { from: THREE.Vector3; to: THREE.Vector3; t0: number } | null = null;
    flyTo.current = (id: number) => {
      const L = live.current;
      if (!L) return;
      const i = L.ids.indexOf(id);
      if (i < 0) return;
      const pos = L.points.geometry.getAttribute("position") as THREE.BufferAttribute;
      const target = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i));
      if (target.lengthSq() < 0.5) return;
      stopSpin();
      const dist = Math.max(camera.position.length(), target.length() + 1.6);
      // Look from a little north or south of the satellite so its orbit is seen as a ring, not edge on
      target.normalize();
      target.add(new THREE.Vector3(0, target.y > 0.5 ? -0.55 : 0.55, 0)).normalize();
      fly = { from: camera.position.clone(), to: target.multiplyScalar(dist), t0: performance.now() };
    };

    let raf = 0;
    const loop = () => {
      if (fly) {
        const t = Math.min((performance.now() - fly.t0) / 900, 1);
        const k = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        const len = THREE.MathUtils.lerp(fly.from.length(), fly.to.length(), k);
        camera.position.copy(fly.from.clone().normalize().lerp(fly.to.clone().normalize(), k).normalize().multiplyScalar(len));
        if (t >= 1) fly = null;
      }
      controls.update();
      // Zoomed out the cap stays at 1.8. Zooming in towards the Earth lifts it to 3.4 so the pictures grow.
      const zoomIn = 1 - THREE.MathUtils.smoothstep(camera.position.length(), 1.5, 3.2);
      material.uniforms.uCap.value = 1.8 + 1.6 * zoomIn;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(loop);
    };
    loop();

    // Picking for click and hover
    const raycaster = new THREE.Raycaster();
    const pick = (clientX: number, clientY: number): number | null => {
      const L = live.current;
      if (!L) return null;
      const r = renderer.domElement.getBoundingClientRect();
      const ndc = new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      raycaster.params.Points = { threshold: 0.011 * camera.position.length() };
      const sizes = L.points.geometry.getAttribute("aSize") as THREE.BufferAttribute;
      const earthHit = raycaster.intersectObject(earth)[0];
      let best: { i: number; d: number } | null = null;
      for (const h of raycaster.intersectObject(L.points)) {
        if (h.index === undefined || sizes.getX(h.index) <= 0) continue;
        if (earthHit && h.distance > earthHit.distance) continue;
        const d = h.distanceToRay ?? 0;
        if (!best || d < best.d) best = { i: h.index, d };
      }
      return best ? best.i : null;
    };

    let downAt: { x: number; y: number } | null = null;
    const onDown = (e: PointerEvent) => (downAt = { x: e.clientX, y: e.clientY });
    const onUp = (e: PointerEvent) => {
      if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 5) return;
      const i = pick(e.clientX, e.clientY);
      cb.current.onSelect?.(i === null ? null : live.current!.ids[i]);
    };
    let hoverQueued = false;
    const onHover = (e: PointerEvent) => {
      if (e.buttons || hoverQueued || e.pointerType !== "mouse") return;
      hoverQueued = true;
      requestAnimationFrame(() => {
        hoverQueued = false;
        const L = live.current;
        const i = pick(e.clientX, e.clientY);
        if (i === null || !L) {
          setTip(null);
          renderer.domElement.style.cursor = "";
          return;
        }
        const s = sats[L.satIndex[i]];
        const r = el.getBoundingClientRect();
        renderer.domElement.style.cursor = "pointer";
        setTip({ x: e.clientX - r.left, y: e.clientY - r.top, text: s ? s.name : String(L.ids[i]), icon: s ? iconFor(s) : "generic" });
      });
    };
    const onLeave = () => setTip(null);
    renderer.domElement.addEventListener("pointerdown", onDown);
    renderer.domElement.addEventListener("pointerup", onUp);
    renderer.domElement.addEventListener("pointermove", onHover);
    renderer.domElement.addEventListener("pointerleave", onLeave);

    // Live orbits from CelesTrak OMM data, propagated in a worker.
    let timer = 0;
    let worker: Worker | null = null;
    fetch(asset("/data/orbits.json"))
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((table: CompactTable & { generated: string }) => {
        if (disposed) return;
        const omms = fromCompact<Record<string, unknown>>(table);
        const index = new Map(sats.map((s, i) => [s.id, i]));
        const kept = omms.filter((o) => index.has(Number(o.NORAD_CAT_ID)));
        const ids = kept.map((o) => Number(o.NORAD_CAT_ID));
        const n = ids.length;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        geo.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
        geo.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(n), 1));
        geo.setAttribute(
          "aIcon",
          new THREE.BufferAttribute(
            Float32Array.from(ids, (id) => {
              const si = index.get(id);
              return si === undefined ? 0 : iconIndex(iconFor(sats[si]));
            }),
            1,
          ),
        );
        geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 20);
        const points = new THREE.Points(geo, material);
        scene.add(points);

        worker = new Worker(new URL("./globe.worker.ts", import.meta.url), { type: "module" });
        live.current = { points, ids, satIndex: Int32Array.from(ids.map((id) => index.get(id) ?? -1)), index, worker };
        let first = true;
        worker.onmessage = (e: MessageEvent) => {
          const d = e.data;
          if (d.type === "ready") {
            status(`Tracking ${n.toLocaleString("en-GB")} satellites live`);
            setLiveReady((v) => v + 1);
          } else if (d.type === "positions") {
            const buf = d.buf as Float32Array;
            for (let i = 0; i < buf.length; i++) if (!Number.isFinite(buf[i])) buf[i] = 0;
            const pos = geo.getAttribute("position") as THREE.BufferAttribute;
            (pos.array as Float32Array).set(buf);
            pos.needsUpdate = true;
            cb.current.onLive?.(d.live ?? null);
            if (first) {
              first = false;
              if (selectedRef.current !== null) flyTo.current?.(selectedRef.current);
            }
          } else if (d.type === "track" && d.id === selectedRef.current) {
            setTrack.current?.(d.buf as Float32Array);
          }
        };
        worker.postMessage({ type: "init", omms: kept });
        const tick = () => worker?.postMessage({ type: "tick", time: Date.now(), focus: selectedRef.current });
        tick();
        timer = window.setInterval(tick, 1000);
      })
      .catch(() => {
        if (!disposed) status("Live positions are not available right now. The counts still use the full catalogue");
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      window.clearInterval(timer);
      worker?.terminate();
      ro.disconnect();
      for (const [t, f] of [
        ["pointerdown", stopSpin],
        ["pointerdown", onDown],
        ["pointerup", onUp],
        ["pointermove", onHover],
        ["pointerleave", onLeave],
      ] as const)
        renderer.domElement.removeEventListener(t, f as EventListener);
      renderer.domElement.removeEventListener("wheel", stopSpin);
      controls.dispose();
      live.current?.points.geometry.dispose();
      live.current = null;
      flyTo.current = null;
      setTrack.current = null;
      trackGeo.dispose();
      material.dispose();
      atlas.dispose();
      tex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [sats]);

  // Selection: turn towards it, draw its orbit, ask the worker for live readings.
  useEffect(() => {
    selectedRef.current = selectedId;
    const L = live.current;
    if (selectedId === null) {
      setTrack.current?.(null);
      cb.current.onLive?.(null);
      return;
    }
    if (!L) return;
    flyTo.current?.(selectedId);
    L.worker.postMessage({ type: "track", id: selectedId, time: Date.now() });
    L.worker.postMessage({ type: "tick", time: Date.now(), focus: selectedId });
  }, [selectedId, liveReady]);

  // Colour and size per satellite for the chosen year and filters.
  useEffect(() => {
    const L = live.current;
    if (!L) return;
    const colors = L.points.geometry.getAttribute("aColor") as THREE.BufferAttribute;
    const sizes = L.points.geometry.getAttribute("aSize") as THREE.BufferAttribute;
    const palette = {
      before: new THREE.Color(BAND_COLORS.before),
      near: new THREE.Color(BAND_COLORS.near),
      beyond: new THREE.Color(BAND_COLORS.beyond),
    };
    for (let i = 0; i < L.ids.length; i++) {
      const si = L.satIndex[i];
      const s = sats[si];
      const shown = s && (!visible || visible[si] === 1);
      if (!shown) {
        sizes.setX(i, 0);
        continue;
      }
      const b = band(s.mid, scenarioYear);
      const c = s.id === selectedId ? SELECTED : palette[b];
      colors.setXYZ(i, c.r, c.g, c.b);
      // Size is a second cue next to colour: satellites still flying in the chosen year are drawn larger.
      // The point is a whole picture cell, so these are larger than a plain dot would need.
      sizes.setX(i, s.id === selectedId ? 22 : b === "beyond" ? 11 : b === "near" ? 8.5 : 6.5);
    }
    colors.needsUpdate = true;
    sizes.needsUpdate = true;
  }, [sats, visible, scenarioYear, selectedId, liveReady]);

  return (
    <div ref={host} className="globe-canvas">
      {tip ? (
        <div className="hover-tip" style={{ left: tip.x, top: tip.y }} aria-hidden="true">
          <span className="sat-icon" style={satIconStyle(tip.icon)} />
          {tip.text}
        </div>
      ) : null}
    </div>
  );
}

/** Inline style that paints a satellite picture in the current text colour. */
export function satIconStyle(icon: SatIcon): CSSProperties {
  const url = `url(${asset(`/sats/${icon}.svg`)})`;
  return { WebkitMaskImage: url, maskImage: url };
}
