// reference/weld-shader-reference.js
// REFERENCE ONLY. Not loaded by any page. Do not import it; port from it.
//
// Source: the Figma shader fill "Weld bead — weather" (Stephen's 2026 Fall MATC library,
// version 707a691f4d43edcfe598b3d3f37173dc73f018f0), as ported line for line to WebGL GLSL
// for the Lovable v3 sketch (Dec 1, 2026, with dull black = stainless/800).
// It is the shader that renders the 20 reference frames in design/study-*.png.
//
// The Mapping table in SPEC.md says WHAT each row does. This file holds the exact numbers
// behind those words. When a row is built, take its math from deriveVisuals() below.
//
// Where each SPEC.md mapping row lives in deriveVisuals():
//   Temperature 70–100°F, heat-tint color ......... hot, heatPos, tint, heatS, swirl
//   Temperature 30–70°F, heat-tint color .......... cold, heatPos, tint
//   Temperature 30–100°F, tint spreading .......... haloW, haloS
//   Temperature 30–70°F, cold weld shape .......... cold, beadW, domeH, toeExp, rough, beadSheen, toeDark
//   Temperature 70–100°F, hot weld shape .......... hot, beadW, domeH, toeExp, ripAmp, crust, beadSheen
//   Wind 0–55 mph, space between beads ........... W, spacing, arc, jitter, travel
//   Wind 5–55 mph, pinholes ...................... pw (shared porosity curve P, poreDens)
//   Cloud 0–10%, plate shine ..................... clear, sheen
//   Cloud 10–100%, mill scale .................... C, scaleAmt
//   Cloud 10–100%, spatter ....................... spatAmt
//   Cloud 10–100%, brushed lines and shine ....... brush, sheen
//   Humidity 0–100%, pinholes .................... ph (shared porosity curve P, poreDens)
//   All inputs, settle within 2 seconds .......... GLIDE_SECONDS and the easing in frame()
//
// Ideal day (SPEC.md): 70°F, wind 3 mph (inside 0–5), cloud 10%, humidity 0%.
//
// Colors: every color below is an app.css token. Read them with token() in sketch.js;
// do not type the hex values in.
//   HEAT_RAMP (cold → hot): --color-display-heat-1 … --color-display-heat-6,
//                           --color-stainless-600 (gray), --color-stainless-800 (dull black)
//   STEEL.ground    = --color-display-ground
//   STEEL.sheen     = --color-display-ground-sheen
//   STEEL.highlight = --color-display-ink
//   STEEL.shadow    = --color-stainless-800
//   STEEL.oxide     = --color-stainless-800
// The shader expects linear-light colors (see hexToLinear) and writes sRGB (pow 1/2.2) at the end.

// ---------------------------------------------------------------------------
// Mapping math (same as the Figma shader fill's render() function)
// ---------------------------------------------------------------------------

const GLIDE_SECONDS = 2; // SPEC.md: every change starts at once and settles within 2 seconds
const REDUCED_MOTION_TRAVEL_SPEED = 0.15;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = (a, b, x) => a + (b - a) * x;
const sstep = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c); };

// v = { t: °F, w: mph, c: % cloud, h: % humidity }
function deriveVisuals(v) {
  // Temperature, 30°F to 100°F. Below 70°F: cold weld. Above 70°F: overheating. Held past the ends.
  const cold = clamp01((70 - v.t) / 40);
  const hot = clamp01((v.t - 70) / 30);
  const heatPos = 0.08 * (1 - cold) + 0.92 * hot;
  const tint = cold > 0 ? lerp(0.3, 0.03, cold) : lerp(0.3, 1.0, hot);
  const haloW = cold > 0 ? lerp(0.02, 0.004, cold) : lerp(0.02, 0.2, hot);
  const haloS = cold > 0 ? lerp(0.25, 0.0, cold) : lerp(0.25, 1.0, hot);
  const heatS = 0.06 + 0.25 * hot;
  const swirl = 0.03 + 0.07 * hot;
  const beadW = 0.18 + 0.07 * hot - 0.06 * cold;
  const domeH = 1.0 + 0.7 * cold - 0.45 * hot;
  const toeExp = 0.85 - 0.45 * cold + 0.15 * hot;
  const ripAmp = 1.0 - 0.6 * sstep((hot - 0.5) / 0.5);
  const crust = sstep((hot - 0.75) / 0.25);
  const rough = 0.12 + 0.88 * cold;
  const beadSheen = cold > 0 ? lerp(1.0, 1.15, cold) : lerp(1.0, 0.12, sstep((hot - 0.55) / 0.45));
  const toeDark = 0.3 + 0.4 * cold;

  // Wind, 0 to 55 mph. 0–5 mph: tight, evenly stacked beads. Above 5 mph: beads spread apart,
  // spacing turns uneven, crescents flatten; porosity starts. Held at 55 mph.
  const W = clamp01((v.w - 5) / 50);
  const spacing = lerp(0.03, 0.09, W);
  const arc = lerp(0.9, 0.3, W);
  const jitter = 0.6 * W;
  const travel = lerp(0.004, 0.02, W);

  // Cloud: 10% is cleanest; clearer adds a little shine; more cloud adds mill scale and spatter.
  const C = clamp01((v.c - 10) / 90);
  const clear = clamp01((10 - v.c) / 10);
  const scaleAmt = sstep(C);
  const brush = lerp(1.0, 0.35, C);
  const sheen = lerp(1.0, 0.3, C) + 0.15 * clear;
  const spatAmt = Math.pow(C, 1.2);

  // Porosity: humidity and wind share one curve, so they don't double up.
  const ph = Math.pow(clamp01(v.h / 100), 2.2);
  const pw = Math.pow(W, 1.5);
  const P = 1 - (1 - ph) * (1 - pw);
  const poreDens = 0.5 * Math.pow(P, 1.3);

  return {
    jitter, heatPos, heatS, swirl, haloW, haloS, tint, spacing, arc,
    brush, sheen, scaleAmt, poreDens, rough, beadW, sway: 0.012, domeH,
    cold, hot, spatAmt, crust, ripAmp, toeExp, beadSheen, toeDark, travel,
  };
}

// deriveVisuals() key -> shader uniform
const UNIFORMS = {
  jitter: "uJitter", heatPos: "uHeatPos", heatS: "uHeatS", swirl: "uSwirl", haloW: "uHaloW", haloS: "uHaloS",
  tint: "uTint", spacing: "uSpacing", arc: "uArc", brush: "uBrush", sheen: "uSheen", scaleAmt: "uScale",
  poreDens: "uPores", rough: "uRough", beadW: "uBeadW", sway: "uSway", domeH: "uDomeH", cold: "uCold",
  hot: "uHot", spatAmt: "uSpat", crust: "uCrust", ripAmp: "uRipAmp", toeExp: "uToeExp",
  beadSheen: "uBeadSheen", toeDark: "uToeDark",
};

// sRGB hex -> linear light, for the color uniforms
function hexToLinear(hex) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c) => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
  return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)];
}

// ---------------------------------------------------------------------------
// How the Lovable sketch ran it each frame (for reference)
// ---------------------------------------------------------------------------
// - cur = { t, w, c, h } eases toward the target weather every frame:
//     k = 1 - Math.exp((-dt * 4) / GLIDE_SECONDS);  cur[key] += (target[key] - cur[key]) * k
//   (this is the "All inputs: settles within 2 seconds" row)
// - travel = (travel + dt * visuals.travel * (reducedMotion ? REDUCED_MOTION_TRAVEL_SPEED : 1)) % 1000
//   drift  = (drift + dt) % 100000, paused when reduced motion is on
// - Uniforms set every frame: uRes (canvas size in pixels), uTravel, uDrift, and every UNIFORMS entry.
// - Set once: uHeat[8] (HEAT_RAMP), uGround, uGSheen, uHi, uSh, uOxide (STEEL), all as linear colors.
// - Draws one full-screen triangle with this vertex shader:
//     attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }
// - The Lovable sketch capped the drawing size at 3,600,000 pixels and scaled up. The Display is
//   2160 x 3840 (8.3 million pixels). If it runs slowly, ask Stephen before choosing a cap.

// ---------------------------------------------------------------------------
// Fragment shader (GLSL ES 1.00, WebGL 1 style)
// ---------------------------------------------------------------------------
const WELD_FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTravel, uDrift;
uniform float uJitter, uHeatPos, uHeatS, uSwirl, uHaloW, uHaloS, uTint, uSpacing, uArc;
uniform float uBrush, uSheen, uScale, uPores, uRough, uBeadW, uSway, uDomeH;
uniform float uCold, uHot, uSpat, uCrust, uRipAmp, uToeExp, uBeadSheen, uToeDark;
uniform vec3 uHeat[8];
uniform vec3 uGround, uGSheen, uHi, uSh, uOxide;

float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+17.1));}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int k=0;k<4;k++){s+=a*vn(p);p=p*2.03+11.7;a*=.5;}return s;}
vec2 cellv(vec2 p){vec2 i=floor(p),f=fract(p);float d=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(float(x),float(y));vec2 o=h22(i+g);
    float dd=length(g+o-f);if(dd<d){d=dd;id=h21(i+g+3.3);}}return vec2(d,id);}

vec3 heatRamp(float x0){float x=clamp(x0,0.,1.)*7.;vec3 c=uHeat[0];
  for(int k=1;k<8;k++){c=mix(c,uHeat[k],clamp(x-float(k-1),0.,1.));}return c;}

// Bead position along its length. Above 5 mph the spacing turns uneven (uJitter); one-directional,
// so beads never overlap or run backward.
float beadS(float y,float hw,float xr2){
  float s=(y+uTravel+uArc*hw*(1.-xr2))/uSpacing;
  s+=uJitter*(vn(vec2(2.3,s*.6))-.5)*1.4;
  return s;}
float beadCenter(float y){return .5+uSway*sin(y*1.7+uDrift*.07)+uSway*.5*sin(y*4.1-uDrift*.05);}
float beadHalf(float y){
  float r=(vn(vec2(3.1,y*14.))-.5)*.28+(vn(vec2(7.7,y*41.))-.5)*.12;
  float rope=uCold*.16*sin(y*38.+vn(vec2(1.3,y*6.))*4.);
  return uBeadW*.5*(1.+uRough*r+rope);}
float beadH(vec2 p){
  float hw=beadHalf(p.y);float d=(p.x-beadCenter(p.y))/hw;
  if(abs(d)>=1.)return 0.;
  float prof=pow(1.-d*d,uToeExp);
  float s=beadS(p.y,hw,d*d);
  s+=uRough*(vn(p*90.)-.5)*.5;
  float r=fract(s);
  float rip=pow(r,1.6)*smoothstep(1.,.86,r);
  float hh=uDomeH*(prof*.55+prof*.32*uRipAmp*rip)+uRough*.03*(vn(p*160.)-.5);
  if(uCrust>.001){vec2 cv=cellv(p*190.);hh+=uCrust*.07*prof*smoothstep(.05,.5,cv.x);}
  return hh;}

void main(){
  vec3 L=normalize(vec3(-.45,.6,.75));
  vec2 uv=gl_FragCoord.xy/uRes;
  float H=uRes.y/uRes.x;
  vec2 p=vec2(uv.x,uv.y*H);
  float yN=uv.y;

  // ground: brushed stainless
  float streak=fbm(vec2(p.x*3.,p.y*420.))*.7+vn(vec2(p.x*12.,p.y*1400.))*.3;
  float sheenB=.5+.5*sin(p.x*2.1+p.y*.9+uDrift*.03)*cos(p.y*1.3-uDrift*.02);
  vec3 g=mix(uGround,uGSheen,sheenB*uSheen);
  g*=1.+(streak-.5)*.55*uBrush;

  // mill scale on the plate
  float pn=fbm(p*vec2(3.,4.5)+5.)+.18*fbm(p*18.+2.);
  float patchA=smoothstep(.78-.42*uScale,.92-.42*uScale,pn)*uScale;
  vec2 ce=cellv(p*vec2(70.,90.)+fbm(p*12.)*1.5);
  float flakeTone=mix(.72,1.15,ce.y)*(.9+.2*vn(p*260.));
  vec3 scaleCol=mix(uSh,uOxide,smoothstep(.3,.7,ce.y))*flakeTone;
  float chip=smoothstep(.965,.995,ce.y)*patchA;
  float edgeV=smoothstep(.12,0.,ce.x)*.10;
  g=mix(g,scaleCol*(1.+edgeV),patchA*.88);
  g=mix(g,uGSheen,chip*.35);

  // bead
  float cx=beadCenter(p.y),hw=beadHalf(p.y);
  float dx=abs(p.x-cx);
  float hgt=beadH(p);
  float ep=1.2/uRes.x;
  vec3 nrm=normalize(vec3(-(beadH(p+vec2(ep,0.))-hgt)/ep*.02,-(beadH(p+vec2(0.,ep))-hgt)/ep*.02,1.));
  float diff=clamp(dot(nrm,L),0.,1.);
  float spec=pow(clamp(dot(reflect(-L,nrm),vec3(0.,0.,1.)),0.,1.),mix(12.,40.,uSheen))*uBeadSheen;
  float inside=1.-smoothstep(hw*.97,hw*1.01,dx);

  float sw=fbm(vec2(p.x*5.,p.y*3.)+vec2(uDrift*.015,-uDrift*.01));
  float hp=uHeatPos+(yN-.5)*uHeatS+(sw-.5)*2.*uSwirl;
  float xr=(p.x-cx)/hw;
  float rip=fract(beadS(p.y,hw,xr*xr));
  vec3 crest=heatRamp(hp-.03+.05*sin(rip*6.283));
  vec3 trough=heatRamp(hp+.08)*.55;
  vec3 steelB=mix(uGround,uHi,.65);
  float lit=smoothstep(.25,.95,diff);
  vec3 heatB=mix(trough,crest,lit);
  vec3 bcol=mix(mix(uSh,steelB,lit),heatB,uTint);
  bcol*=.4+.85*diff;
  bcol+=spec*mix(uHi,crest,.35)*1.1;
  if(uCrust>.001){
    vec2 cc=cellv(p*190.);
    vec3 grain=mix(uOxide*.7,uSh*.9,cc.y)*(.75+.5*diff);
    bcol=mix(bcol,grain,uCrust*.65*smoothstep(0.,.45,cc.x));
  }
  bcol=mix(bcol,bcol*.75+scaleCol*.2,patchA*.3);

  // heat tint bleeding into the plate, dark toe line, cold-weld cast shadow
  float outd=max(dx-hw,0.);
  float halo=exp(-pow(outd/max(uHaloW,.001),1.4))*(1.-inside);
  halo*=.75+.5*(fbm(p*vec2(8.,4.)+uDrift*.01)-.3);
  vec3 hcol=heatRamp(hp-.1-outd/max(uHaloW,.001)*.15);
  vec3 tinted=mix(g,g*.5+hcol*.7*(.6+.6*streak),clamp(halo*uHaloS,0.,1.));
  tinted*=1.-uToeDark*exp(-outd*mix(400.,900.,uCold))*(1.-inside);
  float sideD=p.x-(cx+hw);
  float castSh=sideD>0.?uCold*.45*exp(-sideD*90.):0.;
  tinted*=1.-castSh;

  vec3 col=mix(tinted,bcol,inside);

  // porosity (humidity + wind share one curve)
  float near=1.-smoothstep(hw*1.15,hw*1.15+uBeadW*.6,dx);
  vec2 q=p*62.;vec2 qi=floor(q),qf=fract(q);
  float clump=smoothstep(.3,.75,fbm(p*vec2(6.,9.)+31.));
  float dens=uPores*mix(.08,1.,inside)*mix(.35,1.6,clump);
  float pr=h21(qi+.7);
  if(pr<dens*near){
    vec2 pc=.25+.5*h22(qi+2.1);
    float rad=mix(.1,.3,pow(h21(qi+5.3),2.))*(1.+.6*uPores);
    float el=1.+1.4*step(.82,h21(qi+8.8));
    vec2 dv=(qf-pc)*vec2(1.,1./el);
    float pd=length(dv)/rad;
    float pit=1.-smoothstep(.7,1.,pd);
    float wallLit=.5+.5*dot(normalize(dv+vec2(.0001,0.)),vec2(.6,-.8));
    float rim=smoothstep(.75,1.,pd)*(1.-smoothstep(1.,1.3,pd));
    col=mix(col,uSh*(.25+.25*wallLit*(1.-smoothstep(0.,.7,pd))),pit*.9);
    col+=rim*.14*uHi*(1.-wallLit*.6);
  }

  // spatter droplets (cloud cover), clustered near the weld
  float sMask=0.;vec3 sCol=vec3(0.);float sShadow=0.;
  if(uSpat>.001){
    vec2 sp=p*30.;vec2 si=floor(sp),sf=fract(sp);
    for(int yy=-1;yy<=1;yy++)for(int xx=-1;xx<=1;xx++){
      vec2 gg=vec2(float(xx),float(yy));
      vec2 cid=si+gg;
      vec2 o=h22(cid+4.4);
      vec2 cpos=(cid+o)/30.;
      float bd=max(abs(cpos.x-beadCenter(cpos.y))-uBeadW*.5,0.);
      float prob=uSpat*(.05+.95*exp(-bd/.06));
      if(h21(cid+9.1)<prob*.5){
        float rr=mix(.07,.36,pow(h21(cid+2.7),2.5));
        vec2 v=(sf-(gg+o))/rr;
        float r2=dot(v,v);
        if(r2<1.){
          float nz=sqrt(1.-r2);
          vec3 nn=normalize(vec3(v.x,v.y,nz));
          float dif=max(dot(nn,L),0.);
          float sp2=pow(max(dot(reflect(-L,nn),vec3(0.,0.,1.)),0.),24.);
          vec3 steelBall=mix(uGround,uHi,.3);
          vec3 base=mix(steelBall,uOxide,h21(cid+6.6)*.7)*mix(.85,1.15,h21(cid+1.9));
          sCol=base*(.3+1.*dif)+sp2*.75*uHi;
          sMask=1.;
        } else {
          vec2 vs=v-vec2(.45,-.6);
          if(dot(vs,vs)<1.) sShadow=max(sShadow,.4);
        }
      }
    }
  }
  col*=1.-sShadow*(1.-sMask);
  col=mix(col,sCol,sMask);

  col=clamp(col,uSh*mix(.85,.3,max(inside,sMask)+halo*uHaloS),uHi*mix(1.,1.12,max(inside,sMask)));
  gl_FragColor=vec4(pow(col,vec3(1./2.2)),1.);
}`;
