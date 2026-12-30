/**
 * A WebGL shader that draws psychic pulses: soft rings with a prismatic
 * colour band that spread from the Pokémon, with fine interference lines in
 * the band and fading echoes behind it. The rings circle the Pokémon and lie
 * flat on the ground too. One context at a time; call `releasePulse` when the
 * effect is over, so the GPU memory is given back.
 */
export type PulseUniforms = {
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
type Pulse = {
  render(w: number, h: number, u: PulseUniforms): HTMLCanvasElement | null;
};

let cache: Pulse | null | undefined;
let release: (() => void) | undefined;

const VERTEX =
  "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float; varying vec2 v;
uniform float t, rmax; uniform vec3 p, ground; uniform vec2 size, cen;
const float FLAT=.14;
// one pulse: a soft band with echoes behind it, as colour and glow
vec3 pulse(float d, float prog, float ang){
  if(prog<=0.||prog>=1.) return vec3(0.);
  float e=1.-pow(1.-prog,3.);
  float R=rmax*e;
  float fade=pow(1.-prog,1.4)*smoothstep(0.,.06,prog);
  // the whole ring winds and writhes: slow big waves with smaller ones on top
  float wob=(sin(ang*3.+t*1.3)*7.+sin(ang*7.+t*3.)*5.+sin(ang*13.-t*2.2)*2.5)*(.4+.6*e);
  float x=(d-R)+wob;                   // < 0: behind the front
  float bw=10.+14.*e;
  float band=exp(-pow(x/bw,2.));
  // the colours split a little at the edges, like light through a prism
  float bandR=exp(-pow((x-3.5)/bw,2.));
  float bandB=exp(-pow((x+3.5)/bw,2.));
  // arms that spiral through the band
  float arms=.68+.32*sin(ang*6.+x*.06-t*2.);
  // a colour band: violet, magenta and a cold blue, shifting across the ring
  float k=.5+.5*sin(x*.09+t*2.);
  vec3 prism=mix(vec3(.5,.12,.85),vec3(.2,.35,1.),k);
  prism=mix(prism,vec3(1.,.3,.8),smoothstep(.55,1.,.5+.5*sin(x*.05-t)));
  // fine lines of interference inside the band
  float lines=.65+.35*cos(x*.7);
  vec3 col=vec3(prism.r*bandR,prism.g*band,prism.b*bandB)*lines*arms;
  // a wake of fine stripes that trails behind the front
  float wake=step(x,0.)*exp(x/75.)*(.5+.5*sin(x*.32-t*5.))*.24;
  col+=prism*wake*arms;
  // a second thread that winds the other way, behind the first
  float x2=x+10.+sin(ang*9.-t*2.6)*4.;
  col+=vec3(.85,.65,1.)*exp(-pow(x2/1.8,2.))*.55;
  // echoes: thin rings that trail behind the front
  for(int i=1;i<=3;i++){
    float fi=float(i);
    col+=vec3(.6,.25,1.)*exp(-pow((x+fi*30.)/4.,2.))*(.55/fi);
  }
  col+=vec3(.9,.7,1.)*exp(-pow(x/2.5,2.))*.6;   // a bright thread at the front
  return col*fade;
}
void main(){
  vec2 px=vec2(v.x,1.-v.y)*size;
  float d=length(px-cen);                                  // around the Pokémon
  float dg=length((px-ground.xy)/vec2(1.,FLAT));           // flat on the ground
  vec3 col=vec3(0.);
  vec2 q=px-cen; vec2 qg=(px-ground.xy)/vec2(1.,FLAT);
  float ang=atan(q.y,q.x), angg=atan(qg.y,qg.x);
  for(int i=0;i<3;i++){
    float pr=i==0?p.x:(i==1?p.y:p.z);
    col+=pulse(d,pr,ang);
    col+=pulse(dg,pr,angg)*.8;
  }
  col=clamp(col,0.,1.2);
  float a=clamp(max(col.r,max(col.g,col.b)),0.,1.);
  gl_FragColor=vec4(min(col,vec3(a)),a);
}`;

/** The pulse renderer, or null when WebGL is not available. */
export function getPulse(): Pulse | null {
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

/** Gives the WebGL context back; the next `getPulse` makes a new one. */
export function releasePulse() {
  release?.();
  release = undefined;
  cache = undefined;
}
