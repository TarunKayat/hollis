import { Color, MeshPhysicalMaterial, Vector2 } from 'three';

/** Hollis's face: phosphor shapes drawn in the glass shader, under real reflections. */
export function createScreen() {
  const uniforms = {
    uTime: { value: 0 },
    /** 0 off, 1 fully warmed up */
    uOn: { value: 0 },
    /** eyelids: 1 open, 0 shut */
    uOpen: { value: 1 },
    /** 0 pills, 1 smiling arcs */
    uSmile: { value: 0 },
    uGaze: { value: new Vector2() },
    uTalk: { value: 0 },
    uThink: { value: 0 },
    uTilt: { value: 0 },
    uGlitch: { value: 0 },
    uInk: { value: new Color('#ffb35c') },
  };
  const material = new MeshPhysicalMaterial({ color: '#060807', roughness: 0.13, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 0.9 });
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vScreen;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvScreen = uv * 2. - 1.;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec2 vScreen;
        uniform float uTime, uOn, uOpen, uSmile, uTalk, uThink, uTilt, uGlitch;
        uniform vec2 uGaze; uniform vec3 uInk;
        float hs(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
        float pill(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
        float face(vec2 p) {
          float c = cos(uTilt), s = sin(uTilt);
          p = mat2(c, -s, s, c) * p;
          vec2 g = p - uGaze * vec2(.3, .24) - vec2(0., .1);
          float d = 9.;
          for (int i = 0; i < 2; i++) {
            float side = i == 0 ? -1. : 1.;
            // The nearer eye grows a touch as he looks across, which reads as depth.
            float grow = 1. + side * uGaze.x * .14;
            vec2 e = (g - vec2(side * .3, 0.)) / grow;
            float bounce = uThink * .16 * sin(uTime * 7. + side * 1.4);
            float h = mix(.035, .235, uOpen) * mix(1., .4, uThink);
            float open = pill(e - vec2(0., bounce), vec2(.105, max(h, .035)), min(.105, max(h, .035)));
            vec2 a = e + vec2(0., .1);
            float arc = max(abs(length(a) - .17) - .042, -a.y);
            d = min(d, mix(open, arc, uSmile));
          }
          // Mouth: a voltage trace that only exists while he speaks.
          float wave = uTalk * .11 * sin(p.x * 21. + uTime * 23.) * sin(p.x * 8. - uTime * 11.);
          vec2 m = g + vec2(0., .47 + wave);
          float mouth = max(abs(m.y) - .017, abs(m.x) - .27);
          if (uTalk > .02) d = min(d, mouth);
          return d;
        }`)
      .replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
        {
          vec2 p = vScreen;
          p.x += uGlitch * .16 * (hs(vec2(floor(p.y * 17.), floor(uTime * 24.))) - .5);
          p *= 1. + .1 * dot(p, p);
          // Warming up: a bright line opens into a picture.
          float open = smoothstep(.25, 1., uOn);
          float gate = 1. - smoothstep(open * 1.15, open * 1.15 + .06, abs(p.y));
          float d = face(p);
          float aa = fwidth(d) * 1.2;
          float core = 1. - smoothstep(-aa, aa + .012, d);
          float halo = exp(-max(d, 0.) * 8.5) * .34 + exp(-max(d, 0.) * 2.4) * .06;
          float line = .8 + .2 * sin(p.y * 330.);
          float noiseV = .93 + .07 * hs(floor(p * 170.) + floor(uTime * 20.));
          float sweep = .02 * smoothstep(.12, 0., abs(fract(p.y * .5 - uTime * .11) - .5));
          vec3 col = uInk * (core * 2.6 + halo) * line * noiseV + vec3(1., .8, .55) * core * .35;
          col += uInk * (.022 + sweep) * line;
          col *= gate * smoothstep(0., .5, uOn);
          float strike = smoothstep(.02, .22, uOn) * (1. - smoothstep(.3, .75, uOn));
          col += vec3(1., .85, .65) * strike * exp(-abs(p.y) * 70.) * smoothstep(1., .2, abs(p.x)) * 3.;
          col *= smoothstep(1.02, .72, length(vScreen));
          totalEmissiveRadiance += col;
        }`)
      .replace(/smoothstep\(1\., \.2, abs\(p\.x\)\)/, '(1. - smoothstep(.2, 1., abs(p.x)))')
      .replace('smoothstep(1.02, .72, length(vScreen))', '(1. - smoothstep(.72, 1.02, length(vScreen)))')
      .replace('smoothstep(.12, 0., abs(fract', '(1. - smoothstep(0., .12, abs(fract').replace("uTime * .11) - .5));", "uTime * .11) - .5)));");
  };
  return { material, uniforms };
}
export type Screen = ReturnType<typeof createScreen>;
