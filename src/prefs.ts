const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export const prefs = {
  reduced: reduced.matches,
  mobile: matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 600,
  webgl: canUseWebGL(),
};
reduced.addEventListener('change', (e) => (prefs.reduced = e.matches));

function canUseWebGL() {
  // ?static previews the fallback on a machine that does have WebGL.
  if (new URLSearchParams(location.search).has('static')) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
