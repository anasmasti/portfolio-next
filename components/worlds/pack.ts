import {
  ExternalTexture,
  LinearSRGBColorSpace,
  Texture,
  type WebGLRenderer,
} from "three";

/**
 * A baked picture of 4096 by 4096 takes 85 megabytes on the graphics card, and
 * a world has ten of them. Here the card itself squeezes each one into BC7,
 * which it reads as fast and which takes a quarter. Files stay small WebP.
 */
const vertexShader = `#version 300 es
void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0., 1.); }`;

/** Four by four texels: two colours on a line, and sixteen steps between. */
const fragmentShader = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uMap; uniform int uLevel; out uvec4 block;
void main() {
  ivec2 from = ivec2(gl_FragCoord.xy) * 4; vec3 c[16], mean = vec3(0.);
  for (int i = 0; i < 16; i++) { c[i] = texelFetch(uMap, from + ivec2(i & 3, i >> 2), uLevel).rgb; mean += c[i] / 16.; }
  vec3 low = vec3(1.), high = vec3(0.); mat3 spread = mat3(0.);
  for (int i = 0; i < 16; i++) { vec3 d = c[i] - mean; spread += outerProduct(d, d); low = min(low, c[i]); high = max(high, c[i]); }
  // The direction in which this block changes most.
  vec3 way = high - low + 1e-5;
  for (int i = 0; i < 5; i++) { way = spread * way; way /= max(1e-9, max(abs(way.x), max(abs(way.y), abs(way.z)))); }
  way = dot(way, way) > 1e-6 ? normalize(way) : vec3(.57735);
  float near = 1e3, far = -1e3;
  for (int i = 0; i < 16; i++) { float t = dot(c[i] - mean, way); near = min(near, t); far = max(far, t); }
  // Seven bits and a shared last one, which is always set.
  uvec3 a = uvec3(clamp(round((mean + way * near) * 127.5 - .5), 0., 127.)), b = uvec3(clamp(round((mean + way * far) * 127.5 - .5), 0., 127.));
  vec3 start = (vec3(a) * 2. + 1.) / 255., line = (vec3(b) * 2. + 1.) / 255. - start; float long = max(1e-9, dot(line, line));
  uint step[16];
  for (int i = 0; i < 16; i++) step[i] = uint(clamp(round(dot(c[i] - start, line) / long * 15.), 0., 15.));
  // The first step may only use three bits: turn the line round if it needs four.
  if (step[0] > 7u) { uvec3 k = a; a = b; b = k; for (int i = 0; i < 16; i++) step[i] = 15u - step[i]; }
  block.x = 64u | a.r << 7 | b.r << 14 | a.g << 21 | b.g << 28;
  block.y = b.g >> 4 | a.b << 3 | b.b << 10 | 127u << 17 | 127u << 24 | 1u << 31;
  block.z = 1u | step[0] << 1; block.w = 0u;
  for (int i = 1; i < 8; i++) block.z |= step[i] << (i * 4);
  for (int i = 8; i < 16; i++) block.w |= step[i] << ((i - 8) * 4);
}`;

type Kit = {
  program: WebGLProgram;
  map: WebGLUniformLocation | null;
  level: WebGLUniformLocation | null;
  format: number;
  anisotropy: number;
};
const kits = new WeakMap<WebGL2RenderingContext, Kit | null>();

function prepare(gl: WebGL2RenderingContext) {
  const bptc = gl.getExtension("EXT_texture_compression_bptc");
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertexShader],
    [gl.FRAGMENT_SHADER, fragmentShader],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  if (bptc) gl.linkProgram(program);
  if (!bptc || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return {
    program,
    map: gl.getUniformLocation(program, "uMap"),
    level: gl.getUniformLocation(program, "uLevel"),
    format: bptc.COMPRESSED_RGBA_BPTC_UNORM_EXT,
    anisotropy:
      gl.getExtension("EXT_texture_filter_anisotropic")
        ?.TEXTURE_MAX_ANISOTROPY_EXT ?? 0,
  };
}

const nextFrame = () => new Promise(requestAnimationFrame);

/** Rows that reach the card in one frame, so a large picture never stalls it. */
const strip = 512;

/**
 * Uploads a picture in strips and keeps only its squeezed copy. Phones and old
 * cards without BC7 simply get the picture as it is.
 */
export async function pack(
  renderer: WebGLRenderer,
  picture: ImageBitmap,
  sharp: number
): Promise<Texture> {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!kits.has(gl)) kits.set(gl, prepare(gl));
  const kit = kits.get(gl);
  const { width, height } = picture;
  const levels = Math.log2(Math.min(width, height)) - 1;
  if (!kit || levels < 1 || levels % 1) {
    const plain = new Texture(picture);
    plain.needsUpdate = true;
    plain.colorSpace = LinearSRGBColorSpace;
    plain.flipY = false;
    plain.anisotropy = sharp;
    renderer.initTexture(plain);
    return plain;
  }

  const source = gl.createTexture();
  for (let row = 0; row < height; row += strip) {
    await nextFrame();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, source);
    if (!row)
      gl.texStorage2D(gl.TEXTURE_2D, levels + 2, gl.RGBA8, width, height);
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, row);
    gl.texSubImage2D(
      gl.TEXTURE_2D,
      0,
      0,
      row,
      width,
      Math.min(strip, height - row),
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      picture
    );
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    renderer.resetState();
  }
  await nextFrame();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, source);
  gl.generateMipmap(gl.TEXTURE_2D);

  const small = gl.createTexture();
  const blocks = gl.createTexture();
  const buffer = gl.createBuffer();
  const frame = gl.createFramebuffer();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, blocks);
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32UI, width / 4, height / 4);
  gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
  gl.framebufferTexture2D(
    gl.FRAMEBUFFER,
    gl.COLOR_ATTACHMENT0,
    gl.TEXTURE_2D,
    blocks,
    0
  );
  gl.bindTexture(gl.TEXTURE_2D, small);
  gl.texStorage2D(gl.TEXTURE_2D, levels, kit.format, width, height);
  const set = (name: number, value: number) =>
    gl.texParameteri(gl.TEXTURE_2D, name, value);
  set(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  set(gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  set(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  set(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (kit.anisotropy) set(kit.anisotropy, sharp);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
  gl.bufferData(gl.PIXEL_PACK_BUFFER, width * height, gl.STREAM_COPY);
  gl.bindVertexArray(null);
  gl.useProgram(kit.program);
  gl.uniform1i(kit.map, 0);
  for (const off of [
    gl.BLEND,
    gl.DEPTH_TEST,
    gl.CULL_FACE,
    gl.SCISSOR_TEST,
    gl.STENCIL_TEST,
  ])
    gl.disable(off);
  gl.colorMask(true, true, true, true);
  for (let level = 0; level < levels; level++) {
    const w = width >> level;
    const h = height >> level;
    gl.bindTexture(gl.TEXTURE_2D, source);
    gl.uniform1i(kit.level, level);
    gl.viewport(0, 0, w / 4, h / 4);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
    gl.readPixels(0, 0, w / 4, h / 4, gl.RGBA_INTEGER, gl.UNSIGNED_INT, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    // From one place on the card to another, without passing the processor.
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, buffer);
    gl.bindTexture(gl.TEXTURE_2D, small);
    gl.compressedTexSubImage2D(
      gl.TEXTURE_2D,
      level,
      0,
      0,
      w,
      h,
      kit.format,
      w * h,
      0
    );
    gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER, null);
  }
  gl.deleteFramebuffer(frame);
  gl.deleteTexture(blocks);
  gl.deleteBuffer(buffer);
  gl.deleteTexture(source);
  renderer.resetState();
  const packed = new ExternalTexture(small);
  packed.addEventListener("dispose", () => gl.deleteTexture(small));
  return packed;
}

let queue: Promise<unknown> = Promise.resolve();
/** One heavy thing after another, so they never share a frame. */
export const queued = (work: () => void | Promise<void>) =>
  (queue = queue.then(nextFrame).then(work).catch(console.error));
/** Resolves once everything that was asked for so far is on the card. */
export const allQueued = () => queue;
