/**
 * A WebGL shader that draws a wave of water rolling over the ground: a see-
 * through body with depth colours, caustics and foam. One context at a time;
 * call `releaseTide` when the effect is over, so the GPU memory is given back.
 */
export type TideUniforms = {
  t: number;
  /** How far the wave has rolled out from the middle (1 = the edge of the ground). */
  reach: number;
  /** 0-1: how high the water stands. */
  power: number;
  /** The middle of the ground, and half its width, in pixels. */
  ground: [number, number, number];
  /** The height of the highest water, in pixels. */
  height: number;
};
type Tide = {
  render(w: number, h: number, u: TideUniforms): HTMLCanvasElement | null;
};

let cache: Tide | null | undefined;
let release: (() => void) | undefined;

const VERTEX =
  "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float; varying vec2 v;
uniform float t, reach, power, hmax; uniform vec2 size; uniform vec3 ground;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
void main(){
  vec2 px=vec2(v.x,1.-v.y)*size;
  float x=(px.x-ground.x)/ground.z;       // -1 .. 1 across the ground
  float y=ground.y-px.y;                  // pixels above the ground
  float a=abs(x);
  // the crest leans forward over the wave, higher up it is further out
  float lean=.16*clamp(y/hmax,0.,1.);
  float a2=a-lean*smoothstep(0.,.3,reach)*exp(-pow((a-reach)*3.,2.));
  // the wave rolls out from the middle with a high crest at its front
  float front=smoothstep(reach+.03,reach-.28,a2);   // a sloping front, no wall
  float crest=1.+.4*exp(-pow((a2-reach)*4.,2.));
  float edge=smoothstep(1.25,.8,a2);
  // the surface swells: long waves that travel outwards
  float swell=.62+.09*sin(a2*5.-t*3.)+.045*sin(a2*9.-t*4.5+1.3)+.03*sin(x*4.+t*1.5);
  float top=hmax*swell*crest*front*edge*power;
  float surf=top+(fbm(vec3(x*6.,t*1.5,2.))-.5)*hmax*.09*front;
  float body=smoothstep(surf+1.5,surf-1.5,y)*smoothstep(-8.,2.,y)*step(3.,top);
  float depth=clamp(y/max(surf,1.),0.,1.);   // 0 = bottom, 1 = surface
  // colours: deep blue below, bright turquoise at the top
  vec3 deep=vec3(.02,.2,.52), mid=vec3(.07,.5,.86), shallow=vec3(.45,.92,1.);
  vec3 col=mix(deep,mid,smoothstep(0.,.6,depth));
  col=mix(col,shallow,smoothstep(.55,1.,depth));
  // caustics: moving nets of light inside the water
  // the light bends in the moving water: the nets of light are pulled out of line
  vec2 cp=vec2(x*7.+(fbm(vec3(x*3.,y*.03,t*.7))-.5)*1.6,y*.05+(fbm(vec3(x*4.+9.,y*.02,t*.6))-.5)*.5);
  float c1=fbm(vec3(cp+vec2(t*.6,0.),t*.8));
  float c2=fbm(vec3(cp*1.7-vec2(0.,t*.5),t*1.1+5.));
  float caust=pow(1.-abs(c1*2.-1.),7.)+pow(1.-abs(c2*2.-1.),9.)*.8;
  col+=vec3(.6,.95,1.)*caust*.5*(1.-.5*depth);
  // foam: along the surface, and as spume at the front of the wave
  float fdist=surf-y;
  float fn=fbm(vec3(x*20.,y*.12,t*2.));
  float foam=smoothstep(10.+8.*fn,0.,fdist)*step(0.,fdist)*(.6+.4*fn);
  foam=max(foam,smoothstep(.62,.8,fn)*exp(-pow((a2-reach)*6.,2.))*.8*smoothstep(0.,.5,depth));
  // deeper water absorbs light, the shallow top is clear
  col*=.72+.28*smoothstep(0.,.7,depth);
  // a thin bright line where the surface catches the light, and glints on it
  float rim=smoothstep(3.2,0.,abs(fdist))*(.45+.55*fn);
  float glint=smoothstep(.74,.92,noise(vec3(x*38.,y*.35-t*1.5,t*3.)))*smoothstep(16.,0.,abs(fdist-4.));
  col+=vec3(.55,.9,1.)*rim*.55+vec3(1.)*glint*.9;
  // long streaks of foam trailing behind the crest
  float lace=smoothstep(.6,.85,fbm(vec3(x*10.,y*.05,t*1.2-a2*2.)))*smoothstep(0.,.5,reach-a2)*smoothstep(22.,2.,fdist)*step(0.,fdist);
  foam=max(foam,lace*.55);
  col=mix(col,vec3(.95,.99,1.),clamp(foam,0.,1.));
  // see-through: you can see the Pokémon behind the water
  float al=clamp(body*(.55+.3*depth+.5*foam),0.,1.)*smoothstep(0.,.3,power);
  gl_FragColor=vec4(col*al,al);
}`;

/** The water renderer, or null when WebGL is not available. */
export function getTide(): Tide | null {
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
      gl.uniform1f(loc.power, u.power);
      gl.uniform1f(loc.hmax, u.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
  });
}

/** Gives the WebGL context back; the next `getTide` makes a new one. */
export function releaseTide() {
  release?.();
  release = undefined;
  cache = undefined;
}
