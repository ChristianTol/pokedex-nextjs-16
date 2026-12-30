/**
 * A WebGL particle system for a whirlwind of petals. Every petal is a quad;
 * its whole movement is worked out in the vertex shader from the time, so
 * nothing is updated per petal on the CPU. One context at a time; call
 * `releasePetals` when the effect is over, so the GPU memory is given back.
 */
export type PetalUniforms = {
  t: number;
  /** Seconds the whole system is drawn behind in time (for a motion trail). */
  lag?: number;
  /** Opacity of this pass (the trail is fainter). */
  alpha?: number;
  /** 0-1: how many petals are visible. */
  power: number;
  /** Seconds since the petals started to come down (0 before). */
  fall: number;
  /** The time the petals have turned for: it runs slower at the end. */
  spinT: number;
  /** The middle of the ground and its radius, in pixels. */
  ground: [number, number, number];
  /** How high the whirlwind climbs, in pixels. */
  height: number;
  /** How much wider the light beam gets per pixel of height (1 = its width at the foot). */
  widen: number;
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
uniform float t, lag, kk, power, height, psize, widen, spinT, fall; uniform vec2 size; uniform vec3 ground;
varying vec2 uv; varying vec4 vcol; varying float vshade;
void main(){
  float t0=.3+seed.x*2.7;                 // when this petal lifts off the grass: a few first, then more and more
  float a=t-lag-t0;
  if(a<0.){ gl_Position=vec4(2.,2.,0.,1.); uv=vec2(0.); vcol=vec4(0.); vshade=0.; return; }
  float aS=max(spinT-lag-t0,0.);          // turning time: slows down at the end, never runs backwards
  float spd=.55+fract(seed.y*13.7)*.6;
  float h=pow(fract(seed.z+aS*.42*spd),.72);   // 0 = on the ground, 1 = at the top; more of them up high
  float theta=seed.y*6.2832+aS*(2.2+seed.w*1.6)+h*3.;
  // every petal starts to fall at its own moment and floats down slowly
  float pb=smoothstep(0.,1.,(fall-seed.x*1.0)/(1.5+seed.z*.8));
  // the petals follow the slanting edges of the light beam, which is wider higher up
  // low down they stay near the Pokémon, higher up they spread out into the corners of the beam
  float frac=mix(.5+.28*seed.y,.8+.17*seed.y,smoothstep(.15,.9,h));
  float rad=ground.z*(1.+widen*h*height)*frac;
  rad=mix(rad,ground.z*(.12+.6*fract(seed.x*7.3+seed.y*3.1)),pb);   // they come down inside the disc
  float z=sin(theta);                     // -1 behind the Pokémon, 1 in front
  vec2 vortex=vec2(ground.x+cos(theta)*rad+sin(aS*5.+seed.y*9.)*psize*1.4*pb*(1.-pb)*4.,
                   ground.y-h*(1.-pb)*height+z*rad*mix(mix(.12,.26,h),.12,pb));
  // first it floats up from a spot in the grass, swaying, and joins the whirlwind
  float g=smoothstep(0.,1.,a/1.9);
  float ang0=fract(seed.x*13.1+seed.w*3.7)*6.2832;
  float r0=ground.z*(.05+.8*fract(seed.z*5.7+seed.y*3.3));
  vec2 grass=vec2(ground.x+cos(ang0)*r0, ground.y+sin(ang0)*r0*.12);
  // many of them lift off at the left and right edge of the foot, under the beam corners
  float u0=fract(seed.z*5.7+seed.y*3.3);
  float side=fract(seed.x*23.9+seed.z*7.1)<.5?-1.:1.;   // not tied to the colour, so both sides get all colours
  vec2 edgeSpot=vec2(ground.x+side*ground.z*(.62+.38*u0), ground.y+(fract(seed.x*31.7)-.5)*ground.z*.18);
  grass=mix(grass,edgeSpot,step(.4,fract(seed.x*17.3+seed.y*5.1)));
  // they rise first, and only then drift in towards the whirlwind
  vec2 pos=vec2(mix(grass.x,vortex.x,smoothstep(.25,1.,g)),mix(grass.y,vortex.y,g));
  pos.x+=sin(a*2.3+seed.y*20.)*psize*1.6*g*(1.-g)*4.;
  // the petal tumbles and flips over
  float spin=aS*(3.+seed.w*4.)+seed.x*6.2832;
  float flip=cos(aS*(2.+seed.z*3.)+seed.y*6.2832);
  vec2 c=corner*psize*(.6+.7*fract(seed.x*9.1))*(1.+.25*z);
  c.x*=.2+.8*abs(flip);
  c.y*=1.-.55*pb;                         // lying flat on the ground
  float cs=cos(spin), sn=sin(spin);
  c=vec2(c.x*cs-c.y*sn, c.x*sn+c.y*cs);
  pos+=c;
  gl_Position=vec4(pos.x/size.x*2.-1., 1.-pos.y/size.y*2., 0., 1.);
  uv=corner;
  // mostly pink and white petals, some green leaves
  vec3 pink=vec3(1.,.55,.74), pale=vec3(1.,.87,.92);
  vec3 leaf=mix(vec3(.26,.62,.22),vec3(.58,.92,.4),fract(seed.x*5.3));
  vec3 col=seed.w<.28?pink:(seed.w<.45?pale:leaf);     // mostly green leaves, some petals
  float life=smoothstep(0.,.7,a)*mix(1.,smoothstep(0.,.12,h)*smoothstep(1.,.8,h),g);
  life=mix(life,1.,pb);
  vcol=vec4(col,life*power*kk*(.55+.45*(z*.5+.5)));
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
const COUNT_DESKTOP = 170;
const COUNT_PHONE = 110;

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
    lag: at("lag"),
    kk: at("kk"),
    power: at("power"),
    fall: at("fall"),
    spinT: at("spinT"),
    height: at("height"),
    psize: at("psize"),
    widen: at("widen"),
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
      gl.uniform1f(loc.fall, u.fall);
      gl.uniform1f(loc.spinT, u.spinT);
      gl.uniform1f(loc.height, u.height);
      gl.uniform1f(loc.psize, u.petalSize);
      gl.uniform1f(loc.widen, u.widen);
      // a fainter copy a moment behind in time gives every petal a streak of motion
      gl.uniform1f(loc.lag, u.lag ?? 0.07);
      gl.uniform1f(loc.kk, 0.3);
      gl.drawArrays(gl.TRIANGLES, 0, count * 6);
      gl.uniform1f(loc.lag, 0);
      gl.uniform1f(loc.kk, u.alpha ?? 1);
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
