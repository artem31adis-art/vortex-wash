import { field, lens, vertex } from './ribbon-shaders.js';

function program(gl, fragmentSource, names) {
  const shaders = [];
  const handle = gl.createProgram();
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragmentSource]]) {
      const shader = gl.createShader(type);
      shaders.push(shader);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(handle, shader);
    }
    gl.linkProgram(handle);
    if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(handle));
    const uniforms = Object.fromEntries(names.map(name => [name, gl.getUniformLocation(handle, 'u_' + name)]));
    return { handle, uniforms };
  } catch (error) {
    gl.deleteProgram(handle);
    throw error;
  } finally {
    shaders.forEach(shader => gl.deleteShader(shader));
  }
}

function createRenderer(gl, canvas, lowPower) {
  const common = ['buffer', 'size', 'pointer', 'presence', 'core'];
  const ribbons = program(gl, field(lowPower ? 11 : 22), [...common, 'drag', 'time', 'ground', 'metal']);
  let glass;
  try {
    glass = program(gl, lens, [...common, 'field', 'glass[0]', 'radius[0]']);
  } catch (error) {
    gl.deleteProgram(ribbons.handle);
    throw error;
  }
  const light = gl.createTexture();
  const target = gl.createFramebuffer();
  const palette = getComputedStyle(document.documentElement);
  const rgb = name => palette.getPropertyValue(name).trim().slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255);
  const core = rgb('--ribbon');
  const ground = rgb('--bg');
  const metal = rgb('--ribbon-metal');
  let fieldWidth;
  let fieldHeight;

  gl.bindTexture(gl.TEXTURE_2D, light);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, target);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, light, 0);

  function resize(width, height) {
    const scale = Math.min(lowPower ? .48 : .56, (lowPower ? 420 : 1080) / width, 740 / height);
    const nextWidth = Math.max(1, Math.round(width * scale));
    const nextHeight = Math.max(1, Math.round(height * scale));
    if (canvas.width === nextWidth && canvas.height === nextHeight && fieldWidth) return;
    canvas.width = nextWidth;
    canvas.height = nextHeight;
    fieldWidth = Math.max(1, Math.ceil(nextWidth / 2));
    fieldHeight = Math.max(1, Math.ceil(nextHeight / 2));
    gl.bindTexture(gl.TEXTURE_2D, light);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, fieldWidth, fieldHeight, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  }

  function pass(stage, framebuffer, width, height, area, pointer) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.viewport(0, 0, width, height);
    gl.useProgram(stage.handle);
    const u = stage.uniforms;
    gl.uniform2f(u.buffer, width, height);
    gl.uniform2f(u.size, area.width, area.height);
    gl.uniform2f(u.pointer, pointer.x, pointer.y);
    gl.uniform1f(u.presence, pointer.presence);
    gl.uniform3fv(u.core, core);
    return u;
  }

  return {
    draw(area, phase, pointer, bounds, radii) {
      resize(area.width, area.height);
      let u = pass(ribbons, target, fieldWidth, fieldHeight, area, pointer);
      gl.uniform2f(u.drag, pointer.dragX, pointer.dragY);
      gl.uniform1f(u.time, phase);
      gl.uniform3fv(u.ground, ground);
      gl.uniform3fv(u.metal, metal);
      gl.drawArrays(gl.TRIANGLES, 0, 3);

      u = pass(glass, null, canvas.width, canvas.height, area, pointer);
      gl.bindTexture(gl.TEXTURE_2D, light);
      gl.uniform1i(u.field, 0);
      gl.uniform4fv(u['glass[0]'], bounds);
      gl.uniform1fv(u['radius[0]'], radii);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    dispose() {
      gl.deleteTexture(light);
      gl.deleteFramebuffer(target);
      gl.deleteProgram(ribbons.handle);
      gl.deleteProgram(glass.handle);
    },
  };
}

export function initRibbon(root, { fine, compact }) {
  const canvas = root.querySelector('[data-ribbon]');
  const layer = canvas.parentElement;
  const panes = [...root.querySelectorAll('[data-glass]')];
  const bounds = new Float32Array(16);
  const radii = Float32Array.from(panes, pane => parseFloat(getComputedStyle(pane).borderTopLeftRadius));
  const controller = new AbortController();
  const options = { signal: controller.signal, passive: true };
  const lowPower = compact || !fine;
  const interval = 1000 / 60;
  const pointer = { x: 0, y: 0, dragX: 0, dragY: 0, presence: 0 };
  let pointerEvent;
  let visible = false;
  let contextLost = false;
  let renderer;
  let attempted = false;
  let frame = 0;
  let previous = 0;
  let nextFrame = 0;
  let phase = 0;

  function measurePanes(area) {
    bounds.fill(0);
    for (const [index, pane] of panes.entries()) {
      const box = pane.getBoundingClientRect();
      if (box.bottom < area.top || box.top > area.bottom || box.width === 0) continue;
      const offset = index * 4;
      bounds[offset] = box.left - area.left + box.width / 2;
      bounds[offset + 1] = box.top - area.top + box.height / 2;
      bounds[offset + 2] = box.width / 2;
      bounds[offset + 3] = box.height / 2;
    }
  }

  function render(now) {
    frame = requestAnimationFrame(render);
    if (now < nextFrame - 1) return;
    nextFrame = Math.max(nextFrame + interval, now - 1);
    const delta = previous ? Math.min(now - previous, 75) : interval;
    previous = now;
    phase += delta / 1000;

    const area = canvas.getBoundingClientRect();
    if (!area.width || !area.height) return;
    const event = pointerEvent;
    const inside = event && event.clientY >= area.top && event.clientY <= area.bottom;
    const inertia = 1 - Math.exp(-delta / 205);
    if (inside) {
      const dx = event.clientX - area.left - pointer.x;
      const dy = event.clientY - area.top - pointer.y;
      pointer.x += dx * inertia;
      pointer.y += dy * inertia;
      pointer.dragX += (Math.max(-120, Math.min(120, dx * .8)) - pointer.dragX) * inertia;
      pointer.dragY += (Math.max(-100, Math.min(100, dy * .8)) - pointer.dragY) * inertia;
    } else {
      pointer.dragX *= 1 - inertia;
      pointer.dragY *= 1 - inertia;
    }
    pointer.presence += ((inside ? 1 : 0) - pointer.presence) * inertia;
    measurePanes(area);
    renderer.draw(area, phase, pointer, bounds, radii);
    if (!layer.hasAttribute('data-live')) layer.dataset.live = '';
  }

  function sync() {
    cancelAnimationFrame(frame);
    previous = 0;
    nextFrame = 0;
    if (!visible || document.hidden || contextLost) return;
    if (!attempted) {
      attempted = true;
      try {
        const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
        if (gl) renderer = createRenderer(gl, canvas, lowPower);
      } catch {
        // The static background remains available if the GPU cannot initialize.
      }
    }
    if (renderer) frame = requestAnimationFrame(render);
  }

  if (fine) {
    window.addEventListener('pointermove', event => { if (event.pointerType !== 'touch') pointerEvent = event; }, options);
    document.documentElement.addEventListener('pointerleave', () => { pointerEvent = undefined; }, options);
    window.addEventListener('blur', () => { pointerEvent = undefined; }, options);
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    contextLost = true;
    renderer = undefined;
    delete layer.dataset.live;
    sync();
  }, options);
  canvas.addEventListener('webglcontextrestored', () => { contextLost = false; attempted = false; sync(); }, options);
  document.addEventListener('visibilitychange', sync, options);
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, {
    rootMargin: '0px 0px -48px',
  });
  observer.observe(root);

  return () => {
    observer.disconnect();
    controller.abort();
    cancelAnimationFrame(frame);
    renderer?.dispose();
    delete layer.dataset.live;
  };
}
