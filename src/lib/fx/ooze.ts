/**
 * A WebGL shader that draws a pool of toxic sludge on the ground: it spreads
 * from the middle, bubbles, and has a low, thick wave along its edge that
 * rises above the ground. Poisonous fumes hang over it. One context at a
 * time; call `releaseOoze` when the effect is over, so the GPU memory is
 * given back.
 */
export type OozeUniforms = {
  t: number;
  /** How far the pool has spread (1 = the edge of the foot of the hologram). */
  reach: number;
  /** 0-1: how strong the pool is. */
  power: number;
  /** 0-1: how far the pool has drained away, spinning into a hole in the middle. */
  drain: number;
  /** The middle of the ground, and half its width, in pixels. */
  ground: [number, number, number];
  /** The height of the wave on the edge, in pixels. */
  height: number;
};
type Ooze = {
  render(w: number, h: number, u: OozeUniforms): HTMLCanvasElement | null;
};

let cache: Ooze | null | undefined;
let release: (() => void) | undefined;

const VERTEX =
  "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float; varying vec2 v;
uniform float t, reach, power, drain, hmax; uniform vec2 size; uniform vec3 ground;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}

// the ground is seen at an angle: a circle on it is a flat ellipse
// (the foot of the hologram is a flat ellipse, about 1 : 8)
const float FLAT=.12;
vec2 onGround(vec2 g){return (g-ground.xy)/vec2(1.,FLAT)/ground.z;}
// how far a point on the ground is from the middle, with a wobbly edge
float dist(vec2 g){vec2 q=onGround(g);return length(q)+(noise(vec3(normalize(q+1e-4)*2.4,t*.3))-.5)*.2;}
// how high the sludge stands there: a thick wave on the edge, and a swell inside
float wave(vec2 g){
  vec2 q=onGround(g);
  float d=dist(g);
  float c=reach-.06;
  float w=exp(-pow((d-c)/(d>c?.04:.09),2.));   // a steep face outwards, a long slope inwards
  float ang=atan(q.y,q.x);
  float var=.04+1.25*smoothstep(.4,.72,noise(vec3(cos(ang)*2.3+3.,sin(ang)*2.3,t*.4)));
  var*=.6+.7*noise(vec3(cos(ang)*5.+8.,sin(ang)*5.,t*.5+2.));   // high in places, low in others
  float c2=reach*(.35+.2*sin(t*2.2));
  float w2=.35*exp(-pow((d-c2)/.1,2.))*smoothstep(.3,.9,reach);
  return hmax*(w*var+w2)*power*smoothstep(0.,.25,reach);
}

void main(){
  vec2 px=vec2(v.x,1.-v.y)*size;
  vec3 deep=vec3(.13,.03,.22), mid=vec3(.33,.09,.48), bright=vec3(.62,.22,.78), pale=vec3(.9,.7,.95);
  vec3 col=vec3(0.); float al=0.;

  // the pool: swirling sludge with bubbles
  vec2 q=onGround(px);
  float d0=dist(px);
  float inPool=smoothstep(reach+.02,reach-.04,d0);
  if(inPool>0.){
    // the pool is seen at a slant, so a pattern in it is squashed into a few
    // pixels of height; sampled at a lower rate across, it stays smooth
    // draining: the sludge swirls round faster towards the middle
    float rr=length(q);
    float tw=drain*7.*(1.15-min(rr/max(reach,.05),1.));
    vec2 qs=mat2(cos(tw),-sin(tw),sin(tw),cos(tw))*q;
    vec2 qt=vec2(qs.x,qs.y*.3);
    float n=fbm(vec3(qt*1.5+vec2(t*.1,0.),t*.15));
    vec3 c=mix(deep,mid,n);
    float vein=pow(1.-abs(fbm(vec3(qt*2.,t*.2+4.))*2.-1.),3.);
    c+=bright*vein*.14;
    // bubbles: one per cell, they grow, shine and pop
    vec2 p=vec2(q.x*3.2,q.y*1.6); vec2 cell=floor(p); vec2 f=fract(p)-.5;
    float r1=hash(vec3(cell,1.));
    vec2 ctr=(vec2(hash(vec3(cell,2.)),hash(vec3(cell,3.)))-.5)*.4;
    float phase=fract(t*.45+r1);
    float rad=.4*sin(phase*3.14159)*step(.3,r1);
    float bd=length(f-ctr);
    float ring=smoothstep(.1,0.,abs(bd-rad));
    float fill=smoothstep(rad,rad-.04,bd);
    float spec=smoothstep(.07,0.,length(f-ctr-vec2(-.4,-.4)*rad))*step(bd,rad);
    float pop=smoothstep(.88,1.,phase)*step(.3,r1)*smoothstep(.08,0.,abs(bd-.4));
    c+=vec3(.9,.65,1.)*(ring*1.1+spec*1.2+pop*.7)+bright*fill*.45;
    c+=bright*smoothstep(reach-.15,reach,d0)*.18;               // the rim glows
    // spiral arms of foam turning into the drain, and the dark hole itself
    float ang=atan(q.y,q.x);
    float arms=pow(.5+.5*sin(ang*3.+rr*11.-t*4.),3.)*smoothstep(.0,.3,drain)*smoothstep(.05,.3,rr/max(reach,.05));
    c+=pale*arms*.28;
    float holeR=(.07+.13*drain)*smoothstep(.0,.25,drain)*min(reach*4.,1.);
    c=mix(c,vec3(.015,0.,.04),smoothstep(holeR,holeR*.45,rr)*smoothstep(0.,.2,drain));
    c+=bright*smoothstep(holeR*.5,holeR,rr)*smoothstep(holeR*1.9,holeR,rr)*.45*smoothstep(0.,.3,drain);
    col=c; al=inPool*.94;
  }

  // the wave on the edge, built up from the ground: the highest point that
  // still stands above this pixel is the one we see
  float cx=abs(px.x-ground.x)/ground.z;
  if(cx<1.5&&px.y>ground.y-FLAT*ground.z*1.5-hmax*1.5&&px.y<ground.y+FLAT*ground.z*1.5){
    // walk up from the ground; where the sludge stops is the surface we see
    float stepZ=hmax*1.5/32.;
    float prev=wave(px), root=-1.;
    for(int k=1;k<=32;k++){
      float z=float(k)*stepZ;
      float cur=wave(vec2(px.x,px.y+z))-z;
      if(prev>0.&&cur<=0.) root=z-stepZ+stepZ*prev/(prev-cur);   // between two steps, so no bands
      prev=cur;
    }
    if(root>0.){
      float zr=clamp(root/hmax,0.,1.);
      vec3 c=mix(deep*1.3,mid*1.3,smoothstep(0.,.5,zr));
      c=mix(c,bright,smoothstep(.4,1.,zr)*.6);
      c+=mid*(fbm(vec3(px*.09,t*.3))-.45)*1.1;
      c=mix(c,vec3(.8,.5,.9),smoothstep(.75,1.,zr)*.18);     // a shiny crest
      float on=smoothstep(0.,3.,root);      // it fades in as it rises out of the pool
      col=mix(col,c,on); al=mix(al,.97,on);
    }
  }

  // poisonous fumes rise from the pool
  float y=ground.y-px.y;
  if(y>0.){
    float a=cx/max(reach,.25);
    float f=fbm(vec3(cx*2.5,y*.018-t*.9,t*.2));
    float fume=smoothstep(.45,.8,f)*exp(-y/70.)*smoothstep(1.,.5,a)*smoothstep(0.,.4,t)*power*.5*smoothstep(0.,.3,reach);
    col=mix(col,vec3(.55,.2,.78),fume*(1.-al));
    al=al+fume*(1.-al);
  }
  al*=smoothstep(0.,.15,power);
  gl_FragColor=vec4(col*al,al);
}`;

/** The sludge renderer, or null when WebGL is not available. */
export function getOoze(): Ooze | null {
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
    drain: at("drain"),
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
      gl.uniform1f(loc.drain, u.drain);
      gl.uniform1f(loc.hmax, u.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
  });
}

/** Gives the WebGL context back; the next `getOoze` makes a new one. */
export function releaseOoze() {
  release?.();
  release = undefined;
  cache = undefined;
}
