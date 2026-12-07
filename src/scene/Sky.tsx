import { useTexture } from "@react-three/drei";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  FileLoader,
  Group,
  Quaternion,
  LinearFilter,
  PerspectiveCamera,
  RepeatWrapping,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from "three";
import { palette } from "../config";
import { tuning, useTuning } from "../tuning";
import { heartView, hs } from "./heart/state";
import { Layer } from "./Parallax";
import { rt } from "./runtime";
import { VIRGO_LINES, VIRGO_STARS } from "./virgo";

const url = (file: string) => `${import.meta.env.BASE_URL}sky/${file}`;
const RAD = Math.PI / 180;
const RADIUS = 90;
const heartTurn = new Quaternion();
/** At the heart Virgo comes down by this share of its lift, to stand behind it. */
const HEART_LOWER = 0.8;

/** Shared by every sky layer: the sky dims behind the tree, so the two never compete. */
const shade = { uAspect: { value: 1 }, uShade: { value: 0 } };
const shadeGLSL = /* glsl */ `
  uniform float uAspect, uShade;
  float treeShade(vec4 clip) {
    float x = abs(clip.x / clip.w) * uAspect;
    return mix(1.0 - uShade, 1.0, smoothstep(0.2, 1.1, x));
  }
`;

/** Sky position to a direction seen from inside: north up, east to the left, RA 0 straight ahead (−z). */
function direction(raDeg: number, decDeg: number): [number, number, number] {
  const ra = raDeg * RAD;
  const dec = decDeg * RAD;
  return [
    -Math.cos(dec) * Math.sin(ra),
    Math.sin(dec),
    -Math.cos(dec) * Math.cos(ra),
  ];
}

/** B−V color index to a tint, blue-white through orange. */
function starColor(bv: number): [number, number, number] {
  const stops: [number, number, number, number][] = [
    [-0.3, 0.62, 0.73, 1],
    [0, 0.79, 0.86, 1],
    [0.4, 1, 0.97, 0.93],
    [0.8, 1, 0.87, 0.68],
    [1.4, 1, 0.73, 0.46],
    [2, 1, 0.58, 0.32],
  ];
  const x = Math.min(2, Math.max(-0.3, bv));
  const i = Math.max(
    1,
    stops.findIndex((s) => x <= s[0]),
  );
  const [a, b] = [stops[i - 1], stops[i]];
  const k = (x - a[0]) / (b[0] - a[0]);
  return [
    a[1] + (b[1] - a[1]) * k,
    a[2] + (b[2] - a[2]) * k,
    a[3] + (b[3] - a[3]) * k,
  ];
}

/** Real stars, the Milky Way and Virgo's lines, turned so Virgo stands behind today's ornament. */
export function Sky() {
  const tilt = useRef<Group>(null);
  const turn = useRef<Group>(null);
  useFrame(({ size }) => {
    const e = heartView();
    shade.uAspect.value = size.width / size.height;
    // At the heart the sky need not step back so far: Virgo stands behind it.
    shade.uShade.value = tuning().balance.treeShade * (1 - 0.5 * e);
    const { lift, dec } = tuning().sky;
    tilt.current!.rotation.x = (lift * (1 - HEART_LOWER * e) - dec) * RAD;
    // At the heart, the sky turns as the heart turns: they hold together.
    heartTurn.set(...hs.turn);
    turn.current!.quaternion.identity().slerp(heartTurn, e);
  });
  const { ra } = useTuning((t) => t.sky);
  return (
    <Layer layer="sky">
      <group ref={turn}>
        {/* Bring (ra, dec) to straight ahead, then lift it. */}
        <group ref={tilt}>
          <group rotation={[0, -ra * RAD, 0]}>
            <MilkyWay />
            <Virgo />
            <Stars />
          </group>
        </group>
      </group>
    </Layer>
  );
}

function MilkyWay() {
  const map = useTexture(url("milkyway-2k.jpg"));
  const amount = useTuning((t) => t.balance.milkyWay);
  const material = useMemo(() => {
    map.colorSpace = SRGBColorSpace;
    map.wrapS = RepeatWrapping;
    // No mipmaps: the longitude seam would otherwise show as a line.
    map.generateMipmaps = false;
    map.minFilter = LinearFilter;
    map.needsUpdate = true;
    return new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: {
        ...shade,
        uMap: { value: map },
        uAmount: { value: 0.25 },
        uBottom: { value: new Color(palette.skyBottom) },
        uTop: { value: new Color(palette.skyTop) },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        varying vec4 vClip;
        void main() {
          vDir = position;
          vClip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = vClip;
        }`,
      fragmentShader: /* glsl */ `
        ${shadeGLSL}
        uniform sampler2D uMap;
        uniform float uAmount;
        uniform vec3 uBottom, uTop;
        varying vec3 vDir;
        varying vec4 vClip;
        void main() {
          vec3 d = normalize(vDir);
          float ra = atan(-d.x, -d.z);
          vec2 uv = vec2(0.5 - ra / 6.2831853, 0.5 + asin(d.y) / 3.14159265);
          // Drop the survey's grainy sky glow, so only the band itself reads.
          vec3 mw = texture2D(uMap, uv).rgb;
          mw *= smoothstep(0.035, 0.2, dot(mw, vec3(0.3333))) * treeShade(vClip);
          float h = clamp(vClip.y / vClip.w * 0.5 + 0.5, 0.0, 1.0);
          gl_FragColor = vec4(mix(uBottom, uTop, h) + mw * uAmount, 1.0);
        }`,
    });
  }, [map]);
  useEffect(() => () => material.dispose(), [material]);
  useEffect(
    () => void (material.uniforms.uAmount.value = amount),
    [material, amount],
  );
  return (
    <mesh material={material} renderOrder={-4} frustumCulled={false}>
      <sphereGeometry args={[RADIUS, 48, 32]} />
    </mesh>
  );
}

interface StarFeature {
  properties: { mag: number; bv: string };
  geometry: { coordinates: [number, number] };
}

function Stars() {
  const text = useLoader(FileLoader, url("stars.6.json")) as string;
  const dpr = useThree((s) => s.viewport.dpr);

  const geometry = useMemo(() => {
    // Virgo's own stars are drawn with its figure, which shrinks to fit narrow screens.
    const features = (
      JSON.parse(text) as { features: StarFeature[] }
    ).features.filter(({ geometry: g }) => !isVirgoStar(...g.coordinates));
    const pos = new Float32Array(features.length * 3);
    const color = new Float32Array(features.length * 3);
    const info = new Float32Array(features.length * 2); // magnitude, seed
    features.forEach(({ properties, geometry: g }, i) => {
      const [x, y, z] = direction(...g.coordinates);
      pos.set([x * RADIUS * 0.95, y * RADIUS * 0.95, z * RADIUS * 0.95], i * 3);
      color.set(starColor(Number(properties.bv) || 0.4), i * 3);
      info.set([properties.mag, Math.random()], i * 2);
    });
    const out = new BufferGeometry();
    out.setAttribute("position", new BufferAttribute(pos, 3));
    out.setAttribute("aColor", new BufferAttribute(color, 3));
    out.setAttribute("aInfo", new BufferAttribute(info, 2));
    return out;
  }, [text]);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending,
        uniforms: {
          ...shade,
          uDpr: { value: 1 },
          uTime: { value: 0 },
          uLevel: { value: 1 },
        },
        vertexShader: /* glsl */ `
          attribute vec3 aColor;
          attribute vec2 aInfo;
          uniform float uDpr, uTime, uLevel;
          ${shadeGLSL}
          varying vec3 vC;
          void main() {
            float k = pow(10.0, -0.16 * (aInfo.x + 1.0)); // magnitude to brightness, compressed
            float tw = 1.0 + 0.14 * sin(uTime * (0.8 + 2.0 * aInfo.y) + aInfo.y * 60.0);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            vC = aColor * clamp(0.22 + 1.6 * k, 0.0, 1.0) * tw * uLevel * treeShade(gl_Position);
            gl_PointSize = (1.5 + 5.5 * k) * uDpr;
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vC;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            gl_FragColor = vec4(vC, smoothstep(1.0, 0.15, d));
          }`,
      }),
    [],
  );
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );
  useFrame(() => {
    material.uniforms.uDpr.value = dpr;
    material.uniforms.uTime.value = rt.time;
    material.uniforms.uLevel.value = tuning().balance.stars;
  });
  return (
    <points
      geometry={geometry}
      material={material}
      renderOrder={-3}
      frustumCulled={false}
    />
  );
}

const VIRGO = Object.values(VIRGO_STARS);
const isVirgoStar = (ra: number, dec: number) =>
  VIRGO.some(
    (v) =>
      Math.abs(v.dec - dec) < 0.005 &&
      Math.abs(((v.ra - ra + 540) % 360) - 180) < 0.005,
  );

const VIRGO_VERTEX = /* glsl */ `
  attribute vec2 aSky; // offset from the anchor on the tangent plane: east, north
  uniform vec3 uA, uE, uN;
  uniform float uK, uRadius;
  ${shadeGLSL}
  vec4 virgoPosition() {
    vec3 dir = normalize(uA + uK * (aSky.x * uE + aSky.y * uN));
    return projectionMatrix * modelViewMatrix * vec4(dir * uRadius, 1.0);
  }
`;

/**
 * Virgo's figure and its stars. Each point is kept as an offset on the sky's tangent plane at the
 * anchor, so the whole figure can shrink about the anchor until it fits a narrow screen.
 */
function Virgo() {
  const { ra, dec } = useTuning((t) => t.sky);
  const dpr = useThree((s) => s.viewport.dpr);

  const { lines, dots, basis, extent } = useMemo(() => {
    const a = direction(ra, dec);
    // East and north at the anchor: the directions of growing RA and declination.
    const e = norm(sub(direction(ra + 0.01, dec), a));
    const n = norm(sub(direction(ra, dec + 0.01), a));
    const flat = (star: { ra: number; dec: number }) => {
      const v = direction(star.ra, star.dec);
      const d = dot(v, a);
      return [dot(v, e) / d, dot(v, n) / d] as const;
    };
    const lines = new BufferGeometry();
    const sky = VIRGO_LINES.flatMap(([p, q]) => [
      ...flat(VIRGO_STARS[p]),
      ...flat(VIRGO_STARS[q]),
    ]);
    lines.setAttribute("aSky", new BufferAttribute(new Float32Array(sky), 2));
    lines.setAttribute(
      "position",
      new BufferAttribute(new Float32Array((sky.length / 2) * 3), 3),
    );
    const dots = new BufferGeometry();
    dots.setAttribute(
      "aSky",
      new BufferAttribute(new Float32Array(VIRGO.flatMap((v) => flat(v))), 2),
    );
    // Brightness, compressed so the faint ones still show; Spica, at magnitude 1, is 1.
    dots.setAttribute(
      "aBright",
      new BufferAttribute(
        new Float32Array(VIRGO.map((v) => 10 ** (-0.2 * (v.mag - 1)))),
        1,
      ),
    );
    dots.setAttribute(
      "position",
      new BufferAttribute(new Float32Array(VIRGO.length * 3), 3),
    );
    const points = VIRGO.map(flat);
    const extent = {
      x: Math.max(...points.map(([x]) => Math.abs(x))),
      top: Math.max(...points.map(([, y]) => y)),
    };
    return { lines, dots, basis: { a, e, n }, extent };
  }, [ra, dec]);
  useEffect(
    () => () => {
      lines.dispose();
      dots.dispose();
    },
    [lines, dots],
  );

  const uniforms = useMemo(
    () => ({
      ...shade,
      uA: { value: new Vector3() },
      uE: { value: new Vector3() },
      uN: { value: new Vector3() },
      uK: { value: 1 },
      uRadius: { value: RADIUS * 0.94 },
      uLevel: { value: 0 },
      uDpr: { value: 1 },
      uTime: { value: 0 },
    }),
    [],
  );
  const lineMaterial = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending,
        uniforms: { ...uniforms, uColor: { value: new Color(palette.halo) } },
        vertexShader: /* glsl */ `
          ${VIRGO_VERTEX}
          varying vec4 vClip;
          void main() {
            vClip = virgoPosition();
            gl_Position = vClip;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uLevel;
          uniform vec3 uColor;
          varying vec4 vClip;
          ${shadeGLSL}
          void main() {
            gl_FragColor = vec4(uColor, uLevel * treeShade(vClip));
          }`,
      }),
    [uniforms],
  );
  // Both materials share these uniform objects, so setting them once sets both.
  // Each star a soft glowing dot on the figure; Spica, the brightest, with a wide halo.
  const dotMaterial = useMemo(
    () =>
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending,
        uniforms: { ...uniforms, uColor: { value: new Color(palette.halo) } },
        vertexShader: /* glsl */ `
          ${VIRGO_VERTEX}
          attribute float aBright;
          uniform float uDpr, uLevel, uTime;
          varying float vBright, vLight;
          void main() {
            gl_Position = virgoPosition();
            float tw = 1.0 + 0.1 * sin(uTime * 1.3 + aBright * 40.0);
            vBright = aBright;
            vLight = uLevel * tw * treeShade(gl_Position);
            gl_PointSize = (6.0 + 14.0 * aBright) * uDpr;
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 uColor;
          varying float vBright, vLight;
          void main() {
            float d = length(gl_PointCoord - 0.5) * 2.0;
            // A crisp bright core and a soft halo, both stronger the brighter the star.
            float r = mix(0.3, 0.2, vBright);
            float core = 1.0 - smoothstep(r * 0.5, r, d);
            float halo = exp(-d * d * 7.0) * (0.12 + 0.3 * vBright);
            float a = (core * (0.45 + 0.35 * vBright) + halo) * (1.0 - smoothstep(0.85, 1.0, d));
            vec3 c = mix(uColor, vec3(1.0), core * 0.5);
            gl_FragColor = vec4(c * vLight, a);
          }`,
      }),
    [uniforms],
  );
  useEffect(
    () => () => {
      lineMaterial.dispose();
      dotMaterial.dispose();
    },
    [lineMaterial, dotMaterial],
  );

  useFrame(({ camera, size }) => {
    const u = uniforms;
    u.uA.value.set(...basis.a);
    u.uE.value.set(...basis.e);
    u.uN.value.set(...basis.n);
    // Shrink about the anchor until the figure fits across the screen, and under its top edge.
    const tanV = Math.tan(((camera as PerspectiveCamera).fov * Math.PI) / 360);
    const tanH = tanV * (size.width / size.height);
    const lift = Math.tan(tuning().sky.lift * RAD);
    const across = (0.9 * tanH) / extent.x;
    const below = (0.9 * tanV - lift) / extent.top;
    u.uK.value = Math.min(1, across, Math.max(0.3, below));
    u.uLevel.value = tuning().balance.virgoLines;
    u.uDpr.value = dpr;
    u.uTime.value = rt.time;
  });

  return (
    <>
      <lineSegments
        geometry={lines}
        material={lineMaterial}
        renderOrder={-3}
        frustumCulled={false}
      />
      <points
        geometry={dots}
        material={dotMaterial}
        renderOrder={-3}
        frustumCulled={false}
      />
    </>
  );
}

type V3 = [number, number, number];
const sub = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const dot = (p: V3, q: V3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const norm = (p: V3): V3 => {
  const l = Math.hypot(...p);
  return [p[0] / l, p[1] / l, p[2] / l];
};
