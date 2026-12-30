/**
 * A WebGL shader that draws an avalanche of powder snow: a billowing mass that
 * slides down both edges of the light beam, from the top corners to the ground, with a dense head
 * and a thinner trail, lit from above. One context at a time; call
 * `releaseSnow` when the effect is over, so the GPU memory is given back.
 */
export type SnowUniforms = {
  t: number;
  /** How far the head of the avalanche has come (0 = start, 1 = the ground). */
  front: number;
  /** 0-1: how thick the snow is. */
  power: number;
  /** Half the width of the light beam at the top, in pixels. */
  topHalf: number;
  /** The middle of the ground, and half its width, in pixels. */
  ground: [number, number, number];
  /** How thick the snow lies along the edge, in pixels. */
  height: number;
  /** Where the slope starts: its height on the screen, in pixels. */
  top: number;
};
type Snow = {
  render(w: number, h: number, u: SnowUniforms): HTMLCanvasElement | null;
};

let cache: Snow | null | undefined;
let release: (() => void) | undefined;

const VERTEX =
  "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}";

const FRAGMENT = `
precision highp float; varying vec2 v;
uniform float t, front, power, hmax, topA, topY; uniform vec2 size; uniform vec3 ground;
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
void main(){
  vec2 px=vec2(v.x,1.-v.y)*size;
  float side=px.x<ground.x?-1.:1.;
  float a=abs(px.x-ground.x);                      // the distance from the middle
  // the two edges of the light beam: wide at the top, as wide as the disc at the foot
  float u=clamp((px.y-topY)/max(ground.y-topY,1.),0.,1.3);   // 0 = top, 1 = the ground
  float edgeA=mix(topA,ground.z,clamp(u,0.,1.));
  float dh=edgeA-a;                                // pixels inside the beam's edge
  // a dense head, and a thinner trail of powder behind it
  float fr=smoothstep(front+.03,front-.12,u);
  float head=exp(-pow((u-front)*3.5,2.));
  float trail=smoothstep(front-1.1,front-.1,u);
  float end=smoothstep(1.3,1.1,u);
  vec3 p=vec3(a*.011,px.y*.02-t*2.4,t*.3+(side<0.?7.:0.));  // the noise is carried downwards
  float n=fbm(p);
  float T=hmax*(.5+.6*n)*(.7+2.2*head)*(.35+.65*trail)*fr*end*power;
  // the mass lies inside the beam along its edge, a little outside it too, with a soft underside
  float yn=(dh+.4*T)/max(1.4*T,1.);
  float under=smoothstep(-.4*T,-.05*T,dh)*step(px.y,ground.y+4.);
  float dens=smoothstep(1.05,.5,yn+(fbm(p*1.9+vec3(0.,3.,0.))-.5)*.7)*under*step(3.,T);
  // light from above
  float l=(fbm(p+vec3(.09,0.,0.))-n)*-5.;
  float lit=clamp(.7+l*.8+.35*yn,0.,1.);
  vec3 col=mix(vec3(.42,.66,.95),vec3(.9,.97,1.),lit);   // a cold blue
  col=mix(col,vec3(.8,.9,1.),smoothstep(.5,0.,yn)*.25);
  float al=dens*.5*smoothstep(0.,.2,power);
  gl_FragColor=vec4(col*al,al);
}`;

/** The snow renderer, or null when WebGL is not available. */
export function getSnow(): Snow | null {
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
    front: at("front"),
    power: at("power"),
    topA: at("topA"),
    topY: at("topY"),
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
      gl.uniform1f(loc.front, u.front);
      gl.uniform1f(loc.power, u.power);
      gl.uniform1f(loc.topA, u.topHalf);
      gl.uniform1f(loc.topY, u.top);
      gl.uniform1f(loc.hmax, u.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return canvas;
    },
  });
}

/** Gives the WebGL context back; the next `getSnow` makes a new one. */
export function releaseSnow() {
  release?.();
  release = undefined;
  cache = undefined;
}
