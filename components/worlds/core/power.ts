import { isLimitedDevice } from "../../galaxy/device-performance";

/** Graphics that live inside the processor or a phone, and the old small cards. */
const small =
  /swiftshader|llvmpipe|basic render|intel|mali|adreno|powervr|videocore|radeon\(tm\) graphics|radeon (hd|r[2-7]|vega \d+) |geforce (gt |mx|[4-9]\d{2}m?\b)/i;
let weak: boolean | undefined;

/**
 * Whether to draw the light version: fewer steps, smaller pictures, no film.
 * Asks for the name of the graphics card once, because an old i5 with eight
 * gigabytes says nothing else that gives it away.
 */
export function isWeak() {
  if (weak !== undefined) return weak;
  weak = isLimitedDevice();
  if (weak) return weak;
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return (weak = true);
  const names = gl.getExtension("WEBGL_debug_renderer_info");
  const name = String(
    gl.getParameter(names ? names.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
  );
  // The Arc cards are the one Intel family that is not small.
  weak =
    (small.test(name) && !/\barc\b/i.test(name)) ||
    (/apple gpu/i.test(name) && matchMedia("(pointer: coarse)").matches);
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return weak;
}
