/**
 * A WebGL shader that draws electric shockwaves: rings of crackling lightning
 * that spread from the Pokémon, with bolts shooting out along them. The ring
 * lies around the Pokémon (a shell) and over the ground (seen in
 * perspective). One context at a time; call `releaseShock` when the effect is
 * over, so the GPU memory is given back.
 */
export type ShockUniforms = {
  t: number;
  /** 0-1: how far the first and the second wave have spread. */
  p1: number;
  p2: number;
  /** The middle of the ground, and half its width, in pixels. */
  ground: [number, number, number];
  /** Half the height of the Pokémon, in pixels. */
  height: number;
  /** How far a wave spreads at most, in pixels. */
  radius: number;
};
type Shock = {
  render(w: number, h: number, u: ShockUniforms): HTMLCanvasElement | null;
};

let cache: Shock | null | undefined;
let release: (() => void) | undefined;

const VERTEX =
  "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float; varying vec2 v;
uniform float t, p1, p2, hmax, rmax; uniform vec2 size; uniform vec3 ground;
const float PI=3.14159265;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float ym=0., yh=0.; // how yellow the current wave is, and the yellow collected
float glow(float d,float w){float x=d/w;return 1./(1.+x*x);}

// a ring of lightning: three strands that jitter a few times per frame-second
void ring(float dist, vec2 dir, float seed, float amp, float k, inout float core, inout float halo, inout float aura){
  float tq=floor(t*20.)*.31;
  for(int i=0;i<3;i++){
    float fi=float(i);
    float n=noise(vec3(dir*3.5+fi*7.3, tq+seed+fi*3.1));
    float n2=noise(vec3(dir*9.+fi*2., tq*1.7+fi+seed));
    float dd=dist+(n-.5)*amp+(n2-.5)*amp*.4;
    core+=k*glow(dd,1.3);
    // one strand of the three is yellow, the others stay white and blue
    float y=clamp((i==1?.95:.1)+ym*.3,0.,1.);
    halo+=k*.55*glow(dd,6.)*(1.-y);
    yh+=k*.7*glow(dd,6.)*y;
    aura+=k*.22*glow(dd,26.);
  }
}

// bolts that shoot outwards from the middle, inside the wave
void bolts(vec2 q, float d, float R, float e, float k, float seed, inout float core, inout float halo, inout float aura){
  float phi=atan(q.y,q.x);
  float tj=floor(t*28.);
  for(int i=0;i<5;i++){
    float fi=float(i);
    float theta=fi/5.*2.*PI+h1(floor(t*10.)+fi*13.+seed)*1.1;
    float ds=mod(phi-theta+PI,2.*PI)-PI;
    float jag=(noise(vec3(d*.05,fi*5.1+seed,tj*.7))-.5)*18.*e+(noise(vec3(d*.12,fi*2.3+seed,tj*1.3))-.5)*8.*e;
    float lat=ds*d+jag;
    float mask=smoothstep(R+4.,R-10.,d)*smoothstep(6.,26.,d);
    core+=k*.9*mask*glow(lat,1.5);
    float yb=mod(fi,2.)<1.?.85:.1;
    halo+=k*.6*mask*glow(lat,5.5)*(1.-yb);
    yh+=k*.75*mask*glow(lat,5.5)*yb;
    aura+=k*.22*mask*glow(lat,22.);
  }
}

void main(){
  vec2 px=vec2(v.x,1.-v.y)*size;
  vec2 cc=vec2(ground.x,ground.y-hmax*1.25);       // the middle of the Pokémon
  vec2 q=px-cc; float d=length(q); vec2 dir=q/max(d,1.);
  // the same ring on the ground: flattened, as seen at an angle
  vec2 qg=(px-ground.xy)/vec2(1.,.3); float dg=length(qg); vec2 dirg=qg/max(dg,1.);
  float core=0., halo=0., aura=0.; yh=0.;
  for(int w=0;w<2;w++){
    float p=w==0?p1:p2;
    float weight=w==0?1.:.65;
    float seed=float(w)*17.;
    ym=w==0?.3:.5;
    if(p>0.&&p<1.){
      float e=1.-pow(1.-p,3.);
      float R=rmax*e*(w==0?1.:.85);
      float k=weight*pow(1.-p,1.1)*smoothstep(0.,.05,p);
      float amp=6.+10.*e;
      ring(d-R,dir,seed,amp,k,core,halo,aura);
      ring((dg-R)*.6,dirg,seed+5.,amp*.7,k*.9,core,halo,aura);
      bolts(q,d,R,e,k,seed,core,halo,aura);
    }
  }
  yh=clamp(yh,0.,1.5);
  core=clamp(core,0.,1.5); halo=clamp(halo,0.,1.5); aura=clamp(aura,0.,1.2);
  // a white-blue core, blue and yellow glows (every ring mixes them), and a wide yellow aura
  vec3 col=vec3(.95,.97,.95)*core*.8+vec3(.3,.62,1.)*halo*1.7
    +vec3(1.,.78,.15)*yh*2.2
    +vec3(1.,.74,.14)*max(aura*.9-halo,0.);   // the yellow only shows where the blue has faded
  // everything fades out before the edge of the picture, so that no square shows
  vec2 u=abs(v*2.-1.);
  col*=(1.-smoothstep(.7,1.,u.x))*(1.-smoothstep(.74,1.,u.y));
  float a=clamp(max(col.r,max(col.g,col.b)),0.,1.);
  gl_FragColor=vec4(min(col,vec3(a)),a);
}`;

/** The shockwave renderer, or null when WebGL is not available. */
export function getShock(): Shock | null {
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
    p1: at("p1"),
    p2: at("p2"),
    hmax: at("hmax"),
    rmax: at("rmax"),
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
      gl.uniform1f(loc.p1, u.p1);
      gl.uniform1f(loc.p2, u.p2);
      gl.uniform1f(loc.hmax, u.height);
      gl.uniform1f(loc.rmax, u.radius);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
  });
}

/** Gives the WebGL context back; the next `getShock` makes a new one. */
export function releaseShock() {
  release?.();
  release = undefined;
  cache = undefined;
}
