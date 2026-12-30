/**
 * A WebGL particle system for a whirlwind of petals. Every petal is a quad;
 * its whole movement is worked out in the vertex shader from the time, so
 * nothing is updated per petal on the CPU. One context at a time; call
 * `releasePetals` when the effect is over, so the GPU memory is given back.
 */
export type PetalUniforms = {
  t: number;
  /** 0-1: how many petals are visible. */
  power: number;
  /** 0-1: the petals are blown outwards at the end. */
  burst: number;
  /** The middle of the ground and its radius, in pixels. */
  ground: [number, number, number];
  /** How high the whirlwind climbs, in pixels. */
  height: number;
  /** The size of a petal, in pixels. */
  petalSize: number;
};
type Petals = {
  render(w: number, h: number, u: PetalUniforms): HTMLCanvasElement | null;
};

let cache: Petals | null | undefined;
let release: (() => void) | undefined;

const VERTEX = `
attribute vec2 corner; attribute vec4 seed;
uniform float t, power, burst, height, psize; uniform vec2 size; uniform vec3 ground;
varying vec2 uv; varying vec4 vcol; varying float vshade;
void main(){
  float t0=.15+seed.x*1.35;               // when this petal joins the whirlwind
  float a=t-t0;
  if(a<0.){ gl_Position=vec4(2.,2.,0.,1.); uv=vec2(0.); vcol=vec4(0.); vshade=0.; return; }
  float spd=.55+fract(seed.y*13.7)*.6;
  float h=fract(seed.z+a*.22*spd);        // 0 = on the ground, 1 = at the top
  float build=smoothstep(0.,.7,a);        // the whirlwind picks up speed
  float theta=seed.y*6.2832+a*(2.2+seed.w*1.6)*(.4+.6*build)+h*3.;
  float rad=ground.z*(.62+.55*h)*(.8+.4*seed.y)*build*(1.+burst*1.3);
  float z=sin(theta);                     // -1 behind the Pokémon, 1 in front
  vec2 pos=vec2(ground.x+cos(theta)*rad,
                ground.y-h*height*(1.+burst*.3)+z*rad*.28);
  // the petal tumbles and flips over
  float spin=a*(3.+seed.w*4.)+seed.x*6.2832;
  float flip=cos(a*(2.+seed.z*3.)+seed.y*6.2832);
  vec2 c=corner*psize*(.6+.7*fract(seed.x*9.1))*(1.+.25*z);
  c.x*=.2+.8*abs(flip);
  float cs=cos(spin), sn=sin(spin);
  c=vec2(c.x*cs-c.y*sn, c.x*sn+c.y*cs);
  pos+=c;
  gl_Position=vec4(pos.x/size.x*2.-1., 1.-pos.y/size.y*2., 0., 1.);
  uv=corner;
  // mostly pink and white petals, some green leaves
  vec3 pink=vec3(1.,.55,.74), pale=vec3(1.,.87,.92), leaf=vec3(.42,.82,.34);
  vec3 col=seed.w<.5?pink:(seed.w<.8?pale:leaf);
  float life=smoothstep(0.,.12,h)*smoothstep(1.,.8,h);
  float fade=1.-smoothstep(.6,1.,burst);
  vcol=vec4(col,life*power*fade*(.5+.5*(z*.5+.5)));
  vshade=.55+.45*abs(flip);
}`;

const FRAGMENT = `
precision mediump float;
varying vec2 uv; varying vec4 vcol; varying float vshade;
void main(){
  vec2 p=uv; float y=p.y;
  // a petal: round at the top with a small notch, narrow at the foot
  float w=pow(max(1.-y*y,0.),.7)*(.55+.35*(y*.5+.5));
  w-=.18*smoothstep(.75,1.,y)*exp(-p.x*p.x*40.);
  float d=abs(p.x)-w;
  float m=smoothstep(.07,-.03,d)*step(abs(y),1.);
  if(m<.01) discard;
  float up=y*.5+.5;
  vec3 col=mix(vcol.rgb*.78,mix(vcol.rgb,vec3(1.),.4),up);
  col-=exp(-p.x*p.x*90.)*.18;             // the vein
  col*=vshade;
  float al=m*vcol.a;
  gl_FragColor=vec4(col*al,al);
}`;

/** Number of petals; phones get fewer. */
const COUNT_DESKTOP = 110;
const COUNT_PHONE = 75;

/** The petal renderer, or null when WebGL is not available. */
export function getPetals(): Petals | null {
  if (cache !== undefined) return cache;

  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", {
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: "low-power",
  });
  if (!gl) return (cache = null);

  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return (cache = null);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "corner");
  gl.bindAttribLocation(program, 1, "seed");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return (cache = null);
  }
  gl.useProgram(program);

  // Six vertices per petal (two triangles), each with its corner (-1..1)
  // and the random seed of its petal.
  const count = window.matchMedia("(pointer: coarse)").matches
    ? COUNT_PHONE
    : COUNT_DESKTOP;
  const corners = [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, -1],
    [1, 1],
    [-1, 1],
  ];
  const data = new Float32Array(count * 6 * 6);
  for (let i = 0; i < count; i++) {
    const seed = [Math.random(), Math.random(), Math.random(), Math.random()];
    corners.forEach(([cx, cy], k) => {
      data.set([cx, cy, ...seed], (i * 6 + k) * 6);
    });
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 24, 8);
  gl.enable(gl.BLEND);
  // The colours are premultiplied, as the canvas wants them.
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const at = (name: string) => gl.getUniformLocation(program, name);
  const loc = {
    t: at("t"),
    power: at("power"),
    burst: at("burst"),
    height: at("height"),
    psize: at("psize"),
    size: at("size"),
    ground: at("ground"),
  };

  release = () => {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.width = canvas.height = 1;
  };
  return (cache = {
    render(w, h, u) {
      if (gl.isContextLost()) {
        cache = undefined;
        return null;
      }
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(loc.size, w, h);
      gl.uniform3f(loc.ground, u.ground[0], u.ground[1], u.ground[2]);
      gl.uniform1f(loc.t, u.t);
      gl.uniform1f(loc.power, u.power);
      gl.uniform1f(loc.burst, u.burst);
      gl.uniform1f(loc.height, u.height);
      gl.uniform1f(loc.psize, u.petalSize);
      gl.drawArrays(gl.TRIANGLES, 0, count * 6);
      return canvas;
    },
  });
}

/** Gives the WebGL context back; the next `getPetals` makes a new one. */
export function releasePetals() {
  release?.();
  release = undefined;
  cache = undefined;
}
