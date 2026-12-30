/**
 * A WebGL shader that draws the plasma ball. One context at a time; call
 * `releasePlasma` when the effect is over, so the GPU memory is given back
 * (a phone reloads the page when a tab holds on to too much of it).
 */
type Plasma = { render(t: number): HTMLCanvasElement | null };

let cache: Plasma | null | undefined;
let release: (() => void) | undefined;

const VERTEX = "attribute vec2 a;varying vec2 v;void main(){v=a;gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float; varying vec2 v; uniform float t;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
mat2 rot(float a){return mat2(cos(a),-sin(a),sin(a),cos(a));}
void main(){
  vec2 p=v*2.4; float d=length(p); vec2 dir=p/max(d,.001);
  float edge=1.+(fbm(vec3(dir*2.2,t*1.6))-.47)*.3;
  // flames and smoke around the ball
  vec2 q=rot(d*1.3-t*1.8)*p;
  float n=fbm(vec3(q*2.1-rot(d*1.3-t*1.8)*dir*t*1.4,t*.9));
  float flame=pow(smoothstep(.3,.78,n),1.6)*exp(-max(d-edge,0.)*2.4);
  float halo=exp(-max(d-edge,0.)*3.)*.45;
  vec3 col=vec3(.42,.08,.85)*halo+mix(vec3(.3,.02,.62),vec3(.95,.62,1.),flame)*flame*1.5;
  col*=smoothstep(2.35,1.4,d);
  float alpha=clamp(max(col.r,col.b),0.,1.);
  // the ball itself
  float inside=smoothstep(edge+.025,edge-.025,d);
  if(inside>0.){
    float r=min(d/edge,1.), z=sqrt(1.-r*r);
    vec3 sp=vec3(p/edge,z);
    sp.xy=rot(t*2.2+(1.-r)*4.)*sp.xy;
    vec3 w=vec3(fbm(sp*2.+t*.7),fbm(sp*2.+5.2-t*.6),fbm(sp*2.+9.7+t*.5));
    float m=fbm(sp*2.6+w*2.4);
    float vein=pow(1.-abs(fbm(sp*3.4+w*3.-t)*2.-1.),9.);
    vec3 b=mix(vec3(.008,0.,.022),vec3(.2,.025,.46),smoothstep(.3,.7,m));
    b+=vec3(.72,.3,1.)*vein*smoothstep(.1,.75,r)*.9;
    b*=.3+.7*smoothstep(0.,.65,r);
    float rim=pow(1.-z,2.2);
    b+=vec3(.68,.28,1.)*rim*1.25+vec3(1.,.85,1.)*pow(rim,4.);
    vec3 nrm=vec3(p/edge,z);
    b+=vec3(.85,.72,1.)*pow(max(dot(nrm,normalize(vec3(-.5,.6,.62))),0.),28.)*.55;
    col=mix(col,b,inside); alpha=mix(alpha,1.,inside);
  }
  col=min(col,vec3(1.));
  gl_FragColor=vec4(min(col,vec3(alpha)),alpha);
}`;

/** The plasma renderer, or null when WebGL is not available. */
export function getPlasma(): Plasma | null {
  if (cache !== undefined) return cache;

  // Phones draw a smaller picture; the ball is scaled up anyway.
  const size = window.matchMedia("(pointer: coarse)").matches ? 384 : 640;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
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
  const time = gl.getUniformLocation(program, "t");

  release = () => {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    canvas.width = canvas.height = 1;
  };
  return (cache = {
    render(t) {
      if (gl.isContextLost()) {
        cache = undefined;
        return null;
      }
      gl.uniform1f(time, t);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
  });
}

/** Gives the WebGL context back; the next `getPlasma` makes a new one. */
export function releasePlasma() {
  release?.();
  release = undefined;
  cache = undefined;
}
