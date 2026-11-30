/**
 * 路线流光特效层（WebGL）。
 *
 * 高德负责底图与矢量覆盖物，本层只叠加「会动的光」：
 *  - 当前事件线路上的柔和同色光晕；
 *  - 一段从线头向前循环游走的金色拖尾（参考 deck.gl TripsLayer 的 trailLength）；
 *  - 几个沿线漂移的小光点，让暂停时也有行进方向。
 *
 * 全部画在一张全屏 canvas 上，使用点精灵 + 普通 alpha 混合。
 * 点精灵在 GPU 上完成圆形衰减，CPU 只负责把当前线路投影到屏幕并生成粒子。
 * 不改交互、不接管点击，canvas 固定 `pointer-events: none`。
 */
import { wgs84ToGcj02 } from '@atlas/shared';

export interface EffectRoute {
  /** WGS84 折线，已按时间截断到当前进度 */
  path: [number, number][];
  /** 十六进制颜色，通常取实体色 */
  color: string;
}

interface ProjectedPath {
  points: [number, number][];
  distances: number[];
  total: number;
}

const FLOW_CYCLE_MS = 2800;
const MAX_PATH_POINTS = 600;

const VERTEX_SHADER = `
attribute vec2 aPosition;
attribute float aSize;
attribute vec4 aColor;
uniform vec2 uResolution;
uniform float uDpr;
varying vec4 vColor;

void main() {
  vec2 clip = (aPosition / uResolution) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  gl_PointSize = aSize * uDpr;
  vColor = aColor;
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
varying vec4 vColor;

void main() {
  vec2 offset = gl_PointCoord - vec2(0.5);
  float distanceToCenter = length(offset);
  float alpha = smoothstep(0.5, 0.0, distanceToCenter);
  alpha = pow(alpha, 1.8);
  gl_FragColor = vec4(vColor.rgb, vColor.a * alpha);
}
`;

function parseColor(value: string): [number, number, number] {
  const hex = value.trim().replace('#', '');
  if (hex.length === 3) {
    return [
      parseInt(hex[0]! + hex[0]!, 16),
      parseInt(hex[1]! + hex[1]!, 16),
      parseInt(hex[2]! + hex[2]!, 16),
    ];
  }
  if (hex.length >= 6) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  return [140, 47, 36];
}

/** 把 WGS84 路径投影到屏幕，并记录累计像素长度，方便按里程取点 */
function projectPath(map: any, path: [number, number][]): ProjectedPath | null {
  if (path.length < 2) return null;
  const stride = Math.max(1, Math.ceil(path.length / MAX_PATH_POINTS));
  const points: [number, number][] = [];
  for (let index = 0; index < path.length; index += stride) {
    const [lng, lat] = path[index]!;
    const gcj = wgs84ToGcj02(lng, lat);
    const container = map.lngLatToContainer([gcj.lng, gcj.lat]);
    if (!container) continue;
    const previous = points[points.length - 1];
    if (previous && Math.abs(previous[0] - container.x) < 0.4 && Math.abs(previous[1] - container.y) < 0.4) {
      continue;
    }
    points.push([container.x, container.y]);
  }
  const last = path[path.length - 1]!;
  const gcjLast = wgs84ToGcj02(last[0], last[1]);
  const tail = map.lngLatToContainer([gcjLast.lng, gcjLast.lat]);
  if (tail) points.push([tail.x, tail.y]);

  if (points.length < 2) return null;

  const distances = [0];
  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]!;
    const current = points[index]!;
    total += Math.hypot(current[0] - previous[0], current[1] - previous[1]);
    distances.push(total);
  }
  if (total < 6) return null;
  return { points, distances, total };
}

function pointAt(path: ProjectedPath, distance: number): [number, number] {
  const clamped = Math.max(0, Math.min(path.total, distance));
  const { distances, points } = path;
  let low = 0;
  let high = distances.length - 1;
  while (low < high - 1) {
    const middle = (low + high) >> 1;
    if (distances[middle]! <= clamped) low = middle;
    else high = middle;
  }
  const start = points[low]!;
  const end = points[high]!;
  const span = distances[high]! - distances[low]!;
  const ratio = span > 0 ? (clamped - distances[low]!) / span : 0;
  return [start[0] + (end[0] - start[0]) * ratio, start[1] + (end[1] - start[1]) * ratio];
}

export class RouteEffectLayer {
  private readonly map: any;
  private readonly canvas: HTMLCanvasElement;
  private readonly gl: WebGLRenderingContext | null;
  private program: WebGLProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private positionLocation = -1;
  private sizeLocation = -1;
  private colorLocation = -1;
  private resolutionLocation: WebGLUniformLocation | null = null;
  private dprLocation: WebGLUniformLocation | null = null;
  private data: number[] = [];
  private cssWidth = 0;
  private cssHeight = 0;
  private dpr = 1;

  constructor(map: any) {
    this.map = map;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'atlas-effect-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    Object.assign(this.canvas.style, {
      position: 'absolute',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      // 高德矢量图层 z-index 为 0，事件标记层为 120；特效夹在两者之间
      zIndex: '10',
    });
    map.getContainer().appendChild(this.canvas);

    this.gl = this.canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
    }) as WebGLRenderingContext | null;

    if (!this.gl) {
      this.canvas.style.display = 'none';
      return;
    }
    this.gl.disable(this.gl.DEPTH_TEST);
    this.gl.enable(this.gl.BLEND);
    this.gl.blendFunc(this.gl.SRC_ALPHA, this.gl.ONE_MINUS_SRC_ALPHA);
    this.createProgram();
    this.resize();
  }

  get supported(): boolean {
    return this.gl !== null;
  }

  private createProgram(): void {
    const gl = this.gl;
    if (!gl) return;
    const vertex = this.compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragment = this.compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vertex || !fragment) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }

    this.program = program;
    gl.useProgram(program);
    this.positionLocation = gl.getAttribLocation(program, 'aPosition');
    this.sizeLocation = gl.getAttribLocation(program, 'aSize');
    this.colorLocation = gl.getAttribLocation(program, 'aColor');
    this.resolutionLocation = gl.getUniformLocation(program, 'uResolution');
    this.dprLocation = gl.getUniformLocation(program, 'uDpr');
    this.buffer = gl.createBuffer();
  }

  private compile(type: number, source: string): WebGLShader | null {
    const gl = this.gl;
    if (!gl) return null;
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  private resize(): void {
    const size = this.map.getSize();
    const width = Math.max(1, Math.round(size.width));
    const height = Math.max(1, Math.round(size.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (width === this.cssWidth && height === this.cssHeight && dpr === this.dpr) return;
    this.cssWidth = width;
    this.cssHeight = height;
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    const gl = this.gl;
    if (gl) gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  private push(x: number, y: number, size: number, rgb: [number, number, number], alpha: number): void {
    if (alpha <= 0.001) return;
    this.data.push(x, y, size, rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, alpha);
  }

  render(routes: EffectRoute[]): void {
    const gl = this.gl;
    if (!gl || !this.program || !this.buffer) return;
    this.resize();

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    if (routes.length === 0) return;

    const phase = (performance.now() % FLOW_CYCLE_MS) / FLOW_CYCLE_MS;
    this.data = [];

    for (const route of routes) {
      const projected = projectPath(this.map, route.path);
      if (!projected) continue;
      const rgb = parseColor(route.color);

      // 1) 已走路线的同色柔光：等距粒子叠出低透明度光晕
      const glowStep = Math.max(5, projected.total / 150);
      for (let distance = 0; distance <= projected.total; distance += glowStep) {
        const [x, y] = pointAt(projected, distance);
        this.push(x, y, 20, rgb, 0.05);
        this.push(x, y, 10, [255, 207, 110], 0.035);
      }

      // 2) 循环游走的金色拖尾
      const head = phase * projected.total;
      const trail = Math.min(260, Math.max(90, projected.total * 0.3));
      const start = Math.max(0, head - trail);
      for (let distance = start; distance <= head; distance += 2.4) {
        const ratio = (distance - start) / Math.max(1, head - start);
        const [x, y] = pointAt(projected, distance);
        this.push(x, y, 2.2 + ratio * 4.2, [255, 207, 110], Math.pow(ratio, 2) * 0.9);
      }

      // 3) 线头：外层同色光晕 + 金色核心 + 近白高光
      const [headX, headY] = pointAt(projected, head);
      this.push(headX, headY, 22, rgb, 0.14);
      this.push(headX, headY, 10, [255, 207, 110], 0.9);
      this.push(headX, headY, 4, [255, 246, 214], 1);

      // 4) 沿线漂移的小光点，让暂停时也能读出方向
      for (let index = 0; index < 3; index += 1) {
        const distance = ((phase + index / 3) % 1) * projected.total;
        const [x, y] = pointAt(projected, distance);
        this.push(x, y, 3.2, [255, 226, 160], 0.6);
      }
    }

    if (this.data.length === 0) return;
    const array = new Float32Array(this.data);
    gl.useProgram(this.program);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, array, gl.DYNAMIC_DRAW);

    const stride = 7 * 4;
    gl.enableVertexAttribArray(this.positionLocation);
    gl.vertexAttribPointer(this.positionLocation, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.sizeLocation);
    gl.vertexAttribPointer(this.sizeLocation, 1, gl.FLOAT, false, stride, 2 * 4);
    gl.enableVertexAttribArray(this.colorLocation);
    gl.vertexAttribPointer(this.colorLocation, 4, gl.FLOAT, false, stride, 3 * 4);

    gl.uniform2f(this.resolutionLocation, this.cssWidth, this.cssHeight);
    gl.uniform1f(this.dprLocation, this.dpr);
    gl.drawArrays(gl.POINTS, 0, array.length / 7);
  }

  clear(): void {
    const gl = this.gl;
    if (!gl) return;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  destroy(): void {
    const gl = this.gl;
    if (gl) {
      if (this.buffer) gl.deleteBuffer(this.buffer);
      if (this.program) gl.deleteProgram(this.program);
    }
    this.canvas.remove();
  }
}
