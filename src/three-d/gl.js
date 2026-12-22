// A small WebGL2 layer: matrices, meshes made by code, instanced batches and render targets.
export const mul = (a, b) => { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3]; return r; };
export const perspective = (fov, aspect, near, far) => { const f = 1 / Math.tan(fov / 2), d = near - far; return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / d, -1, 0, 0, (2 * far * near) / d, 0]); };
export const ortho = (s, near, far) => new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (far - near), 0, 0, 0, -(far + near) / (far - near), 1]);
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export function lookAt(eye, at, up = [0, 1, 0]) {
  const z = unit(sub(eye, at)), x = unit(cross(up, z)), y = cross(z, x);
  return { m: new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1]), right: x, up: y };
}

// Meshes are rings stacked along a profile of [height, radius]. Each one fits a 1 x 1 x 1 space.
function rings(profile, ring, smooth = false) {
  const out = [], n = ring.length, at = ([y, r], i) => [ring[i % n][0] * r, y, ring[i % n][1] * r];
  const face = (a, b, c, na, nb, nc) => { out.push(...a, ...na, ...b, ...nb, ...c, ...nc); };
  const flat = (a, b, c, out3) => { let k = cross(sub(b, a), sub(c, a)); if (Math.hypot(...k) < 1e-9) return; k = unit(k); if (dot(k, out3) < 0) k = k.map((v) => -v); face(a, b, c, k, k, k); };
  for (let s = 0; s < profile.length - 1; s++) for (let i = 0; i < n; i++) {
    const a = at(profile[s], i), b = at(profile[s], i + 1), c = at(profile[s + 1], i + 1), d = at(profile[s + 1], i);
    if (smooth) {
      const slope = profile[s][1] - profile[s + 1][1], up = smooth === 'ball' ? null : slope / (profile[s + 1][0] - profile[s][0] || 1);
      const nn = (v) => unit(up === null ? v : [v[0] || ring[i][0], up * 0.5, v[2] || ring[i][1]]);
      face(a, b, c, nn(a), nn(b), nn(c)); face(a, c, d, nn(a), nn(c), nn(d));
    } else { const away = [ring[i][0] + ring[(i + 1) % n][0], 0.02, ring[i][1] + ring[(i + 1) % n][1]]; flat(a, b, c, away); flat(a, c, d, away); }
  }
  for (const [end, y] of [[profile[0], -1], [profile.at(-1), 1]]) if (end[1] > 0) for (let i = 1; i < n - 1; i++) face(at(end, 0), at(end, i), at(end, i + 1), [0, y, 0], [0, y, 0], [0, y, 0]);
  return out;
}
const circle = (n, bump = 0) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, r = 0.5 * (1 - bump * ((i * 7) % 5) / 5); return [Math.cos(a) * r, Math.sin(a) * r]; });
// A rounded square with uneven edges, so rocks fill the block that you can actually hit.
const boulder = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2 + 0.2, k = 0.5 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.75 * (0.92 + ((i * 5) % 4) * 0.027); return [Math.cos(a) * k, Math.sin(a) * k]; });
const square = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]];
const plate = [[-0.5, -0.32], [-0.42, -0.5], [0.4, -0.5], [0.5, -0.3], [0.5, 0.3], [0.4, 0.5], [-0.42, 0.5], [-0.5, 0.32]];
const spin = (v) => { const o = []; for (let i = 0; i < v.length; i += 3) o.push(v[i], v[i + 2], v[i + 1]); return o; };
function leaf() { // a drooping palm leaf
  const o = [], line = [[0, 0, 0.03], [0.3, 0.12, 0.13], [0.65, 0.05, 0.12], [1, -0.28, 0.01]];
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const [x, y, w] = line[i], [X, Y, W] = line[i + 1], n = unit([-(Y - y), X - x, s * 0.35]); for (const v of [[x, y, 0], [X, Y, 0], [X, Y - 0.04, s * W], [x, y, 0], [X, Y - 0.04, s * W], [x, y - 0.04, s * w]]) o.push(...v, ...n); }
  return o;
}
export const MESHES = {
  cab: rings([[0, 1], [1, 0.74]], square), roof: rings([[0, 1], [1, 0.12]], square),
  body: rings([[0, 0.9], [0.2, 1], [0.62, 1], [1, 0.86]], plate), tube: rings([[0, 1], [1, 1]], circle(14), true),
  wheel: spin(rings([[-0.5, 0.9], [-0.35, 1], [0.35, 1], [0.5, 0.9]], circle(14), true)), cone: rings([[0, 1], [1, 0]], circle(9)),
  ball: rings(Array.from({ length: 8 }, (_, i) => { const a = (i / 7) * Math.PI; return [-0.5 * Math.cos(a), Math.sin(a)]; }), circle(12), 'ball'),
  mesa: rings([[0, 1], [0.3, 0.95], [0.34, 0.86], [0.62, 0.82], [0.66, 0.71], [0.96, 0.66], [1, 0.6]], boulder),
  peak: rings([[0, 1], [0.22, 0.86], [0.5, 0.5], [0.78, 0.23], [1, 0.02]], boulder), leaf: leaf(),
  box: rings([[0, 1], [1, 1]], square), // last, because the ground is a box and hidden ground is not worth shading
};
const FLOATS = 13, SPRITE = 11;

export function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const hdr = Boolean(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  gl.getExtension('OES_texture_float_linear');

  function program(vs, fs) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const { name } = gl.getActiveUniform(p, i); u[name.replace('[0]', '')] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  const meshes = Object.fromEntries(Object.entries(MESHES).map(([name, v]) => { const buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); return [name, { buffer, count: v.length / 6 }]; }));

  // A batch collects instances per mesh, uploads them once and draws each mesh with one call.
  function batch(usage) {
    const sets = {};
    for (const name of Object.keys(meshes)) {
      const vao = gl.createVertexArray(), buffer = gl.createBuffer(); gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, meshes[name].buffer); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 24, i * 12); }
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer); [[3, 0], [3, 3], [2, 6], [3, 8], [2, 11]].forEach(([size, at], k) => { gl.enableVertexAttribArray(k + 2); gl.vertexAttribPointer(k + 2, size, gl.FLOAT, false, FLOATS * 4, at * 4); gl.vertexAttribDivisor(k + 2, 1); });
      sets[name] = { vao, buffer, data: [], count: 0 };
    }
    return {
      clear() { for (const s of Object.values(sets)) s.data.length = 0; },
      add(mesh, x, y, z, sx, sy, sz, angle, color, material, seed = 0) { sets[mesh].data.push(x, y, z, sx, sy, sz, Math.cos(angle), Math.sin(angle), color[0], color[1], color[2], material, seed); },
      upload() { for (const s of Object.values(sets)) { s.count = s.data.length / FLOATS; if (s.count) { gl.bindBuffer(gl.ARRAY_BUFFER, s.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(s.data), usage); } } },
      draw() { for (const [name, s] of Object.entries(sets)) if (s.count) { gl.bindVertexArray(s.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, meshes[name].count, s.count); } },
    };
  }

  function sprites() {
    const vao = gl.createVertexArray(), quad = gl.createBuffer(), buffer = gl.createBuffer(); gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer); [[3, 0], [3, 3], [4, 6], [1, 10]].forEach(([size, at], k) => { gl.enableVertexAttribArray(k + 1); gl.vertexAttribPointer(k + 1, size, gl.FLOAT, false, SPRITE * 4, at * 4); gl.vertexAttribDivisor(k + 1, 1); });
    return { draw(data) { if (!data.length) return; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STREAM_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, data.length / SPRITE); } };
  }

  function texture(w, h, format, filter = gl.LINEAR) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return t;
  }
  const colour = hdr ? gl.RGBA16F : gl.RGBA8;
  function target(w, h) { const tex = texture(w, h, colour), fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { tex, fbo, w, h, free() { gl.deleteTexture(tex); gl.deleteFramebuffer(fbo); } }; }
  function scene(w, h, samples) {
    const allowed = gl.getInternalformatParameter(gl.RENDERBUFFER, colour, gl.SAMPLES), n = Math.min(samples, allowed?.[0] ?? 0), fbo = gl.createFramebuffer(), a = gl.createRenderbuffer(), d = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, a); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, colour, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, a); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, d);
    return { fbo, free() { gl.deleteRenderbuffer(a); gl.deleteRenderbuffer(d); gl.deleteFramebuffer(fbo); } };
  }
  function shadowMap(size) {
    const tex = texture(size, size, gl.DEPTH_COMPONENT24, gl.LINEAR), fbo = gl.createFramebuffer(); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, tex, 0); gl.drawBuffers([gl.NONE]); return { tex, fbo, size };
  }
  function picture(source) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source); gl.generateMipmap(gl.TEXTURE_2D); return t; }
  function randomPicture() { const t = gl.createTexture(), data = new Uint8Array(65536).map(() => Math.random() * 256); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 256, 256, 0, gl.RED, gl.UNSIGNED_BYTE, data); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR); return t; }
  return { gl, randomPicture, program, batch, sprites, target, scene, shadowMap, picture, empty: gl.createVertexArray() };
}
