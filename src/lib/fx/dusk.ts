/**
 * A WebGL shader that draws dark pulses: ragged rings of black smoke with a
 * glowing violet edge that spread from the Pokémon, trailing smoke behind
 * them. The rings circle the Pokémon and lie flat on the ground too. One
 * context at a time; call `releaseDusk` when the effect is over, so the GPU
 * memory is given back.
 */
export type DuskUniforms = {
  t: number;
  /** 0-1: how far each of the three pulses has spread (0 = not yet). */
  p: [number, number, number];
  /** The middle of the ground, and half its width, in pixels. */
  ground: [number, number, number];
  /** The middle of the Pokémon, in pixels. */
  center: [number, number];
  /** How far a pulse spreads at most, in pixels. */
  radius: number;
};
type Dusk = {
  render(w: number, h: number, u: DuskUniforms): HTMLCanvasElement | null;
};

let cache: Dusk | null | undefined;
let release: (() => void) | undefined;

const VERTEX =
  "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float; varying vec2 v;
uniform float t, rmax; uniform vec3 p, ground; uniform vec2 size, cen;
const float FLAT=.14;
float hash(vec3 q){q=fract(q*.3183099+.1);q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 q){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*noise(q);q=q*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}

// one ring: a band of dark smoke with a violet edge and a trail behind it
void ring(float d, vec2 dir, float prog, float seed, inout float body, inout float edge, inout float trail, inout float lit, inout float hue){
  if(prog<=0.||prog>=1.) return;
  float e=1.-pow(1.-prog,3.);
  float R=rmax*e;
  float wob=(fbm(vec3(dir*1.8+seed,t*.9+seed))-.5)*70.*e;       // the ring is ragged
  float x=d-(R+wob);
  float half_=16.+24.*e;
  float fade=pow(1.-prog,1.1)*smoothstep(0.,.07,prog);
  float inside=abs(x)-half_;
  float smoke=.55+.45*fbm(vec3(dir*3.+seed,x*.03-t*1.4));
  body+=smoothstep(3.,-6.,inside)*smoke*.92*fade;
  edge+=exp(-pow(inside/5.,2.))*(.6+.4*fbm(vec3(dir*5.,t*2.+seed)))*fade;
  // the smoke is lit from its own glowing edge, and the edge changes colour along the ring
  float near=exp(-pow(inside/(half_*.9),2.));
  lit+=near*smoke*fade*step(0.,-inside+half_*.6);
  hue=fbm(vec3(dir*2.2+seed,t*.5+seed));
  // smoke that stays behind the ring and thins out
  float behind=exp((x+half_)/70.)*step(x,-half_);
  trail+=behind*smoothstep(.3,.75,fbm(vec3(dir*2.5+seed,x*.025-t*1.2)))*.7*fade;
}
void main(){
  vec2 px=vec2(v.x,1.-v.y)*size;
  vec2 q=px-cen; float d=length(q); vec2 dir=q/max(d,1.);
  vec2 qg=(px-ground.xy)/vec2(1.,FLAT); float dg=length(qg); vec2 dirg=qg/max(dg,1.);
  float body=0., edge=0., trail=0., lit=0., hue=0.;
  for(int i=0;i<3;i++){
    float pr=i==0?p.x:(i==1?p.y:p.z);
    ring(d,dir,pr,float(i)*5.3,body,edge,trail,lit,hue);
    ring(dg,dirg,pr,float(i)*5.3+2.,body,edge,trail,lit,hue);
  }
  body=min(body,1.); trail=min(trail,1.); edge=min(edge,1.2);
  lit=min(lit,1.);
  // the rim runs from violet through magenta to a cold blue; the smoke has a deep purple glow inside
  vec3 rim=mix(vec3(.55,.16,.98),vec3(1.,.24,.68),smoothstep(.3,.5,hue));
  rim=mix(rim,vec3(.26,.46,1.),smoothstep(.55,.75,hue));
  vec3 col=(vec3(.02,0.,.06)+mix(vec3(.2,.03,.32),mix(vec3(.38,.04,.26),vec3(.08,.12,.36),smoothstep(.5,.75,hue)),smoothstep(.3,.5,hue))*lit)*body+rim*edge+vec3(.5,.9,1.)*pow(edge,3.)*.18+vec3(.12,.02,.24)*trail;
  float a=clamp(body+trail*.8+edge*.8,0.,1.);
  gl_FragColor=vec4(min(col,vec3(a)),a);
}`;

/** The dark-pulse renderer, or null when WebGL is not available. */
export function getDusk(): Dusk | null {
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
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return (cache = null);
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const loc = {
    t: at("t"),
    p: at("p"),
    rmax: at("rmax"),
    size: at("size"),
    ground: at("ground"),
    cen: at("cen"),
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
      gl.uniform2f(loc.size, w, h);
      gl.uniform3f(loc.ground, u.ground[0], u.ground[1], u.ground[2]);
      gl.uniform2f(loc.cen, u.center[0], u.center[1]);
      gl.uniform1f(loc.t, u.t);
      gl.uniform3f(loc.p, u.p[0], u.p[1], u.p[2]);
      gl.uniform1f(loc.rmax, u.radius);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
  });
}

/** Gives the WebGL context back; the next `getDusk` makes a new one. */
export function releaseDusk() {
  release?.();
  release = undefined;
  cache = undefined;
}
