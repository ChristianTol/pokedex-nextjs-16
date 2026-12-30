/**
 * A WebGL shader that draws a wave of flames rolling over the ground. One
 * context at a time; call `releaseFlame` when the effect is over, so the GPU
 * memory is given back.
 */
export type FlameUniforms = {
  t: number;
  /** How far the wave has rolled out from the middle (1 = the edge of the ground). */
  reach: number;
  /** The flames are out up to here, from the middle outwards. */
  tail: number;
  /** 0-1: how strong the fire burns. */
  power: number;
  /** The middle of the ground, and half its width, in pixels. */
  ground: [number, number, number];
  /** The height of the highest flames, in pixels. */
  height: number;
};
type Flame = {
  render(w: number, h: number, u: FlameUniforms): HTMLCanvasElement | null;
};

let cache: Flame | null | undefined;
let release: (() => void) | undefined;

const VERTEX =
  "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float; varying vec2 v;
uniform float t, reach, tail, power, hmax; uniform vec2 size; uniform vec3 ground;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
void main(){
  vec2 px=vec2(v.x,1.-v.y)*size;
  float x=(px.x-ground.x)/ground.z;       // -1 .. 1 across the ground
  float y=ground.y-px.y;                  // pixels above the ground
  float a=abs(x);
  // the wave: a crest of tall flames at the front, lower flames behind it
  float front=smoothstep(reach+.05,reach-.1,a);
  float crest=1.+.45*exp(-pow((a-reach)*5.,2.));
  float calm=smoothstep(tail-.3,tail,a);          // goes out from the middle
  float edge=smoothstep(1.08,.76,a);       // stays inside the hologram
  float n0=fbm(vec3(x*3.,t*1.3,4.));
  // separate tongues, each with its own height, and a few that shoot up
  float lick=noise(vec3(x*9.,t*1.8,7.));
  float hh=hmax*(.2+.55*n0+.55*lick*lick)*crest*front*calm*edge*power;
  float yn=y/max(hh,1.);
  // tongues of fire that lick upwards
  float warp=fbm(vec3(x*5.,y*.012-t*3.,t));
  float n=fbm(vec3(x*13.+warp*1.8,y*.022-t*7.,t*2.));
  n=n*.82+.18*noise(vec3(x*42.+warp*3.,y*.085-t*15.,t*4.));   // fine, fast licks at the edges
  float body=smoothstep(1.,0.,yn+(n-.5)*1.4);
  float live=step(2.,hh)*smoothstep(-8.,2.,y);
  float heat=clamp(body*(.3+1.25*n)*live*(1.05-.4*yn),0.,1.);
  vec3 col=mix(vec3(.35,.02,0.),vec3(1.,.27,0.),smoothstep(.08,.38,heat));
  col=mix(col,vec3(1.,.72,.08),smoothstep(.35,.66,heat));
  col=mix(col,vec3(1.,.98,.82),smoothstep(.65,.95,heat));
  // at the foot, where it burns hottest and cleanest, the flame turns blue
  col=mix(col,vec3(.32,.5,1.),smoothstep(9.,0.,y)*smoothstep(.15,.5,heat)*.2);
  float al=smoothstep(.03,.4,heat);
  // a little smoke above the flames
  float smoke=smoothstep(.45,.75,n)*smoothstep(.9,1.3,yn)*smoothstep(2.,1.3,yn)*step(2.,hh)*.38*(1.-al);
  gl_FragColor=vec4(col*al+vec3(.16,.11,.13)*smoke, al+smoke);
}`;

/** The flame renderer, or null when WebGL is not available. */
export function getFlame(): Flame | null {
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
    reach: at("reach"),
    tail: at("tail"),
    power: at("power"),
    hmax: at("hmax"),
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
      gl.uniform2f(loc.size, w, h);
      gl.uniform3f(loc.ground, u.ground[0], u.ground[1], u.ground[2]);
      gl.uniform1f(loc.t, u.t);
      gl.uniform1f(loc.reach, u.reach);
      gl.uniform1f(loc.tail, u.tail);
      gl.uniform1f(loc.power, u.power);
      gl.uniform1f(loc.hmax, u.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
  });
}

/** Gives the WebGL context back; the next `getFlame` makes a new one. */
export function releaseFlame() {
  release?.();
  release = undefined;
  cache = undefined;
}
