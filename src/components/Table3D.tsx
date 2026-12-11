import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Crosshair, EyeOff, Flame, HeartPulse, MessageCircle, Skull, Users } from 'lucide-react';
import { ROLES } from '../data/roles';
import type { Phase, RenderSeatInfo, RoleId, SeatAnimMode } from '../types/game';

interface Table3DProps {
  seatsInfo: RenderSeatInfo[];
  phase: Phase;
  onSelectSeat: (seatId: number) => void;
  centerOverlay?: React.ReactNode;
  resetSignal?: number;
}

function isDeadMode(mode: SeatAnimMode): boolean {
  return (
    mode === 'dead_mafia_hit' ||
    mode === 'dead_murder_strike' ||
    mode === 'dead_burner_inferno' ||
    mode === 'dead_daredevil_roulette' ||
    mode === 'dead_voted_out' ||
    mode === 'dead_jester_win' ||
    mode === 'dead_hidden_shroud'
  );
}

function shortestAngleDiff(target: number, current: number): number {
  let d = (target - current) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function createWoodTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#331F14';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(18, 10, 6, 0.35)' : 'rgba(84, 52, 32, 0.25)';
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    const y = (i / 180) * 512;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(170, y + ((i % 7) - 3) * 4, 340, y - ((i % 5) - 2) * 4, 512, y);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFeltTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  grad.addColorStop(0, '#1D3E2D');
  grad.addColorStop(0.75, '#152E22');
  grad.addColorStop(1, '#0F2219');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.strokeStyle = 'rgba(217, 169, 98, 0.32)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 232, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#14110E';
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = 'rgba(42, 33, 25, 0.7)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(512, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 5);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function detectSoftwareGL(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const renderer = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
    }
    return /SwiftShader|llvmpipe/i.test(String(gl.getParameter(gl.RENDERER) || ''));
  } catch {
    return false;
  }
}

interface SeatRig {
  seatId: number;
  root: THREE.Group;
  chairGroup: THREE.Group;
  bodyGroup: THREE.Group;
  torsoGroup: THREE.Group;
  headGroup: THREE.Group;
  fedoraGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  rightPropGroup: THREE.Group;
  shroudMesh: THREE.Mesh;
  statusRing: THREE.Mesh;
  statusRingMat: THREE.MeshBasicMaterial;
  haloRing: THREE.Mesh;
  haloRingMat: THREE.MeshBasicMaterial;
  hitMesh: THREE.Mesh;
  coatMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  hatMat: THREE.MeshStandardMaterial;
  tieMat: THREE.MeshStandardMaterial;
  propMat: THREE.MeshStandardMaterial;
  propMeshWeapon: THREE.Mesh;
  propMeshLens: THREE.Mesh;
  propMeshCan: THREE.Mesh;
  propMeshCoin: THREE.Mesh;
  propMeshPad: THREE.Mesh;
  anchorPos: THREE.Vector3;
  baseYaw: number;
  pelvisY: number;
  torsoPitch: number;
  torsoRoll: number;
  torsoYaw: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  chairPitch: number;
  chairY: number;
  armLPitch: number;
  armLRoll: number;
  armRPitch: number;
  armRRoll: number;
  charFactor: number;
  prevMode: SeatAnimMode;
  deathTimer: number;
  seedOffset: number;
}

interface Particle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  maxAge: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  baseScale: number;
}

const COLOR_HUMAN_COAT = new THREE.Color('#3B2E1E');
const COLOR_BOT_COAT = new THREE.Color('#26211B');
const COLOR_DEFAULT_TIE = new THREE.Color('#A89B87');
const COLOR_SKIN_ALIVE = new THREE.Color('#D5BEA0');
const COLOR_SKIN_DEAD = new THREE.Color('#A49484');
const COLOR_SKIN_CHARRED = new THREE.Color('#3A2820');
const COLOR_COAT_CHARRED = new THREE.Color('#191311');
const COLOR_HAT = new THREE.Color('#1B1612');
const COLOR_AMBER = new THREE.Color('#D99B38');
const COLOR_SPRAY = new THREE.Color('#E07A38');
const COLOR_CRIMSON = new THREE.Color('#C94A4A');
const COLOR_DOC = new THREE.Color('#5B9A72');
const COLOR_GOLD = new THREE.Color('#E6C677');
const COLOR_COP = new THREE.Color('#6BA3BE');
const COLOR_SHROUD = new THREE.Color('#9E4B63');

export const Table3D: React.FC<Table3DProps> = ({
  seatsInfo,
  phase,
  onSelectSeat,
  centerOverlay,
  resetSignal,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const centerRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<number, HTMLButtonElement | null>>({});
  const seatsInfoRef = useRef(seatsInfo);
  const phaseRef = useRef(phase);
  const onSelectRef = useRef(onSelectSeat);
  const hoveredRef = useRef<number | null>(null);
  const spinAdjustRef = useRef<(deltaYaw: number) => void>(() => {});
  const resetViewRef = useRef<() => void>(() => {});
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [webglError, setWebglError] = useState(false);

  seatsInfoRef.current = seatsInfo;
  phaseRef.current = phase;
  onSelectRef.current = onSelectSeat;

  useEffect(() => {
    if (resetSignal && resetSignal > 0) {
      resetViewRef.current();
    }
  }, [resetSignal]);

  const seatCount = seatsInfo.length;

  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;
    setWebglError(false);

    const width = Math.max(320, host.clientWidth || 720);
    const height = Math.max(320, host.clientHeight || 480);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglError(true);
      return;
    }

    const glCtx = renderer.getContext();
    const isSoftware = detectSoftwareGL(glCtx);
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftware ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftware;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    host.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0E0C0A');
    scene.fog = new THREE.FogExp2('#0E0C0A', seatCount > 14 ? 0.015 : 0.022);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 110);
    const tableRadius =
      seatCount <= 8
        ? 3.05
        : seatCount <= 12
          ? 3.05 + (seatCount - 8) * 0.14
          : 3.61 + (seatCount - 12) * 0.16;
    const seatRadius = tableRadius + 1.58;
    const seatScale =
      seatCount <= 12 ? 1.14 : Math.max(0.84, 1.14 - (seatCount - 12) * 0.025);
    const pitchRatio = 0.66;

    const computeFitDistance = (aspectRatio: number): number => {
      const safeAspect = Math.max(0.65, aspectRatio);
      const halfVFov = THREE.MathUtils.degToRad(42 * 0.5);
      const tanV = Math.tan(halfVFov);
      const tanH = tanV * safeAspect;
      const cosElev = 1 / Math.sqrt(1 + pitchRatio * pitchRatio);
      const sinElev = pitchRatio * cosElev;
      const k = Math.sqrt(1 + pitchRatio * pitchRatio);
      const outerR = seatRadius + 0.9 * seatScale;

      const topNum = (2.46 * seatScale - 0.85) * cosElev + seatRadius * sinElev;
      const botNum = 0.85 * cosElev + seatRadius * sinElev;
      const dBack = (topNum / (0.8 * tanV) - seatRadius * cosElev) / k;
      const dFront = (botNum / (0.88 * tanV) + seatRadius * cosElev) / k;
      const dHoriz = outerR / (1.03 * tanH);

      return Math.max(10.8, dBack, dFront, dHoriz);
    };

    let fitDistance = computeFitDistance(width / height);
    let camDistance = fitDistance;
    let camYaw = 0;
    let targetCamYaw = 0;

    const updateCamera = () => {
      const camY = camDistance * pitchRatio;
      camera.position.set(
        Math.sin(camYaw) * camDistance,
        camY,
        Math.cos(camYaw) * camDistance,
      );
      camera.lookAt(0, 0.85, 0);
    };
    updateCamera();

    const hemiLight = new THREE.HemisphereLight('#FFE6BF', '#1E1814', 1.15);
    scene.add(hemiLight);

    const overheadLight = new THREE.PointLight('#FFC978', 36, Math.max(30, seatRadius * 5.2), 1.3);
    overheadLight.position.set(0, 4.7, 0);
    overheadLight.castShadow = !isSoftware;
    overheadLight.shadow.mapSize.set(1024, 1024);
    overheadLight.shadow.bias = -0.001;
    scene.add(overheadLight);

    const fillLight = new THREE.DirectionalLight('#8FA8C8', 1.15);
    fillLight.position.set(-5, 6, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight('#D99B38', 0.95);
    rimLight.position.set(4, 3.5, -5);
    scene.add(rimLight);

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };

    const woodTex = createWoodTexture();
    const feltTex = createFeltTexture();
    const floorTex = createFloorTexture();
    if (woodTex) textures.push(woodTex);
    if (feltTex) textures.push(feltTex);
    if (floorTex) textures.push(floorTex);

    const floorMesh = new THREE.Mesh(
      trackGeo(new THREE.CircleGeometry(36, 48)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: floorTex || null,
          color: floorTex ? '#FFFFFF' : '#14110E',
          roughness: 0.9,
          metalness: 0.05,
        }),
      ),
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.receiveShadow = !isSoftware;
    scene.add(floorMesh);

    const pedestalMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1F1611', roughness: 0.65, metalness: 0.1 }),
    );
    const pedestal = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.45, 0.85, 0.78, 24)),
      pedestalMat,
    );
    pedestal.position.y = 0.39;
    scene.add(pedestal);

    const tableBase = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(tableRadius, tableRadius * 0.96, 0.16, 48)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: woodTex || null,
          color: woodTex ? '#FFFFFF' : '#331F14',
          roughness: 0.45,
          metalness: 0.12,
        }),
      ),
    );
    tableBase.position.y = 0.82;
    tableBase.receiveShadow = !isSoftware;
    tableBase.castShadow = !isSoftware;
    scene.add(tableBase);

    const brassTrimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#B8893E', roughness: 0.35, metalness: 0.72 }),
    );
    const trimRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(tableRadius - 0.14, 0.032, 12, 64)),
      brassTrimMat,
    );
    trimRing.rotation.x = Math.PI / 2;
    trimRing.position.y = 0.91;
    scene.add(trimRing);

    const feltMesh = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(tableRadius - 0.18, tableRadius - 0.18, 0.03, 48)),
      trackMat(
        new THREE.MeshStandardMaterial({
          map: feltTex || null,
          color: feltTex ? '#FFFFFF' : '#173023',
          roughness: 0.92,
          metalness: 0.02,
        }),
      ),
    );
    feltMesh.position.y = 0.9;
    feltMesh.receiveShadow = !isSoftware;
    scene.add(feltMesh);

    // Tabletop noir props
    const propGroup = new THREE.Group();
    scene.add(propGroup);

    const dossierSheet = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.52, 0.015, 0.36)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#D8C7A8', roughness: 0.85 })),
    );
    dossierSheet.position.set(-0.42, 0.925, 0.18);
    dossierSheet.rotation.y = 0.25;
    propGroup.add(dossierSheet);

    const ashtray = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.14, 0.11, 0.045, 20)),
      brassTrimMat,
    );
    ashtray.position.set(0.45, 0.935, -0.2);
    propGroup.add(ashtray);

    const deskLampStand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 0.035, 16)),
      brassTrimMat,
    );
    deskLampStand.position.set(0.32, 0.93, -1.32);
    propGroup.add(deskLampStand);

    const deskLampStem = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.02, 0.025, 0.26, 10)),
      brassTrimMat,
    );
    deskLampStem.position.set(0.32, 1.07, -1.32);
    propGroup.add(deskLampStem);

    const deskLampShade = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 0.16, 16, 1, false, 0, Math.PI)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: '#E6AA4A',
          emissive: '#D98828',
          emissiveIntensity: 0.95,
          roughness: 0.3,
          metalness: 0.15,
        }),
      ),
    );
    deskLampShade.rotation.z = Math.PI / 2;
    deskLampShade.rotation.y = 0.45;
    deskLampShade.position.set(0.32, 1.24, -1.32);
    propGroup.add(deskLampShade);

    // Overhead pendant cord & shade
    const cord = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 4.5, 8)),
      trackMat(new THREE.MeshStandardMaterial({ color: '#1A1714', roughness: 0.9 })),
    );
    cord.position.set(0, 6.95, 0);
    scene.add(cord);

    const pendantNeck = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.08, 0.14, 0.14, 14)),
      brassTrimMat,
    );
    pendantNeck.position.set(0, 4.72, 0);
    scene.add(pendantNeck);

    const pendantShade = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.62, 0.34, 24, 1, true)),
      trackMat(
        new THREE.MeshStandardMaterial({
          color: '#2A2118',
          roughness: 0.45,
          metalness: 0.4,
          side: THREE.DoubleSide,
        }),
      ),
    );
    pendantShade.position.set(0, 4.52, 0);
    scene.add(pendantShade);

    const bulb = new THREE.Mesh(
      trackGeo(new THREE.SphereGeometry(0.11, 12, 10)),
      trackMat(new THREE.MeshBasicMaterial({ color: '#FFD485' })),
    );
    bulb.position.set(0, 4.42, 0);
    scene.add(bulb);

    // Shared geometries for seats
    const shadowDiscGeo = trackGeo(new THREE.CircleGeometry(0.62, 24));
    const shadowDiscMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#050403',
        transparent: true,
        opacity: 0.44,
        depthWrite: false,
      }),
    );
    const statusRingGeo = trackGeo(new THREE.RingGeometry(0.56, 0.72, 32));
    const haloRingGeo = trackGeo(new THREE.RingGeometry(0.28, 0.36, 28));
    const chairSeatGeo = trackGeo(new THREE.BoxGeometry(0.68, 0.08, 0.64));
    const chairLegGeo = trackGeo(new THREE.CylinderGeometry(0.035, 0.03, 0.48, 8));
    const chairBackGeo = trackGeo(new THREE.BoxGeometry(0.64, 0.68, 0.07));
    const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.3, 0.66, 14));
    const shoulderGeo = trackGeo(new THREE.BoxGeometry(0.62, 0.16, 0.32));
    const tieGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.38, 0.04));
    const headGeo = trackGeo(new THREE.SphereGeometry(0.22, 16, 14));
    const eyeGeo = trackGeo(new THREE.SphereGeometry(0.025, 8, 8));
    const brimGeo = trackGeo(new THREE.CylinderGeometry(0.35, 0.37, 0.028, 20));
    const crownGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.17, 16));
    const bandGeo = trackGeo(new THREE.CylinderGeometry(0.224, 0.226, 0.035, 16));
    const armGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.056, 0.48, 10));
    const handGeo = trackGeo(new THREE.SphereGeometry(0.068, 10, 10));
    const shroudGeo = trackGeo(new THREE.ConeGeometry(0.48, 1.15, 14));
    const hitGeo = trackGeo(new THREE.CylinderGeometry(0.65, 0.65, 1.95, 12));
    const weaponGeo = trackGeo(new THREE.BoxGeometry(0.06, 0.08, 0.32));
    const lensGeo = trackGeo(new THREE.TorusGeometry(0.11, 0.022, 8, 18));
    const canGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.22, 0.11));
    const coinGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 0.024, 16));
    const padGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.024, 0.16));

    const eyeMat = trackMat(new THREE.MeshBasicMaterial({ color: '#14110E' }));
    const chairMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2B1F19', roughness: 0.78 }));
    const shroudMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#2B1921',
        roughness: 0.92,
        transparent: true,
        opacity: 0.92,
      }),
    );
    const hitMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

    const rigs: SeatRig[] = [];
    const hitMeshes: THREE.Mesh[] = [];

    for (let i = 0; i < seatCount; i++) {
      const info = seatsInfoRef.current[i];
      const angle = Math.PI / 2 + (i * 2 * Math.PI) / seatCount;
      const sx = seatRadius * Math.cos(angle);
      const sz = seatRadius * Math.sin(angle);
      const baseYaw = Math.atan2(-sx, -sz);

      const root = new THREE.Group();
      root.position.set(sx, 0, sz);
      root.rotation.y = baseYaw;
      root.scale.setScalar(seatScale);
      scene.add(root);

      const coatMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: info?.seat.isHuman ? '#3B2E1E' : '#26211B',
          roughness: 0.72,
          metalness: 0.06,
        }),
      );
      const skinMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#D5BEA0', roughness: 0.65, metalness: 0.04 }),
      );
      const hatMat = trackMat(
        new THREE.MeshStandardMaterial({ color: '#1B1612', roughness: 0.78, metalness: 0.08 }),
      );
      const tieMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#A89B87',
          roughness: 0.48,
          metalness: 0.18,
          emissive: '#000000',
          emissiveIntensity: 0.35,
        }),
      );
      const propMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: '#D99B38',
          roughness: 0.3,
          metalness: 0.65,
          emissive: '#D99B38',
          emissiveIntensity: 0.35,
        }),
      );

      const shadowDisc = new THREE.Mesh(shadowDiscGeo, shadowDiscMat);
      shadowDisc.rotation.x = -Math.PI / 2;
      shadowDisc.position.y = 0.008;
      root.add(shadowDisc);

      const statusRingMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#D99B38',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const statusRing = new THREE.Mesh(statusRingGeo, statusRingMat);
      statusRing.rotation.x = -Math.PI / 2;
      statusRing.position.y = 0.015;
      root.add(statusRing);

      const chairGroup = new THREE.Group();
      chairGroup.position.set(0, 0.48, -0.08);
      root.add(chairGroup);

      const chairSeat = new THREE.Mesh(chairSeatGeo, chairMat);
      chairSeat.castShadow = !isSoftware;
      chairGroup.add(chairSeat);

      for (const [lx, lz] of [
        [-0.26, -0.24],
        [0.26, -0.24],
        [-0.26, 0.24],
        [0.26, 0.24],
      ] as const) {
        const leg = new THREE.Mesh(chairLegGeo, pedestalMat);
        leg.position.set(lx, -0.24, lz);
        chairGroup.add(leg);
      }

      const chairBack = new THREE.Mesh(chairBackGeo, pedestalMat);
      chairBack.position.set(0, 0.36, -0.3);
      chairBack.castShadow = !isSoftware;
      chairGroup.add(chairBack);

      const bodyGroup = new THREE.Group();
      bodyGroup.position.set(0, 0.56, 0.04);
      root.add(bodyGroup);

      const torsoGroup = new THREE.Group();
      bodyGroup.add(torsoGroup);

      const torso = new THREE.Mesh(torsoGeo, coatMat);
      torso.position.y = 0.33;
      torso.castShadow = !isSoftware;
      torsoGroup.add(torso);

      const shoulders = new THREE.Mesh(shoulderGeo, coatMat);
      shoulders.position.y = 0.58;
      shoulders.castShadow = !isSoftware;
      torsoGroup.add(shoulders);

      const tie = new THREE.Mesh(tieGeo, tieMat);
      tie.position.set(0, 0.45, 0.25);
      torsoGroup.add(tie);

      const headGroup = new THREE.Group();
      headGroup.position.set(0, 0.72, 0.02);
      torsoGroup.add(headGroup);

      const head = new THREE.Mesh(headGeo, skinMat);
      head.scale.set(0.92, 1.06, 0.94);
      head.position.y = 0.16;
      head.castShadow = !isSoftware;
      headGroup.add(head);

      const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
      leftEye.position.set(-0.072, 0.17, 0.19);
      headGroup.add(leftEye);

      const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
      rightEye.position.set(0.072, 0.17, 0.19);
      headGroup.add(rightEye);

      const fedoraGroup = new THREE.Group();
      fedoraGroup.position.set(0, 0.31, 0);
      headGroup.add(fedoraGroup);

      const brim = new THREE.Mesh(brimGeo, hatMat);
      fedoraGroup.add(brim);

      const crown = new THREE.Mesh(crownGeo, hatMat);
      crown.position.y = 0.09;
      fedoraGroup.add(crown);

      const band = new THREE.Mesh(bandGeo, tieMat);
      band.position.y = 0.028;
      fedoraGroup.add(band);

      const haloRingMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#D99B38',
          transparent: true,
          opacity: 0,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      const haloRing = new THREE.Mesh(haloRingGeo, haloRingMat);
      haloRing.rotation.x = Math.PI / 2;
      haloRing.position.set(0, 0.54, 0);
      headGroup.add(haloRing);

      const leftArmPivot = new THREE.Group();
      leftArmPivot.position.set(-0.34, 0.58, 0.02);
      torsoGroup.add(leftArmPivot);

      const leftArm = new THREE.Mesh(armGeo, coatMat);
      leftArm.position.set(0, -0.22, 0);
      leftArmPivot.add(leftArm);

      const leftHand = new THREE.Mesh(handGeo, skinMat);
      leftHand.position.set(0, -0.47, 0);
      leftArmPivot.add(leftHand);

      const rightArmPivot = new THREE.Group();
      rightArmPivot.position.set(0.34, 0.58, 0.02);
      torsoGroup.add(rightArmPivot);

      const rightArm = new THREE.Mesh(armGeo, coatMat);
      rightArm.position.set(0, -0.22, 0);
      rightArmPivot.add(rightArm);

      const rightHand = new THREE.Mesh(handGeo, skinMat);
      rightHand.position.set(0, -0.47, 0);
      rightArmPivot.add(rightHand);

      const rightPropGroup = new THREE.Group();
      rightPropGroup.position.set(0, -0.49, 0.12);
      rightArmPivot.add(rightPropGroup);

      const propMeshWeapon = new THREE.Mesh(weaponGeo, propMat);
      propMeshWeapon.position.set(0, 0.02, 0.1);
      propMeshWeapon.visible = false;
      rightPropGroup.add(propMeshWeapon);

      const propMeshLens = new THREE.Mesh(lensGeo, propMat);
      propMeshLens.position.set(0, 0.02, 0.1);
      propMeshLens.visible = false;
      rightPropGroup.add(propMeshLens);

      const propMeshCan = new THREE.Mesh(canGeo, propMat);
      propMeshCan.position.set(0, 0.02, 0.06);
      propMeshCan.visible = false;
      rightPropGroup.add(propMeshCan);

      const propMeshCoin = new THREE.Mesh(coinGeo, propMat);
      propMeshCoin.rotation.x = Math.PI / 2;
      propMeshCoin.position.set(0, 0.04, 0.06);
      propMeshCoin.visible = false;
      rightPropGroup.add(propMeshCoin);

      const propMeshPad = new THREE.Mesh(padGeo, propMat);
      propMeshPad.position.set(0, 0.02, 0.08);
      propMeshPad.visible = false;
      rightPropGroup.add(propMeshPad);

      const shroudMesh = new THREE.Mesh(shroudGeo, shroudMat);
      shroudMesh.position.set(0, 0.92, 0.02);
      shroudMesh.visible = false;
      root.add(shroudMesh);

      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.position.set(0, 0.95, 0);
      hitMesh.userData.seatId = i;
      root.add(hitMesh);
      hitMeshes.push(hitMesh);

      rigs.push({
        seatId: i,
        root,
        chairGroup,
        bodyGroup,
        torsoGroup,
        headGroup,
        fedoraGroup,
        leftArmPivot,
        rightArmPivot,
        rightPropGroup,
        shroudMesh,
        statusRing,
        statusRingMat,
        haloRing,
        haloRingMat,
        hitMesh,
        coatMat,
        skinMat,
        hatMat,
        tieMat,
        propMat,
        propMeshWeapon,
        propMeshLens,
        propMeshCan,
        propMeshCoin,
        propMeshPad,
        anchorPos: new THREE.Vector3(sx, 0, sz),
        baseYaw,
        pelvisY: 0.56,
        torsoPitch: 0,
        torsoRoll: 0,
        torsoYaw: 0,
        headPitch: 0,
        headYaw: 0,
        headRoll: 0,
        chairPitch: 0,
        chairY: 0.48,
        armLPitch: -0.35,
        armLRoll: 0.08,
        armRPitch: -0.35,
        armRRoll: -0.08,
        charFactor: 0,
        prevMode: info?.anim.mode || 'idle_night',
        deathTimer: info && isDeadMode(info.anim.mode) ? 1.5 : 0,
        seedOffset: i * 1.37,
      });
    }

    // Particle pool
    const particleCount = 72;
    const particleGeo = trackGeo(new THREE.OctahedronGeometry(0.065, 0));
    const particles: Particle[] = [];
    for (let i = 0; i < particleCount; i++) {
      const mat = trackMat(
        new THREE.MeshBasicMaterial({
          color: '#FF7A28',
          transparent: true,
          opacity: 0.9,
          depthWrite: false,
        }),
      );
      const mesh = new THREE.Mesh(particleGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      particles.push({
        mesh,
        mat,
        active: false,
        age: 0,
        maxAge: 0.8,
        vx: 0,
        vy: 0,
        vz: 0,
        spin: 3,
        baseScale: 1,
      });
    }

    const spawnParticle = (
      px: number,
      py: number,
      pz: number,
      vx: number,
      vy: number,
      vz: number,
      colorHex: string,
      maxAge: number,
      scale: number,
    ) => {
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.active) {
          p.active = true;
          p.age = 0;
          p.maxAge = maxAge;
          p.vx = vx;
          p.vy = vy;
          p.vz = vz;
          p.spin = 2.5 + (i % 5);
          p.baseScale = scale;
          p.mat.color.set(colorHex);
          p.mat.opacity = 0.95;
          p.mesh.position.set(px, py, pz);
          p.mesh.scale.setScalar(scale);
          p.mesh.visible = true;
          return;
        }
      }
    };

    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const projVec = new THREE.Vector3();
    const tempColor = new THREE.Color();
    const coatTemp = new THREE.Color();
    let lastMoveTime = 0;
    let isPointerDown = false;
    let activePointerId: number | null = null;
    let dragStartX = 0;
    let lastPointerX = 0;
    let didDrag = false;
    const keysDown = new Set<string>();

    spinAdjustRef.current = (deltaYaw: number) => {
      targetCamYaw += deltaYaw;
    };
    resetViewRef.current = () => {
      targetCamYaw = 0;
    };

    renderer.domElement.style.touchAction = 'pan-y';

    const pickSeat = (clientX: number, clientY: number): number | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(ndc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length === 0) return null;
      const id = hits[0].object.userData.seatId;
      return typeof id === 'number' ? id : null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      isPointerDown = true;
      activePointerId = e.pointerId;
      dragStartX = e.clientX;
      lastPointerX = e.clientX;
      didDrag = false;
      try {
        renderer.domElement.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors
      }
      renderer.domElement.style.cursor = 'grabbing';
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (isPointerDown && (activePointerId === null || e.pointerId === activePointerId)) {
        const dx = e.clientX - lastPointerX;
        lastPointerX = e.clientX;
        if (Math.abs(e.clientX - dragStartX) > 5) {
          didDrag = true;
        }
        targetCamYaw -= dx * 0.0075;
        return;
      }

      const now = performance.now();
      if (now - lastMoveTime < 45) return;
      lastMoveTime = now;
      const hitId = pickSeat(e.clientX, e.clientY);
      if (hitId !== hoveredRef.current) {
        hoveredRef.current = hitId;
        setHoveredId(hitId);
        const info = hitId !== null ? seatsInfoRef.current[hitId] : null;
        renderer.domElement.style.cursor = info?.canClick ? 'pointer' : 'grab';
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      if (!isPointerDown || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      isPointerDown = false;
      activePointerId = null;
      try {
        if (renderer.domElement.hasPointerCapture(e.pointerId)) {
          renderer.domElement.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }
      const hitId = pickSeat(e.clientX, e.clientY);
      const info = hitId !== null ? seatsInfoRef.current[hitId] : null;
      renderer.domElement.style.cursor = info?.canClick ? 'pointer' : 'grab';
    };

    const handleClick = (e: MouseEvent) => {
      if (didDrag) {
        didDrag = false;
        return;
      }
      const hitId = pickSeat(e.clientX, e.clientY);
      if (hitId !== null && seatsInfoRef.current[hitId]?.canClick) {
        onSelectRef.current(hitId);
      }
    };

    const handlePointerLeave = () => {
      if (isPointerDown) return;
      if (hoveredRef.current !== null) {
        hoveredRef.current = null;
        setHoveredId(null);
      }
      renderer.domElement.style.cursor = 'grab';
    };

    const isInputElement = (el: EventTarget | null) => {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || isInputElement(e.target) || isInputElement(document.activeElement)) {
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'a' || e.key === 'A' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        const code = e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A' ? 'SPIN_LEFT' : 'SPIN_RIGHT';
        if (!e.repeat && !keysDown.has(code)) {
          targetCamYaw += code === 'SPIN_RIGHT' ? 0.14 : -0.14;
        }
        keysDown.add(code);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysDown.delete('SPIN_LEFT');
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysDown.delete('SPIN_RIGHT');
      }
    };

    const handleBlur = () => {
      keysDown.clear();
      isPointerDown = false;
      activePointerId = null;
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointercancel', handlePointerUp);
    renderer.domElement.addEventListener('click', handleClick);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);

    let viewW = width;
    let viewH = height;

    const projectOverlays = () => {
      const w = renderer.domElement.clientWidth || viewW;
      const h = renderer.domElement.clientHeight || viewH;
      for (let i = 0; i < rigs.length; i++) {
        const rig = rigs[i];
        const info = seatsInfoRef.current[i];
        const label = labelRefs.current[rig.seatId];
        if (!label || !info) continue;
        const m = info.anim.mode;
        const headOffset =
          m === 'dead_voted_out'
            ? 1.12
            : isDeadMode(m)
              ? 1.92
              : m === 'revived_rise' || m === 'victory_celebrate'
                ? 2.62
                : 2.46;
        projVec.set(rig.anchorPos.x, headOffset, rig.anchorPos.z);
        projVec.project(camera);
        if (projVec.z > 1) {
          label.style.opacity = '0';
        } else {
          const sx = (projVec.x * 0.5 + 0.5) * w;
          const sy = (-projVec.y * 0.5 + 0.5) * h;
          const margin = Math.min(62, w * 0.18);
          const clampedX = w > margin * 2 ? Math.min(w - margin, Math.max(margin, sx)) : sx;
          const topBump = w < 480 && projVec.y > 0.34 && Math.abs(projVec.x) < 0.28 ? -18 : 0;
          const clampedY = h > 40 ? Math.max(30, sy + topBump) : sy;
          label.style.opacity = '1';
          label.style.transform = `translate(-50%, -100%) translate3d(${clampedX.toFixed(1)}px, ${clampedY.toFixed(1)}px, 0)`;
        }
      }

      const centerEl = centerRef.current;
      if (centerEl) {
        projVec.set(0, 1.06, 0);
        projVec.project(camera);
        if (projVec.z > 1) {
          centerEl.style.opacity = '0';
        } else {
          const cx = (projVec.x * 0.5 + 0.5) * w;
          const cy = (-projVec.y * 0.5 + 0.5) * h;
          centerEl.style.opacity = '1';
          centerEl.style.transform = `translate(-50%, -50%) translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
        }
      }
    };

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const rw = Math.max(320, Math.round(entry.contentRect.width));
      const rh = Math.max(320, Math.round(entry.contentRect.height));
      viewW = rw;
      viewH = rh;
      camera.aspect = rw / rh;
      fitDistance = computeFitDistance(rw / rh);
      camera.updateProjectionMatrix();
      renderer.setSize(rw, rh);
    });
    resizeObserver.observe(host);

    let disposed = false;
    let rafId = 0;
    let timeoutId = 0;
    let prevTime = performance.now();
    let emitCooldown = 0;

    const showPropForRole = (role: RoleId | null | undefined, rig: SeatRig, activeAim: boolean) => {
      rig.propMeshWeapon.visible =
        activeAim && (role === 'mafia' || role === 'murder' || role === 'daredevil');
      rig.propMeshLens.visible = activeAim && role === 'cop';
      rig.propMeshCan.visible =
        activeAim &&
        (role === 'burner' ||
          role === 'doc' ||
          role === 'cleaner' ||
          role === 'fire_goose' ||
          role === 'soaker');
      rig.propMeshCoin.visible =
        activeAim && (role === 'reviver' || role === 'siren' || role === 'gambler');
      rig.propMeshPad.visible = activeAim && role === 'hacker';
    };

    const tick = () => {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
      prevTime = now;
      const elapsed = now / 1000;
      emitCooldown += dt;

      if (keysDown.has('SPIN_LEFT')) targetCamYaw -= 1.8 * dt;
      if (keysDown.has('SPIN_RIGHT')) targetCamYaw += 1.8 * dt;
      camYaw = THREE.MathUtils.damp(camYaw, targetCamYaw, 10, dt);
      camDistance = THREE.MathUtils.damp(camDistance, fitDistance, 10, dt);
      updateCamera();

      const isNight = phaseRef.current === 'NIGHT';
      overheadLight.intensity = THREE.MathUtils.damp(overheadLight.intensity, isNight ? 24 : 38, 4, dt);
      fillLight.intensity = THREE.MathUtils.damp(fillLight.intensity, isNight ? 0.72 : 1.35, 4, dt);
      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, isNight ? 0.85 : 1.28, 4, dt);

      const dampRate = 7.5;
      for (let i = 0; i < rigs.length; i++) {
        const rig = rigs[i];
        const info = seatsInfoRef.current[i];
        if (!info) continue;
        const t = elapsed + rig.seedOffset;
        const mode = info.anim.mode;

        if (mode !== rig.prevMode) {
          rig.prevMode = mode;
          if (isDeadMode(mode)) rig.deathTimer = 0;
        }
        if (isDeadMode(mode)) rig.deathTimer += dt;

        let targetPelvisY = 0.56;
        let targetTorsoPitch = 0;
        let targetTorsoRoll = 0;
        let targetTorsoYaw = 0;
        let targetHeadPitch = 0;
        let targetHeadYaw = 0;
        let targetHeadRoll = 0;
        let targetChairPitch = 0;
        let targetChairY = 0.48;
        let targetArmLPitch = -0.35;
        let targetArmLRoll = 0.08;
        let targetArmRPitch = -0.35;
        let targetArmRRoll = -0.08;
        let targetChar = 0;

        const propRole = info.anim.tempRoleForProp ?? info.seat.role;
        const holdingProp = mode === 'aiming_target' && !!ROLES[propRole].nightActionLabel;
        showPropForRole(propRole, rig, holdingProp);

        rig.shroudMesh.visible = mode === 'dead_hidden_shroud';
        rig.torsoGroup.visible = mode !== 'dead_hidden_shroud';

        coatTemp.copy(info.seat.isHuman ? COLOR_HUMAN_COAT : COLOR_BOT_COAT);
        const roleDef = ROLES[info.seat.role];
        if (info.revealRole) {
          tempColor.set(roleDef.accentHex);
          rig.tieMat.color.copy(tempColor);
          rig.tieMat.emissive.copy(tempColor);
          rig.tieMat.emissiveIntensity = 0.25;
          rig.propMat.color.copy(tempColor);
          rig.propMat.emissive.copy(tempColor);
        } else {
          rig.tieMat.color.copy(COLOR_DEFAULT_TIE);
          rig.tieMat.emissive.set('#000000');
          rig.tieMat.emissiveIntensity = 0;
          rig.propMat.color.copy(COLOR_AMBER);
          rig.propMat.emissive.copy(COLOR_AMBER);
        }

        switch (mode) {
          case 'idle_night':
            targetPelvisY = 0.54 + Math.sin(t * 1.4) * 0.01;
            targetTorsoPitch = 0.14;
            targetHeadYaw = Math.sin(t * 0.8) * 0.18;
            targetHeadPitch = 0.08;
            targetArmLPitch = -0.55;
            targetArmRPitch = -0.55;
            break;
          case 'idle_day':
            targetPelvisY = 0.56 + Math.sin(t * 1.8) * 0.012;
            targetTorsoPitch = 0.04;
            targetHeadYaw = Math.sin(t * 0.65) * 0.12;
            targetArmLPitch = -0.45 + Math.sin(t * 1.2) * 0.03;
            targetArmRPitch = -0.45 - Math.sin(t * 1.2) * 0.03;
            break;
          case 'aiming_target': {
            if (info.anim.targetSeatId !== null && rigs[info.anim.targetSeatId]) {
              const tp = rigs[info.anim.targetSeatId].anchorPos;
              targetTorsoYaw = shortestAngleDiff(
                Math.atan2(tp.x - rig.anchorPos.x, tp.z - rig.anchorPos.z),
                rig.baseYaw,
              );
            }
            targetTorsoPitch = 0.22;
            targetHeadPitch = -0.05;
            targetArmRPitch = -1.48 + Math.sin(t * 4.5) * 0.04;
            targetArmRRoll = -0.05;
            targetArmLPitch = -0.65;
            break;
          }
          case 'doused_nervous':
            targetPelvisY = 0.55;
            targetTorsoPitch = 0.12;
            targetTorsoRoll = Math.sin(t * 24) * 0.035;
            targetHeadYaw = Math.sin(t * 9.5) * 0.24;
            targetArmLPitch = -0.85;
            targetArmLRoll = 0.22;
            targetArmRPitch = -0.85;
            targetArmRRoll = -0.22;
            break;
          case 'speaking': {
            if (info.anim.targetSeatId !== null && rigs[info.anim.targetSeatId]) {
              const tp = rigs[info.anim.targetSeatId].anchorPos;
              targetTorsoYaw =
                shortestAngleDiff(
                  Math.atan2(tp.x - rig.anchorPos.x, tp.z - rig.anchorPos.z),
                  rig.baseYaw,
                ) * 0.65;
            }
            targetPelvisY = 0.61 + Math.abs(Math.sin(t * 4.2)) * 0.025;
            targetTorsoPitch = 0.28;
            targetHeadPitch = Math.sin(t * 7.5) * 0.1;
            targetArmRPitch = -1.15 + Math.sin(t * 6.5) * 0.28;
            targetArmRRoll = -0.24;
            targetArmLPitch = -0.95 + Math.cos(t * 5.8) * 0.2;
            targetArmLRoll = 0.2;
            break;
          }
          case 'accused':
            targetPelvisY = 0.56;
            targetTorsoPitch = -0.14;
            targetHeadYaw = Math.sin(t * 4.2) * 0.34;
            targetArmLPitch = -1.75 + Math.sin(t * 5) * 0.08;
            targetArmLRoll = 0.35;
            targetArmRPitch = -1.75 - Math.sin(t * 5) * 0.08;
            targetArmRRoll = -0.35;
            break;
          case 'vote_target':
            targetPelvisY = 0.62;
            targetTorsoPitch = -0.06;
            targetHeadYaw = Math.sin(t * 3.1) * 0.26;
            targetArmLPitch = -1.05;
            targetArmRPitch = -1.05;
            break;
          case 'saved_relieved':
            targetPelvisY = 0.56 + Math.sin(t * 2.5) * 0.02;
            targetTorsoPitch = -0.1;
            targetHeadPitch = -0.18;
            targetArmRPitch = -2.1 + Math.sin(t * 3.5) * 0.14;
            targetArmRRoll = 0.22;
            targetArmLPitch = -0.35;
            break;
          case 'revived_rise':
            targetPelvisY = 0.78 + Math.sin(t * 3.2) * 0.035;
            targetTorsoPitch = -0.08;
            targetHeadPitch = -0.22;
            targetArmLPitch = -1.95;
            targetArmLRoll = 0.45;
            targetArmRPitch = -1.95;
            targetArmRRoll = -0.45;
            if (emitCooldown > 0.18) {
              spawnParticle(
                rig.anchorPos.x + (Math.random() - 0.5) * 0.5,
                0.7 + Math.random() * 0.6,
                rig.anchorPos.z + (Math.random() - 0.5) * 0.5,
                0,
                0.75,
                0,
                '#E6C677',
                0.75,
                0.7,
              );
            }
            break;
          case 'roleblocked_dizzy':
            targetTorsoRoll = Math.sin(t * 3) * 0.14;
            targetHeadRoll = Math.cos(t * 3.6) * 0.28;
            targetHeadYaw = Math.sin(t * 2.4) * 0.25;
            targetArmLPitch = -1.3;
            targetArmRPitch = -1.2;
            break;
          case 'victory_celebrate':
            targetPelvisY = 0.68 + Math.abs(Math.sin(t * 5.2)) * 0.08;
            targetTorsoPitch = -0.08;
            targetArmLPitch = -2.45 + Math.sin(t * 5.2) * 0.22;
            targetArmLRoll = 0.35;
            targetArmRPitch = -2.45 + Math.sin(t * 5.2 + 0.5) * 0.22;
            targetArmRRoll = -0.35;
            break;
          case 'defeat_slump':
            targetPelvisY = 0.52;
            targetTorsoPitch = 0.36;
            targetHeadPitch = 0.48;
            targetArmLPitch = -1.2;
            targetArmRPitch = -1.2;
            break;
          case 'dead_mafia_hit':
            if (rig.deathTimer < 0.45) {
              targetTorsoPitch = -0.45;
              targetHeadPitch = -0.42;
              targetArmLPitch = -1.35;
              targetArmLRoll = -0.35;
              targetArmRPitch = -1.35;
              targetArmRRoll = 0.35;
              if (emitCooldown > 0.09) {
                spawnParticle(
                  rig.anchorPos.x,
                  1.05,
                  rig.anchorPos.z,
                  (Math.random() - 0.5) * 1.4,
                  0.8,
                  (Math.random() - 0.5) * 1.4,
                  '#C94A4A',
                  0.45,
                  0.85,
                );
              }
            } else {
              targetPelvisY = 0.5;
              targetTorsoPitch = -0.38;
              targetTorsoRoll = 0.22;
              targetHeadPitch = 0.35;
              targetHeadRoll = 0.38;
              targetArmLPitch = -1.1;
              targetArmLRoll = -0.25;
              targetArmRPitch = 0.15;
              targetArmRRoll = -0.32;
            }
            break;
          case 'dead_daredevil_roulette':
            if (rig.deathTimer < 0.55) {
              targetTorsoPitch = -0.52;
              targetTorsoYaw = Math.sin(rig.deathTimer * 18) * 0.35;
              targetHeadPitch = -0.45;
              targetArmRPitch = -1.75;
              targetArmRRoll = 0.25;
              targetArmLPitch = -1.2;
              if (emitCooldown > 0.07) {
                spawnParticle(
                  rig.anchorPos.x,
                  1.12,
                  rig.anchorPos.z,
                  (Math.random() - 0.5) * 1.7,
                  0.95,
                  (Math.random() - 0.5) * 1.7,
                  '#E05252',
                  0.48,
                  0.95,
                );
              }
            } else {
              targetPelvisY = 0.48;
              targetTorsoPitch = -0.42;
              targetTorsoRoll = -0.26;
              targetHeadPitch = 0.38;
              targetHeadRoll = -0.35;
              targetArmLPitch = -0.6;
              targetArmRPitch = -0.25;
              targetArmRRoll = -0.4;
            }
            break;
          case 'dead_murder_strike':
            if (rig.deathTimer < 0.4) {
              targetTorsoYaw = 0.55;
              targetTorsoPitch = 0.25;
              targetArmLPitch = -1.4;
              targetArmRPitch = -1.4;
              if (emitCooldown > 0.08) {
                spawnParticle(
                  rig.anchorPos.x,
                  1.05,
                  rig.anchorPos.z,
                  (Math.random() - 0.5) * 1.6,
                  0.9,
                  (Math.random() - 0.5) * 1.6,
                  '#B24A56',
                  0.45,
                  0.85,
                );
              }
            } else {
              targetPelvisY = 0.54;
              targetTorsoPitch = 1.04;
              targetTorsoRoll = -0.14;
              targetHeadPitch = 0.22;
              targetHeadYaw = 0.45;
              targetArmLPitch = -1.35;
              targetArmLRoll = 0.32;
              targetArmRPitch = -1.45;
              targetArmRRoll = -0.36;
            }
            break;
          case 'dead_burner_inferno': {
            const dtDeath = rig.deathTimer;
            targetChar = Math.min(1, dtDeath / 1.4);
            if (dtDeath < 0.9) {
              targetPelvisY = 0.62;
              targetTorsoPitch = -0.22 + Math.sin(t * 16) * 0.12;
              targetArmLPitch = -2.2 + Math.sin(t * 20) * 0.45;
              targetArmLRoll = 0.42;
              targetArmRPitch = -2.2 - Math.sin(t * 20) * 0.45;
              targetArmRRoll = -0.42;
              if (emitCooldown > 0.06) {
                spawnParticle(
                  rig.anchorPos.x + (Math.random() - 0.5) * 0.42,
                  0.65 + Math.random() * 0.5,
                  rig.anchorPos.z + (Math.random() - 0.5) * 0.42,
                  (Math.random() - 0.5) * 0.45,
                  1.4 + Math.random() * 0.8,
                  (Math.random() - 0.5) * 0.45,
                  Math.random() > 0.35 ? '#FF7E26' : '#FFD166',
                  0.65,
                  1.15,
                );
              }
            } else {
              targetPelvisY = 0.49;
              targetTorsoPitch = 0.32;
              targetTorsoRoll = -0.48;
              targetHeadPitch = 0.42;
              targetHeadRoll = -0.42;
              targetArmLPitch = -0.3;
              targetArmLRoll = 0.45;
              targetArmRPitch = -0.5;
              targetArmRRoll = -0.15;
              if (emitCooldown > 0.24) {
                spawnParticle(
                  rig.anchorPos.x + (Math.random() - 0.5) * 0.3,
                  0.85,
                  rig.anchorPos.z + (Math.random() - 0.5) * 0.3,
                  (Math.random() - 0.5) * 0.15,
                  0.7,
                  (Math.random() - 0.5) * 0.15,
                  Math.random() > 0.5 ? '#E07A38' : '#554A44',
                  0.9,
                  0.65,
                );
              }
            }
            break;
          }
          case 'dead_voted_out':
            if (rig.deathTimer < 0.5) {
              targetPelvisY = 0.62;
              targetTorsoPitch = -0.2;
              targetArmLPitch = -2.35;
              targetArmLRoll = 0.35;
              targetArmRPitch = -2.35;
              targetArmRRoll = -0.35;
            } else {
              targetChairPitch = -0.68;
              targetChairY = 0.36;
              targetPelvisY = 0.36;
              targetTorsoPitch = -0.78;
              targetTorsoRoll = 0.16;
              targetHeadPitch = 0.25;
              targetArmLPitch = -0.8;
              targetArmLRoll = 0.65;
              targetArmRPitch = -0.9;
              targetArmRRoll = -0.55;
            }
            break;
          case 'dead_jester_win': {
            const dtDeath = rig.deathTimer;
            if (dtDeath < 1.3) {
              targetPelvisY = 0.68 + Math.abs(Math.sin(t * 7)) * 0.12;
              targetTorsoYaw = dtDeath * 7.5;
              targetArmLPitch = -2.4;
              targetArmLRoll = 0.45;
              targetArmRPitch = -2.4;
              targetArmRRoll = -0.45;
              if (emitCooldown > 0.1) {
                spawnParticle(
                  rig.anchorPos.x + (Math.random() - 0.5) * 0.4,
                  1.25,
                  rig.anchorPos.z + (Math.random() - 0.5) * 0.4,
                  (Math.random() - 0.5) * 1.1,
                  1.1,
                  (Math.random() - 0.5) * 1.1,
                  '#E6C677',
                  0.7,
                  0.85,
                );
              }
            } else {
              targetPelvisY = 0.56;
              targetTorsoPitch = -0.24;
              targetHeadRoll = -0.25;
              targetArmLPitch = -1.6;
              targetArmLRoll = 0.4;
              targetArmRPitch = -1.6;
              targetArmRRoll = -0.4;
            }
            break;
          }
          case 'dead_hidden_shroud':
            targetPelvisY = 0.5;
            targetTorsoPitch = 0.2;
            break;
        }

        rig.pelvisY = THREE.MathUtils.damp(rig.pelvisY, targetPelvisY, dampRate, dt);
        rig.torsoPitch = THREE.MathUtils.damp(rig.torsoPitch, targetTorsoPitch, dampRate, dt);
        rig.torsoRoll = THREE.MathUtils.damp(rig.torsoRoll, targetTorsoRoll, dampRate, dt);
        rig.torsoYaw = THREE.MathUtils.damp(rig.torsoYaw, targetTorsoYaw, dampRate, dt);
        rig.headPitch = THREE.MathUtils.damp(rig.headPitch, targetHeadPitch, dampRate, dt);
        rig.headYaw = THREE.MathUtils.damp(rig.headYaw, targetHeadYaw, dampRate, dt);
        rig.headRoll = THREE.MathUtils.damp(rig.headRoll, targetHeadRoll, dampRate, dt);
        rig.chairPitch = THREE.MathUtils.damp(rig.chairPitch, targetChairPitch, 7.5, dt);
        rig.chairY = THREE.MathUtils.damp(rig.chairY, targetChairY, 7.5, dt);
        rig.armLPitch = THREE.MathUtils.damp(rig.armLPitch, targetArmLPitch, dampRate, dt);
        rig.armLRoll = THREE.MathUtils.damp(rig.armLRoll, targetArmLRoll, dampRate, dt);
        rig.armRPitch = THREE.MathUtils.damp(rig.armRPitch, targetArmRPitch, dampRate, dt);
        rig.armRRoll = THREE.MathUtils.damp(rig.armRRoll, targetArmRRoll, dampRate, dt);
        rig.charFactor = THREE.MathUtils.damp(rig.charFactor, targetChar, 4, dt);

        rig.chairGroup.position.y = rig.chairY;
        rig.chairGroup.rotation.x = rig.chairPitch;
        rig.bodyGroup.position.y = rig.pelvisY;
        rig.torsoGroup.rotation.set(rig.torsoPitch, rig.torsoYaw, rig.torsoRoll);
        rig.headGroup.rotation.set(rig.headPitch, rig.headYaw, rig.headRoll);
        rig.leftArmPivot.rotation.set(rig.armLPitch, 0, rig.armLRoll);
        rig.rightArmPivot.rotation.set(rig.armRPitch, 0, rig.armRRoll);

        if (rig.charFactor > 0.02) {
          rig.coatMat.color.copy(coatTemp).lerp(COLOR_COAT_CHARRED, rig.charFactor);
          rig.skinMat.color.copy(COLOR_SKIN_ALIVE).lerp(COLOR_SKIN_CHARRED, rig.charFactor);
          rig.coatMat.emissive.set('#4D1A06');
          rig.coatMat.emissiveIntensity = (1 - rig.charFactor * 0.65) * 0.45;
        } else if (info.anim.isDeadVisual) {
          rig.coatMat.color.copy(coatTemp).multiplyScalar(0.7);
          rig.skinMat.color.copy(COLOR_SKIN_DEAD);
          rig.coatMat.emissive.set('#000000');
          rig.coatMat.emissiveIntensity = 0;
        } else {
          rig.coatMat.color.copy(coatTemp);
          rig.skinMat.color.copy(COLOR_SKIN_ALIVE);
          rig.coatMat.emissive.set('#000000');
          rig.coatMat.emissiveIntensity = 0;
        }
        rig.hatMat.color.copy(COLOR_HAT);

        const isHovered = hoveredRef.current === rig.seatId;
        let ringOpacity = 0;
        if (info.isSelected) {
          rig.statusRingMat.color.copy(COLOR_AMBER);
          ringOpacity = 0.88;
        } else if (mode === 'speaking') {
          rig.statusRingMat.color.copy(COLOR_AMBER);
          ringOpacity = 0.78 + Math.sin(t * 7) * 0.16;
        } else if (info.anim.isSprayedVisual || mode === 'dead_burner_inferno') {
          rig.statusRingMat.color.copy(COLOR_SPRAY);
          ringOpacity = 0.72 + Math.sin(t * 5) * 0.14;
        } else if (info.isAccused || mode === 'accused' || mode === 'vote_target') {
          rig.statusRingMat.color.copy(COLOR_CRIMSON);
          ringOpacity = 0.75 + Math.sin(t * 6) * 0.15;
        } else if (mode === 'saved_relieved') {
          rig.statusRingMat.color.copy(COLOR_DOC);
          ringOpacity = 0.72;
        } else if (
          mode === 'revived_rise' ||
          mode === 'dead_jester_win' ||
          mode === 'victory_celebrate'
        ) {
          rig.statusRingMat.color.copy(COLOR_GOLD);
          ringOpacity = 0.82;
        } else if (mode === 'dead_hidden_shroud') {
          rig.statusRingMat.color.copy(COLOR_SHROUD);
          ringOpacity = 0.7;
        } else if (info.anim.isDeadVisual) {
          rig.statusRingMat.color.copy(COLOR_CRIMSON);
          ringOpacity = 0.36;
        } else if (info.isPartner) {
          rig.statusRingMat.color.copy(COLOR_COP);
          ringOpacity = 0.48;
        } else if (isHovered && info.canClick) {
          rig.statusRingMat.color.copy(COLOR_AMBER);
          ringOpacity = 0.55;
        }
        rig.statusRingMat.opacity = ringOpacity;

        if (mode === 'speaking') {
          rig.haloRingMat.color.copy(COLOR_AMBER);
          rig.haloRingMat.opacity = 0.72 + Math.sin(t * 8) * 0.2;
          rig.haloRing.position.y = 0.54 + Math.sin(t * 4) * 0.03;
        } else if (mode === 'revived_rise') {
          rig.haloRingMat.color.copy(COLOR_GOLD);
          rig.haloRingMat.opacity = 0.85;
          rig.haloRing.position.y = 0.56;
        } else if (mode === 'roleblocked_dizzy') {
          rig.haloRingMat.color.copy(COLOR_COP);
          rig.haloRingMat.opacity = 0.72;
          rig.haloRing.position.y = 0.52;
        } else {
          rig.haloRingMat.opacity = 0;
        }
      }

      if (emitCooldown > 0.25) emitCooldown = 0;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.active) continue;
        p.age += dt;
        if (p.age >= p.maxAge) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }
        const progress = p.age / p.maxAge;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.y += p.spin * dt;
        p.mesh.scale.setScalar(p.baseScale * (1 - progress * 0.65));
        p.mat.opacity = 1 - progress;
      }

      projectOverlays();
      renderer.render(scene, camera);

      if (isSoftware) {
        const sync = (glCtx as WebGL2RenderingContext).fenceSync?.(
          (glCtx as WebGL2RenderingContext).SYNC_GPU_COMMANDS_COMPLETE,
          0,
        );
        if (sync) {
          glCtx.flush();
          const deadline = performance.now() + 80;
          const waitSync = () => {
            if (disposed) {
              (glCtx as WebGL2RenderingContext).deleteSync(sync);
              return;
            }
            const status = (glCtx as WebGL2RenderingContext).clientWaitSync(sync, 0, 0);
            if (
              status !== (glCtx as WebGL2RenderingContext).TIMEOUT_EXPIRED ||
              performance.now() >= deadline
            ) {
              (glCtx as WebGL2RenderingContext).deleteSync(sync);
              timeoutId = window.setTimeout(tick, 16);
            } else {
              timeoutId = window.setTimeout(waitSync, 4);
            }
          };
          timeoutId = window.setTimeout(waitSync, 0);
        } else {
          timeoutId = window.setTimeout(tick, 16);
        }
      } else {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (!isSoftware) {
      renderer.compile(scene, camera);
    }
    projectOverlays();
    renderer.render(scene, camera);
    if (isSoftware) {
      timeoutId = window.setTimeout(tick, 16);
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(timeoutId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointercancel', handlePointerUp);
      renderer.domElement.removeEventListener('click', handleClick);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      envTarget.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, [seatCount]);

  return (
    <div className="relative w-full rounded-xl overflow-hidden border border-[#D9A962]/20 bg-[#0E0C0A]">
      <div
        ref={containerRef}
        className={`w-full ${seatCount > 14 ? 'h-[500px] sm:h-[600px]' : seatCount > 10 ? 'h-[450px] sm:h-[560px]' : 'h-[400px] sm:h-[520px]'}`}
      />

      {webglError && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#12100E] p-6 text-center">
          <div className="max-w-xs space-y-1.5">
            <div className="text-sm font-semibold text-[#EFE6D5]">Table View Unavailable</div>
            <p className="text-xs text-[#A89B87]">
              Graphics acceleration could not start in this browser tab. You can still use the action
              controls.
            </p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {seatsInfo.map((info) => {
          const {
            seat,
            anim,
            revealRole,
            isSelected,
            isAccused,
            canClick,
            isHiddenDeadForSyndicate,
            copSuspicious,
            partnerTargetsMe,
            deathRound,
          } = info;
          const isHovered = hoveredId === seat.id;
          const roleDef = ROLES[seat.role];
          const isDead = anim.isDeadVisual;
          const claimedDef = !revealRole && seat.lastClaimedRole ? ROLES[seat.lastClaimedRole] : null;
          const plateClass = isSelected
            ? 'border-[#D99B38] bg-[#241D14]/95'
            : isHovered && canClick
              ? 'border-[#D99B38]/80 bg-[#1F1A15]/95'
              : anim.mode === 'speaking'
                ? 'border-[#D99B38] bg-[#221B12]/95'
                : anim.mode === 'dead_burner_inferno' || anim.isSprayedVisual
                  ? 'border-[#E07A38]/80 bg-[#231610]/95'
                  : isAccused || anim.mode === 'accused' || anim.mode === 'vote_target'
                    ? 'border-[#C94A4A]/90 bg-[#271414]/95'
                    : isDead
                      ? 'border-[#6B3434]/75 bg-[#161111]/92'
                      : 'border-[#D9A962]/28 bg-[#15120F]/92';
          const statusLabel = isDead && deathRound && !isHiddenDeadForSyndicate ? `R${deathRound} · ${anim.label}` : anim.label;

          return (
            <button
              key={seat.id}
              ref={(el) => {
                labelRefs.current[seat.id] = el;
              }}
              type="button"
              disabled={!canClick}
              onClick={() => canClick && onSelectSeat(seat.id)}
              onMouseEnter={() => {
                hoveredRef.current = seat.id;
                setHoveredId(seat.id);
              }}
              onMouseLeave={() => {
                if (hoveredRef.current === seat.id) {
                  hoveredRef.current = null;
                  setHoveredId(null);
                }
              }}
              data-testid={`seat-plate-${seat.id}`}
              className={`pointer-events-auto absolute left-0 top-0 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-lg border text-left transition-colors shadow-[0_6px_16px_rgba(0,0,0,0.75)] ${plateClass} ${
                canClick ? 'cursor-pointer' : 'cursor-default'
              }`}
              style={{ opacity: 0 }}
            >
              <div className="flex items-center gap-1 whitespace-nowrap">
                <span
                  className={`text-[8.5px] sm:text-[9px] font-mono ${
                    isDead ? 'text-[#B56565]' : 'text-[#A89B87]'
                  }`}
                >
                  #{seat.id + 1}
                </span>
                <span
                  className={`text-[9px] sm:text-[10.5px] font-semibold leading-none ${
                    isDead
                      ? 'text-[#B5A595] line-through'
                      : seat.isHuman
                        ? 'text-[#D99B38]'
                        : 'text-[#EFE6D5]'
                  }`}
                >
                  {seat.isHuman ? 'You' : seat.name}
                </span>
                {partnerTargetsMe.length > 0 && !isDead && (
                  <Users className="w-2.5 h-2.5 text-[#D99B38] shrink-0" />
                )}
                {isHiddenDeadForSyndicate && (
                  <EyeOff className="w-2.5 h-2.5 text-[#D89AB0] shrink-0" />
                )}
                {!isHiddenDeadForSyndicate && isDead && (
                  <Skull className="w-2.5 h-2.5 text-[#C94A4A] shrink-0" />
                )}
                {!isDead && anim.isSprayedVisual && (
                  <Flame className="w-2.5 h-2.5 text-[#E07A38] shrink-0" />
                )}
                {!isDead && anim.mode === 'saved_relieved' && (
                  <HeartPulse className="w-2.5 h-2.5 text-[#5B9A72] shrink-0" />
                )}
                {!isDead && isAccused && (
                  <span
                    data-testid={`seat-accused-tag-${seat.id}`}
                    className="inline-flex items-center gap-0.5 px-1 py-px rounded bg-[#C94A4A]/28 border border-[#C94A4A]/70 text-[8px] font-bold uppercase tracking-wider text-[#F7B8B8] shrink-0 leading-none"
                  >
                    <Crosshair className="w-2 h-2 text-[#E06C6C]" />
                    <span>Accused</span>
                  </span>
                )}
                {!isDead && seat.hasSpokenToday && (phase === 'DAY_TALK' || phase === 'DAY_VOTE') && (
                  <MessageCircle className="w-2.5 h-2.5 text-[#D9A962]/80 shrink-0" />
                )}
              </div>

              <div className="flex items-center gap-1 mt-0.5 whitespace-nowrap">
                {revealRole && (
                  <span
                    className="text-[8.5px] sm:text-[9px] font-semibold leading-none"
                    style={{ color: roleDef.accentHex }}
                  >
                    {roleDef.name}
                  </span>
                )}
                {claimedDef && (
                  <span className="text-[8.5px] sm:text-[9px] font-medium leading-none text-[#8CB8CE]">
                    Claim: {claimedDef.name}
                  </span>
                )}
                {copSuspicious !== null && (
                  <span
                    className={`text-[8.5px] sm:text-[9px] font-mono font-semibold leading-none ${
                      copSuspicious ? 'text-[#E06C6C]' : 'text-[#6EC28B]'
                    }`}
                  >
                    {copSuspicious ? 'Suspect' : 'Clear'}
                  </span>
                )}
                <span
                  className={`text-[8.5px] sm:text-[9px] leading-none font-mono ${
                    isDead
                      ? 'text-[#E0897B]'
                      : anim.mode === 'speaking'
                        ? 'text-[#D99B38]'
                        : isAccused || anim.mode === 'accused' || anim.mode === 'vote_target'
                          ? 'text-[#F29B9B]'
                          : anim.isSprayedVisual
                            ? 'text-[#F7B277]'
                            : 'text-[#A89B87]'
                  }`}
                >
                  {revealRole || claimedDef || copSuspicious !== null ? `· ${statusLabel}` : statusLabel}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {hoveredId !== null && seatsInfo[hoveredId] && (() => {
        const info = seatsInfo[hoveredId];
        const { seat, anim, revealRole, isAccused, copSuspicious, partnerTargetsMe, deathRound, lastStatement } =
          info;
        const roleDef = ROLES[seat.role];
        const isDead = anim.isDeadVisual;
        const claimedDef = !revealRole && seat.lastClaimedRole ? ROLES[seat.lastClaimedRole] : null;
        return (
          <div
            data-testid="seat-hover-dossier"
            className="pointer-events-none hidden sm:block absolute left-3 top-3 z-20 max-w-[260px] rounded-xl border border-[#D9A962]/30 bg-[#15120F]/95 px-3 py-2.5 shadow-[0_10px_28px_rgba(0,0,0,0.82)] space-y-1"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#EFE6D5] truncate">
                #{seat.id + 1} {seat.isHuman ? 'You' : seat.name}
              </div>
              <span
                className={`text-[10px] font-mono ${
                  isDead ? 'text-[#E0897B]' : isAccused ? 'text-[#F29B9B]' : 'text-[#5B9A72]'
                }`}
              >
                {isDead ? (deathRound ? `Out R${deathRound}` : 'Eliminated') : isAccused ? 'Accused' : 'Alive'}
              </span>
            </div>
            {isAccused && !isDead && (
              <div className="text-[10.5px] font-semibold text-[#F5B5B5]">
                Accused on the block (likely vote target)
              </div>
            )}
            <div className="text-[11px] text-[#CFC3AE]">
              {revealRole ? (
                <span>
                  Role:{' '}
                  <strong style={{ color: roleDef.accentHex }}>
                    {roleDef.name} ({roleDef.badgeText})
                  </strong>
                </span>
              ) : claimedDef ? (
                <span>
                  Claimed: <strong className="text-[#8CB8CE]">{claimedDef.name}</strong>
                </span>
              ) : (
                <span className="text-[#A89B87]">Role: Unrevealed</span>
              )}
            </div>
            <div className="text-[10.5px] font-mono text-[#A89B87]">
              Status: <span className="text-[#EFE6D5]">{anim.label}</span>
              {copSuspicious !== null && (
                <span className={copSuspicious ? ' text-[#E06C6C]' : ' text-[#6EC28B]'}>
                  {' '}
                  · Cop: {copSuspicious ? 'Suspicious' : 'Clear'}
                </span>
              )}
            </div>
            {partnerTargetsMe.length > 0 && !isDead && (
              <div className="text-[10.5px] text-[#D99B38]">
                Partner target: {partnerTargetsMe.join(', ')}
              </div>
            )}
            {lastStatement && (
              <div className="text-[10px] italic text-[#B8AB96] line-clamp-2 pt-0.5 border-t border-[#D9A962]/14">
                “{lastStatement}”
              </div>
            )}
          </div>
        );
      })()}

      {centerOverlay && (
        <div
          ref={centerRef}
          data-testid="table-center-actions"
          className="hidden sm:block absolute left-0 top-0 z-30 w-[238px] md:w-[270px] rounded-2xl border border-[#D9A962]/35 bg-[#181410]/95 px-3 py-2.5 shadow-[0_14px_34px_rgba(0,0,0,0.82)]"
        >
          {centerOverlay}
        </div>
      )}
    </div>
  );
};
