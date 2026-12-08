// The Display is Ultra HD, mounted portrait.
const DISPLAY_W = 2160;
const DISPLAY_H = 3840;

// Ideal day (SPEC.md): temperature °F, wind mph, cloud %, humidity %.
const IDEAL_DAY = { t: 70, w: 3, c: 10, h: 0 };

// Reads a token from the @theme block in app.css.
function token(name) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

// ---------------------------------------------------------------------------
// Copied from reference/weld-shader-reference.js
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

// ---------------------------------------------------------------------------
// Sketch
// ---------------------------------------------------------------------------

// Places the full-screen plane; WELD_FRAG does all the drawing.
const WELD_VERT = `
attribute vec3 aPosition;
uniform mat4 uModelViewMatrix, uProjectionMatrix;
void main(){ gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(aPosition, 1.); }`;

// Cold to hot.
const HEAT_RAMP_TOKENS = [
  '--color-display-heat-1', '--color-display-heat-2', '--color-display-heat-3',
  '--color-display-heat-4', '--color-display-heat-5', '--color-display-heat-6',
  '--color-stainless-600', '--color-stainless-800',
];

// Shader uniform -> token
const STEEL_TOKENS = {
  uGround: '--color-display-ground',
  uGSheen: '--color-display-ground-sheen',
  uHi: '--color-display-ink',
  uSh: '--color-stainless-800',
  uOxide: '--color-stainless-800',
};

// p5 has its own uniform named uTint (image tint) and overwrites it on every draw.
// This renames ours at compile time, so WELD_FRAG stays as written.
const RENAME_TINT = '#define uTint uWeldTint\n';

let weldShader;
let heatRamp;
let steelColors;
let reducedMotion;
let travel = 0;
let drift = 0;
const cur = { ...IDEAL_DAY }; // the weather as drawn; eases toward the readings
let captionReadings;
let captionSaved;

// ---------------------------------------------------------------------------
// Saved weather (SPEC.md, "When live weather can't load")
// ---------------------------------------------------------------------------

const STORAGE_KEY = 'weld-saved-weather';
const WEEK_HOURS = 168;
const MIN_SAVED_HOURS = 24; // with fewer saved, the bundled week is used
const HOUR_MS = 60 * 60 * 1000;
const WEATHER_NAMES = {
  t: 'temperature_2m',
  w: 'wind_speed_10m',
  c: 'cloud_cover',
  h: 'relative_humidity_2m',
};

let savedReadings = []; // live readings saved on this computer: { time, t, w, c, h }, oldest first
let bundled = []; // the week in data/weather-snapshot.json, same shape
let savedLabelAnimations = [];
let wasPlayingSaved = false;

function loadHistory() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(stored)) savedReadings = stored;
  } catch (error) {
    console.warn('Saved weather could not be read.', error);
  }
}

async function loadBundledWeek() {
  try {
    const response = await fetch('data/weather-snapshot.json');
    if (!response.ok) throw new Error(`Snapshot answered ${response.status}`);
    const data = await response.json();
    bundled = data.time.map((time, i) => ({
      time: new Date(time).getTime(),
      ...Object.fromEntries(Object.entries(WEATHER_NAMES).map(([key, name]) => [key, data[name][i]])),
    }));
  } catch (error) {
    console.warn('The bundled weather week could not be loaded.', error);
  }
}

// Once an hour, while the Display shows live weather. Touchscreen settings are never saved.
// weather.js stays "live" and repeats its last reading when the network drops, so an hour
// is also skipped while offline, or when all four values match the last saved hour.
function saveLiveReading() {
  if (Weather.mode !== 'live' || !navigator.onLine) return;
  const time = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
  const last = savedReadings[savedReadings.length - 1];
  if (last && last.time >= time) return;
  const reading = { time };
  for (const [key, name] of Object.entries(WEATHER_NAMES)) {
    reading[key] = Weather.get(name, null);
    if (reading[key] === null) return;
  }
  if (last && Object.keys(WEATHER_NAMES).every((key) => reading[key] === last[key])) return;
  savedReadings = [...savedReadings, reading].filter((saved) => saved.time > time - WEEK_HOURS * HOUR_MS);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedReadings));
  } catch (error) {
    console.warn('The weather reading could not be saved.', error);
  }
}

function savedWeek() {
  return savedReadings.length >= MIN_SAVED_HOURS ? savedReadings : bundled;
}

function hourOfWeek(time) {
  const date = new Date(time);
  return date.getDay() * 24 + date.getHours();
}

// The saved hour matching the current weekday and hour, or the nearest one to it.
function savedHour(week) {
  const now = hourOfWeek(Date.now());
  const distance = (saved) => {
    const apart = Math.abs(hourOfWeek(saved.time) - now);
    return Math.min(apart, WEEK_HOURS - apart);
  };
  // Newest first, so a tie goes to the more recent reading.
  return week.reduceRight((best, saved) => (!best || distance(saved) < distance(best) ? saved : best), null);
}

// "Oct 4–10", or "Sep 28–Oct 4" across two months.
function dayRange(week) {
  const first = new Date(week[0].time);
  const last = new Date(week[week.length - 1].time);
  const day = (date) => date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  if (first.toDateString() === last.toDateString()) return day(first);
  const end = first.getMonth() === last.getMonth() ? last.getDate() : day(last);
  return `${day(first)}–${end}`;
}

// The label takes the readings' place: 1 s in, 5 s shown, 1 s out. Then the readings fade back in.
function showSavedLabel(week) {
  captionSaved.textContent = `Saved weather · ${dayRange(week)}`;
  savedLabelAnimations = [
    captionSaved.animate(
      [{ opacity: 0 }, { opacity: 1, offset: 1 / 7 }, { opacity: 1, offset: 6 / 7 }, { opacity: 0 }],
      7000,
    ),
    captionReadings.animate([{ opacity: 0 }, { opacity: 0, offset: 7 / 8 }, { opacity: 1 }], 8000),
  ];
}

// Ends the label early when the Display stops playing saved weather.
function hideSavedLabel() {
  savedLabelAnimations.forEach((animation) => animation.cancel());
  savedLabelAnimations = [];
}

// ---------------------------------------------------------------------------
// The weather in use, shared with the touchscreen
// ---------------------------------------------------------------------------

// Weather.get() gives touchscreen settings first, then live weather, then the saved hour.
// The Ideal day stands in only until the bundled week has loaded.
function weatherInUse() {
  const saved = savedHour(savedWeek()) || IDEAL_DAY;
  return Object.fromEntries(
    Object.entries(WEATHER_NAMES).map(([key, name]) => [key, Weather.get(name, saved[key])]),
  );
}

let sentToTouchscreen = '';

// Tells the touchscreen what the Display is using, by Open-Meteo name.
function sendDisplayWeather(weather, always = false) {
  const values = Object.fromEntries(Object.entries(WEATHER_NAMES).map(([key, name]) => [name, weather[key]]));
  const text = JSON.stringify(values);
  if (!always && text === sentToTouchscreen) return;
  sentToTouchscreen = text;
  Channel.send('display-weather', { values });
}

// Answer at once, even if the Display window is hidden and not drawing.
// weather.js registered first, so it has already applied the change.
for (const type of ['hello', 'weather-override', 'weather-live']) {
  Channel.on(type, () => sendDisplayWeather(weatherInUse(), true));
}

function setup() {
  createCanvas(DISPLAY_W, DISPLAY_H, WEBGL).parent('display');
  pixelDensity(1); // keeps the canvas at true Display size on high-density laptop screens
  noStroke();
  weldShader = createShader(WELD_VERT, RENAME_TINT + WELD_FRAG);
  heatRamp = HEAT_RAMP_TOKENS.flatMap((name) => hexToLinear(token(name)));
  steelColors = Object.entries(STEEL_TOKENS).map(([uniform, name]) => [uniform, hexToLinear(token(name))]);
  reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  captionReadings = document.getElementById('caption-readings');
  captionSaved = document.getElementById('caption-saved');
  loadHistory();
  loadBundledWeek();
}

// The caption band's readings line: the values driving the weld, rounded.
function showReadings({ t, w, c, h }) {
  const text = `${Math.round(t)}°F · Wind ${Math.round(w)} mph · Cloud ${Math.round(c)}% · Humidity ${Math.round(h)}%`;
  if (captionReadings.textContent !== text) captionReadings.textContent = text;
}

function draw() {
  const dt = deltaTime / 1000;

  saveLiveReading();

  // Saved weather stands in until live weather loads, and when it can't.
  const week = savedWeek();
  const playingSaved = (Weather.mode === 'loading' || Weather.mode === 'offline') && week.length > 0;
  if (playingSaved && !wasPlayingSaved) showSavedLabel(week);
  if (!playingSaved && wasPlayingSaved) hideSavedLabel();
  wasPlayingSaved = playingSaved;

  const target = weatherInUse();
  showReadings(target);
  sendDisplayWeather(target);

  // Mapping row: every change starts at once and settles within 2 seconds.
  const k = 1 - Math.exp((-dt * 4) / GLIDE_SECONDS);
  for (const key in cur) cur[key] += (target[key] - cur[key]) * k;
  const visuals = deriveVisuals(cur);

  const still = reducedMotion.matches;
  travel = (travel + dt * visuals.travel * (still ? REDUCED_MOTION_TRAVEL_SPEED : 1)) % 1000;
  if (!still) drift = (drift + dt) % 100000;

  shader(weldShader);
  weldShader.setUniform('uRes', [width * pixelDensity(), height * pixelDensity()]);
  weldShader.setUniform('uTravel', travel);
  weldShader.setUniform('uDrift', drift);
  for (const [key, uniform] of Object.entries(UNIFORMS)) {
    weldShader.setUniform(uniform, visuals[key]);
  }
  weldShader.setUniform('uHeat', heatRamp);
  for (const [uniform, color] of steelColors) {
    weldShader.setUniform(uniform, color);
  }
  weldShader.setUniform('uWeldTint', visuals.tint);
  plane(width, height);
}
