import { COLS, MAX_PARTS, ROWS } from './pieces.ts';
export const RING = 5,
  ALONG = 14,
  HAIRS = 9,
  HAIR_STEPS = 3;
export const ROPE_NODES = 64,
  ROPE_ROWS = 24,
  ROPE_ALONG = 720;

export const UNDYED = '#f1e8d6'; // wool before anybody knows what it is

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
#define PI 3.14159265
uniform mat4 u_mvp; uniform mat4 u_sun; uniform vec3 u_light;
uniform vec2 u_cell; uniform float u_time; uniform float u_round; uniform float u_still;
uniform vec4 u_part[${MAX_PARTS}];   // unpicked stitches, picked out 0..1, thinness 0..1, is running
uniform vec4 u_kind[${MAX_PARTS}];   // radius, hair length, disorder, light let through
uniform float u_cast;                // how many stitches are on, counted from the hem, there and back
uniform vec2 u_dye;                  // how far colour has climbed from the hem (0..1), and 1 when it is still climbing
uniform vec3 u_undyed; uniform float u_since; uniform float u_fresh[${MAX_PARTS}];
uniform float u_morph; uniform float u_quiet; uniform float u_monthSel; uniform float u_airMonth;
uniform sampler2D u_disp; uniform sampler2D u_glow;
uniform vec3 u_lamp;
const vec2 GRID = vec2(${COLS}., ${ROWS}.);
float hash(float n){ return fract(sin(n*127.1+3.7)*43758.5453); }
vec3 dispAt(vec2 g){
  vec2 p = clamp(g/2., vec2(0.), vec2(24.999,63.999)); ivec2 i = ivec2(p); vec2 f = p-vec2(i);
  f = f*f*(3.-2.*f);
  return mix(mix(texelFetch(u_disp,i,0).xyz, texelFetch(u_disp,i+ivec2(1,0),0).xyz,f.x),
             mix(texelFetch(u_disp,i+ivec2(0,1),0).xyz, texelFetch(u_disp,i+ivec2(1,1),0).xyz,f.x),f.y);
}
// Grid position (in stitches, row 0 on top) to page pixels, y up, with the corners of a phone.
vec2 place(vec2 g){
  vec2 p = vec2(g.x-GRID.x*.5, GRID.y*.5-g.y)*u_cell;
  if(u_round > 0.){
    vec2 h = GRID*u_cell*.5; float dy = max(0., abs(p.y)-(h.y-u_round));
    p.x *= (h.x-u_round+sqrt(max(0.,u_round*u_round-dy*dy)))/h.x;
  }
  return p;
}
float castAt(vec2 cell){ float r = GRID.y-1.-cell.y; return r*GRID.x+(mod(r,2.) < .5 ? cell.x : GRID.x-1.-cell.x); }
float dyed(vec2 cell, float seed){
  if(u_dye.y < .5) return 1.;
  float up = (GRID.y-cell.y)/GRID.y, x = cell.x;
  float wick = .045*sin(x*.31+1.3)+.03*sin(x*.83+4.)+.018*sin(x*2.1)+(seed-.5)*.05;
  return smoothstep(0.,.07,u_dye.x*1.22-.08-up+wick);
}
float dim(float order, float part_lit, float fresh){ return max(u_quiet*(1.-part_lit), u_since*.84*step(fresh,order)); }
float breath(vec2 p){ return u_still*(3.2*sin(p.y*.011+u_time*.8+sin(p.x*.013))+1.6*sin(p.x*.021-u_time*.6)); }
`;

const STITCH_FN = `
layout(location=0) in vec2 a_ring;
layout(location=1) in vec4 i_seat;   // column and row by place, column and row by time
layout(location=2) in vec4 i_who;    // part, order, seed, month
layout(location=3) in vec4 i_wool;   // colour, 1 knit or 0 purl
struct Yarn { vec3 pos; vec3 T; vec3 N; vec3 B; float r; vec2 g; float depth; bool gone; };
float eased(float x){ return x<.5?4.*x*x*x:1.-pow(-2.*x+2.,3.)*.5; }
Yarn yarn(float s){
  Yarn y; int k = int(i_who.x); vec4 st = u_part[k]; float seed = i_who.z, wet = dyed(i_seat.xy,seed);
  vec4 kind = mix(vec4(.212,.8,0.,0.),u_kind[k],wet);
  float left = i_who.y - st.x;
  float on = u_cast-castAt(i_seat.xy);
  y.gone = left < 0. || on < 0.;
  float wait = (i_seat.w/GRID.y)*.55 + seed*.18;
  float m = eased(clamp((u_morph*1.73-wait)/1., 0., 1.));
  float fly = sin(m*PI);
  float loose = st.w*exp(-max(left,0.)/7.) + (u_cast < 6399. ? 1.1*exp(-max(on,0.)/16.) : 0.);
  float side = mix(mix(1.,i_wool.w*2.-1.,step(.5,wet)), 1., step(.5,m));
  vec2 c = u_cell; float t = s*2.*PI;
  float h = (.86 + loose*.35)*c.y, ax = .205*c.x, dz = .165*c.x*side;
  vec3 p = vec3((s-.5)*c.x + ax*sin(2.*t), -h*cos(t), -dz*cos(2.*t));
  vec3 d = vec3(c.x + ax*4.*PI*cos(2.*t), h*2.*PI*sin(t), dz*4.*PI*sin(2.*t));
  // Felted wool has lost its order.
  float mess = kind.z*(1.-m);
  vec3 j = vec3(hash(seed*91.)-.5, hash(seed*57.)-.5, hash(seed*23.)-.3);
  p += mess*j*vec3(.45,.5,.55)*c.x; float a = mess*(hash(seed*13.)-.5)*1.5 + fly*(seed-.5)*7.;
  mat2 R = mat2(cos(a),sin(a),-sin(a),cos(a)); p.xy = R*p.xy; d.xy = R*d.xy;
  vec2 gA = i_seat.xy+.5, gB = i_seat.zw+.5;
  vec2 g = mix(gA,gB,m);
  vec2 q = mix(place(gA),place(gB),m);
  y.g = g + vec2(p.x/c.x, -p.y/c.y);
  vec3 u = dispAt(g);
  p.z += loose*c.x*.9 + st.y*c.x*.55*(1.-m) + fly*(40.+130.*seed);
  p.xy += fly*vec2(sin(seed*40.)*46., 30.*cos(seed*31.));
  y.depth = (-dz*cos(2.*t))/(.165*c.x);
  y.pos = vec3(q,0.) + p + u; y.pos.z += breath(q);
  y.r = c.x*kind.x*(1.-.62*st.z)*(1.+.1*st.y);
  y.T = normalize(d); y.B = normalize(cross(y.T, vec3(0.,0.,1.)+vec3(1e-4))); y.N = cross(y.B,y.T);
  return y;
}
`;

const LIGHTING = `
uniform highp sampler2DShadow u_shadow;
float lit(vec3 w, float bias){
  vec4 s = u_sun*vec4(w,1.); vec3 c = s.xyz*.5+.5; c.z -= bias;
  vec2 px = 1./vec2(textureSize(u_shadow,0)); float v = 0.;
  v += texture(u_shadow, c+vec3(px*vec2(-.6,-.9),0.)); v += texture(u_shadow, c+vec3(px*vec2(.9,-.5),0.));
  v += texture(u_shadow, c+vec3(px*vec2(.5,.9),0.));   v += texture(u_shadow, c+vec3(px*vec2(-.9,.6),0.));
  return v*.25;
}
vec3 wool(vec3 col, vec3 n, float ao, float sh, vec3 glow, vec2 toward){
  float l = dot(n,u_light), diff = clamp((l+.32)/1.32,0.,1.); diff *= diff*.35+.65;
  float rim = pow(1.-clamp(n.z,0.,1.),2.4);
  vec3 c = col*(diff*mix(.16,1.,sh)*2.15*vec3(1.05,1.,.93) + vec3(.20,.23,.31)*ao*(.55+.45*n.y));
  c *= mix(.30,1.,ao);
  c += (col*.7+.05)*rim*.34*(.35+.65*sh)*ao;
  c += (col*1.15+.10)*u_lamp*glow*(.22+1.5*max(0.,dot(n.xy,toward))*(1.2-n.z));
  return c;
}
vec3 finish(vec3 c){ c = c/(1.+max(0.,max(c.r,max(c.g,c.b))-.82)*.62); return pow(max(c,0.), vec3(1./2.2)); }
vec2 glowDir(vec2 uv){
  vec2 e = vec2(1.2/50.,1.2/128.);
  vec2 d = vec2(texture(u_glow,uv+vec2(e.x,0.)).r-texture(u_glow,uv-vec2(e.x,0.)).r,
                texture(u_glow,uv-vec2(0.,e.y)).r-texture(u_glow,uv+vec2(0.,e.y)).r);
  return d/(length(d)+.03);
}
`;

export const SHADERS = {
  stitch: [
    `${COMMON}${STITCH_FN}
out vec3 v_pos, v_n, v_t, v_col; out vec2 v_uv, v_g; out vec4 v_mix; flat out float v_seed;
void main(){
  Yarn y = yarn(a_ring.x); float th = a_ring.y*2.*PI;
  if(y.gone){ gl_Position = vec4(2.,2.,2.,1.); return; }
  vec3 n = cos(th)*y.N + sin(th)*y.B; v_pos = y.pos + n*y.r;
  float wet = dyed(i_seat.xy,i_who.z); v_n = n; v_t = y.T; v_col = mix(u_undyed,i_wool.rgb,wet)*(1.-.35*wet*(1.-wet)*4.); v_uv = vec2(a_ring.x, a_ring.y); v_g = y.g/GRID; v_seed = i_who.z;
  int k = int(i_who.x);
  float inMonth = u_monthSel < 0. ? 1. : step(abs(i_who.w-u_monthSel), .5);
  float hush = mix(dim(i_who.y,u_part[k].y,u_fresh[k]), .62*(1.-inMonth), step(.5,u_morph));
  v_mix = vec4(clamp(.62+.42*y.depth+dot(n,vec3(0.,0.,.35)),0.,1.), hush, max(u_kind[k].w,u_part[k].z), u_part[k].y);
  gl_Position = u_mvp*vec4(v_pos,1.);
}`,
    `${COMMON}${LIGHTING}
in vec3 v_pos, v_n, v_t, v_col; in vec2 v_uv, v_g; in vec4 v_mix; flat in float v_seed; out vec4 o;
void main(){
  vec3 n = normalize(v_n), t = normalize(v_t), b = cross(n,t);
  float ply = v_uv.y*2.*PI*1.5 + v_uv.x*11.;
  float strand = sin(ply*2.); n = normalize(n + b*cos(ply*2.)*.34 + t*cos(ply*2.)*.16);
  float fibre = hash(floor((v_uv.y*9.+v_uv.x*5.)*3.)+v_seed*50.);
  vec3 col = v_col*(.80+.18*strand+.16*fibre)*(.9+.2*v_seed);
  float ao = v_mix.x*v_mix.x*(3.-2.*v_mix.x);
  vec4 g = texture(u_glow, v_g); vec2 dir = glowDir(v_g);
  float sh = lit(v_pos, .0016);
  vec3 c = wool(col,n,ao,sh,vec3(g.r*1.05+g.g*.28),dir);
  c += (col*.8+.06)*u_lamp*v_mix.z*(1.-ao*.7)*.75;
  c *= 1.+.22*v_mix.w;
  float grey = dot(c,vec3(.3,.55,.15)); c = mix(c, mix(vec3(grey),c,.55)*.36, v_mix.y);
  o = vec4(finish(c),1.);
}`,
  ],
  stitchShadow: [
    `${COMMON}${STITCH_FN}
void main(){ Yarn y = yarn(a_ring.x); float th = a_ring.y*2.*PI;
  if(y.gone){ gl_Position = vec4(2.,2.,2.,1.); return; }
  gl_Position = u_sun*vec4(y.pos+(cos(th)*y.N+sin(th)*y.B)*y.r,1.); }`,
    `${COMMON} void main(){}`,
  ],
  hair: [
    `${COMMON}${STITCH_FN}
uniform vec2 u_px; out vec4 v_c; out vec2 v_g;
void main(){
  float id = floor(a_ring.x), u = fract(a_ring.x)*1.25, edge = a_ring.y; int k = int(i_who.x);
  float seed = i_who.z*37.+id*1.7;
  Yarn y = yarn(fract(.12+id/${HAIRS}.+hash(seed)*.15));
  float len = u_cell.x*u_kind[k].y*(.5+.8*hash(seed+2.)*hash(seed+12.)*1.6)*(1.-.4*u_part[k].z);
  if(y.gone || len < .3){ gl_Position = vec4(2.,2.,2.,1.); return; }
  float th = (hash(seed+4.)-.5)*3.6; vec3 n = cos(th)*y.N+sin(th)*y.B; n.z = abs(n.z)*.4+.10;
  vec3 dir = normalize(n+y.T*(hash(seed+5.)-.5)*2.2), curl = vec3(hash(seed+6.)-.5,hash(seed+7.)-.62,hash(seed+8.)-.3)*1.7;
  vec3 p = y.pos+n*y.r*.8+len*(dir*u+curl*u*u), q = p+len*(dir+2.*curl*u)*.05;
  vec4 a = u_mvp*vec4(p,1.), z = u_mvp*vec4(q,1.); vec2 s = (z.xy/z.w-a.xy/a.w)/u_px; s = normalize(s+1e-5);
  a.xy += vec2(-s.y,s.x)*edge*u_px*mix(.62,.3,u)*a.w; gl_Position = a;
  float inMonth = u_monthSel < 0. ? 1. : step(abs(i_who.w-u_monthSel), .5);
  float hush = mix(dim(i_who.y,u_part[k].y,u_fresh[k]), .62*(1.-inMonth), step(.5,u_morph));
  v_g = y.g/GRID; v_c = vec4(mix(u_undyed,i_wool.rgb,dyed(i_seat.xy,i_who.z))*1.15+.05, (.60-.46*u)*(1.-.7*hush));
}`,
    `${COMMON}${LIGHTING} in vec4 v_c; in vec2 v_g; out vec4 o;
void main(){ vec4 g = texture(u_glow,v_g); vec3 c = v_c.rgb*(.85*vec3(1.05,1.,.93)+u_lamp*(g.r*1.9+g.g*.3)); o = vec4(finish(c),1.)*v_c.a; }`,
  ],
  knot: [
    `${COMMON}
layout(location=0) in vec2 a_ring; layout(location=1) in vec4 i_seat; layout(location=2) in vec4 i_who; layout(location=3) in vec4 i_wool;
#ifdef SHADOW
#else
out vec3 v_pos,v_n,v_col; out vec2 v_uv,v_g; out float v_hush;
#endif
#ifdef BOBBLE
vec3 nub(float a, float b){ return vec3(sin(a)*cos(b), sin(a)*sin(b)*.92, cos(a)); }
#endif
vec3 trefoil(float t){ return vec3(sin(t)+2.*sin(2.*t), cos(t)-2.*cos(2.*t), -1.25*sin(3.*t)); }
void main(){
  int k = int(i_who.x); float t = a_ring.x*2.*PI, th = a_ring.y*2.*PI, a = i_who.z*6.28, size = u_cell.x*i_who.y
#ifndef BOBBLE
    *(1.-smoothstep(.05,.5,u_morph))*step(u_part[k].x,i_who.w)
#endif
    ;
  size *= step(castAt(floor(i_seat.xy+.5)),u_cast)*dyed(floor(i_seat.xy+.5),i_who.z);
  if(size < .01){ gl_Position = vec4(2.,2.,2.,1.); return; }
  mat2 R = mat2(cos(a),sin(a),-sin(a),cos(a));
  vec2 g = i_seat.xy+.5, q = place(g); float drop = 0.;
#ifdef BOBBLE
  float mt = clamp(u_morph*1.73-(i_seat.w/GRID.y)*.55-i_who.z*.18,0.,1.); mt = mt*mt*(3.-2.*mt);
  g = mix(g,i_seat.zw+.5,mt); q = mix(q,place(i_seat.zw+.5),mt);
  size *= 1.-.12*u_part[k].z; float gone = u_part[k].x-i_who.w;
  if(gone > 0.){ drop = gone; q += vec2((i_who.z-.5)*gone*3.2, -.028*gone*gone+gone*1.4*i_who.z); if(gone > 260.){ gl_Position = vec4(2.,2.,2.,1.); return; } }
  vec3 n = nub(a_ring.x*PI, th), p = n*3.1; n = normalize(n);
  if(drop > 0.){ float w2 = drop*.05*(i_who.z-.5); mat2 W = mat2(cos(w2),sin(w2),-sin(w2),cos(w2)); p.xy = W*p.xy; n.xy = W*n.xy; }
  vec3 w = vec3(q,0.)+(drop > 0. ? vec3(0.,0.,u_cell.x*(.6+min(drop*.12,3.))) : dispAt(g))+p*.152*size+vec3(0.,0.,u_cell.x*(.40+u_part[k].y*.55)+breath(q));
#else
  vec3 p = trefoil(t), d = trefoil(t+.02)-p; p.xy = R*p.xy; d.xy = R*d.xy;
  vec3 T = normalize(d), B = normalize(cross(T,vec3(.01,.02,1.))), N = cross(B,T), n = cos(th)*N+sin(th)*B;
  vec3 w = vec3(q,0.)+dispAt(g)+(p*.3+n*.33)*size+vec3(0.,0.,u_cell.x*(.42+u_part[k].y*.55)+breath(q));
#endif
#ifdef SHADOW
  gl_Position = u_sun*vec4(w,1.);
#else
  v_pos=w; v_n=n; v_col=i_wool.rgb; v_uv=a_ring; v_g=g/GRID; v_hush=dim(i_who.w,u_part[k].y,u_fresh[k])*(1.-step(.5,u_morph));
#ifdef BOBBLE
  if(u_monthSel >= 0. && u_morph > .5) v_hush = .62-.62*step(abs(u_airMonth-u_monthSel),.5);
#endif
  gl_Position=u_mvp*vec4(w,1.);
#endif
}`,
    `${COMMON}${LIGHTING}
#ifdef SHADOW
void main(){}
#else
in vec3 v_pos,v_n,v_col; in vec2 v_uv,v_g; in float v_hush; out vec4 o;
void main(){ vec3 n = normalize(v_n); float q = v_uv.y*18.85+v_uv.x*150., s = sin(q); vec3 e = normalize(cross(n,vec3(.2,.1,1.))); n = normalize(n+e*cos(q)*.42);
  vec4 g = texture(u_glow,v_g); vec3 c = wool(v_col*(.78+.26*s),n,clamp(.55+.5*n.z,0.,1.),lit(v_pos,.0016),vec3(g.r+g.g*.3),glowDir(v_g));
  float grey = dot(c,vec3(.3,.55,.15)); c = mix(c,mix(vec3(grey),c,.55)*.36,v_hush); o = vec4(finish(c),1.); }
#endif`,
  ],
  rope: [
    `${COMMON}
layout(location=0) in vec2 a_ring; uniform sampler2D u_rope; uniform vec4 u_ropeInfo[${ROPE_ROWS}]; uniform vec4 u_ropeCol[${ROPE_ROWS}];
#ifndef SHADOW
out vec3 v_pos,v_n,v_col; out vec2 v_uv; flat out float v_rod;
#endif
vec3 node(int i,int n){ return texelFetch(u_rope,ivec2(clamp(i,0,n-1),gl_InstanceID),0).xyz; }
vec3 at(float s,int n){ float x = clamp(s,0.,1.)*float(n-1); int i = int(min(floor(x),float(n-2))); float f = x-float(i);
  vec3 a=node(i-1,n),b=node(i,n),c=node(i+1,n),d=node(i+2,n); return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f); }
void main(){
  vec4 info = u_ropeInfo[gl_InstanceID]; int n = int(info.x); float r = info.y;   // nodes, radius, length, flow
  if(n < 2){ gl_Position = vec4(2.,2.,2.,1.); return; }
  float s = a_ring.x, e = .002, th = a_ring.y*2.*PI;
  float L = info.z, k = .42/r, rod = step(u_ropeCol[gl_InstanceID].w,-.5), amp = max(0.,u_ropeCol[gl_InstanceID].w)*r*smoothstep(0.,.02,s);
  vec3 p0 = at(s,n), d0 = at(s+e,n)-at(s-e,n); vec3 T0 = normalize(d0+vec3(1e-5,0.,0.));
  vec3 S = normalize(cross(T0,vec3(0.,0.,1.))+vec3(1e-5)), U = cross(S,T0);
  float ph = s*L*k-info.w; vec3 p = p0+amp*(S*sin(ph)+U*.55*cos(ph*2.));
  vec3 T = normalize(T0+amp*k*(S*cos(ph)-U*1.1*sin(ph*2.)));
  vec3 B = normalize(cross(T,vec3(.01,.02,1.))), N = cross(B,T), nn = cos(th)*N+sin(th)*B;
  float cut = min(s,1.-s)*L/(r*1.1), fray = (1.+.35*smoothstep(4.,1.,cut))*sqrt(clamp(cut*(2.-min(cut,1.)),0.,1.)); if(rod > .5) fray = clamp((1.-s)*L/(r*9.),.0,1.)*mix(2.3,1.,smoothstep(1.5,1.9,s*L/r)); vec3 w = p+nn*r*fray;
#ifdef SHADOW
  gl_Position = u_sun*vec4(w,1.);
#else
  v_pos=w; v_n=nn; v_col=u_ropeCol[gl_InstanceID].rgb; v_uv=vec2(s*L/r,a_ring.y); v_rod=rod; gl_Position=u_mvp*vec4(w,1.);
#endif
}`,
    `${COMMON}${LIGHTING}
#ifdef SHADOW
void main(){}
#else
in vec3 v_pos,v_n,v_col; in vec2 v_uv; flat in float v_rod; out vec4 o;
void main(){ vec3 n = normalize(v_n);
  if(v_rod > .5){ float sh = lit(v_pos,.002), hi = pow(max(0.,dot(n,normalize(u_light+vec3(0.,0.,1.)))),60.); o = vec4(finish(v_col*(.30+1.25*max(0.,dot(n,u_light))*mix(.4,1.,sh))+hi*.9*sh+v_col*.35*pow(1.-max(n.z,0.),2.)),1.); return; }
  float q = v_uv.y*18.85+v_uv.x*1.6, s = sin(q); n = normalize(n+normalize(cross(n,vec3(.1,.2,1.)))*cos(q)*.4);
  vec3 c = wool(v_col*(.82+.24*s),n,1.,lit(v_pos,.002),vec3(.06),vec2(0.)); o = vec4(finish(c),1.); }
#endif`,
  ],
  ball: [
    `${COMMON}
layout(location=0) in vec2 a_ring; uniform vec4 u_ball; uniform vec4 u_ballCol; uniform float u_ballTurn;
out vec3 v_pos,v_n,v_col; out vec2 v_uv; out float v_ao;
void main(){ float id = float(gl_InstanceID), t = a_ring.x*2.*PI, th = a_ring.y*2.*PI, R = u_ball.w, r = R*.085;
  float z = hash(id+3.)*2.-1., f = hash(id+9.)*6.283+u_ballTurn, q = sqrt(1.-z*z); vec3 A = vec3(q*cos(f),z,q*sin(f));
  vec3 X = normalize(cross(A,vec3(.3,1.,.2))), Y = cross(A,X), out3 = X*cos(t)+Y*sin(t), T = -X*sin(t)+Y*cos(t);
  float off = (hash(id+5.)-.5)*.75, lay = sqrt(1.-off*off)*(.93+.07*hash(id+1.));
  vec3 c = (out3*lay+A*off*.98)*(R-r), O = normalize(c), B = cross(T,O), n = cos(th)*O+sin(th)*B;
  v_pos = u_ball.xyz+c+n*r; v_n=n; v_col=u_ballCol.rgb; v_uv=vec2(t*11.,a_ring.y); v_ao = (hash(id+1.)*.5+.5)*(.62+.38*(O.y*.5+.5));
  gl_Position = u_mvp*vec4(v_pos,1.); }`,
    `${COMMON}${LIGHTING}
in vec3 v_pos,v_n,v_col; in vec2 v_uv; in float v_ao; out vec4 o;
void main(){ vec3 n = normalize(v_n); float s = sin(v_uv.y*18.85+v_uv.x*2.6); vec3 c = wool(v_col*(.85+.2*s),n,v_ao,1.,vec3(0.),vec2(0.)); o = vec4(finish(c),1.); }`,
  ],
  ground: [
    `${COMMON} layout(location=0) in vec2 a_p; out vec2 v_p; void main(){ v_p=a_p; gl_Position=vec4(a_p,.9999,1.); }`,
    `${COMMON}${LIGHTING}
in vec2 v_p; out vec4 o; uniform vec2 u_view; uniform vec3 u_ground; uniform vec4 u_phone; uniform mat4 u_inv; uniform vec4 u_balls[${MAX_PARTS}];
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
void main(){
  vec4 a = u_inv*vec4(v_p,-1.,1.), b = u_inv*vec4(v_p,1.,1.); vec3 A = a.xyz/a.w, B = b.xyz/b.w; float t = (A.z+7.)/(A.z-B.z); vec3 p = mix(A,B,t);
  vec3 ground = u_ground; float inside = box(p.xy, u_phone.xy, u_phone.z);
  if(u_phone.w > .5){
    float s1 = box(p.xy+vec2(-30.,46.), u_phone.xy, 60.), s2 = box(p.xy+vec2(-8.,14.), u_phone.xy, 50.);
    ground *= 1.-.34*(1.-smoothstep(-70.,90.,s1)); ground *= 1.-.30*(1.-smoothstep(-24.,26.,s2));
    for(int i=0;i<${MAX_PARTS};i++){ vec4 q = u_balls[i]; if(q.w>1.){ vec2 d = (p.xy-q.xy-vec2(q.w*.35,-q.w*.86))/vec2(q.w*1.25,q.w*.42); ground *= 1.-.45*exp(-dot(d,d)*1.5); } }
  }
  vec3 screen = u_lamp*(.93+.07*sin(p.y*.006+u_time*.5));
  float sh = lit(vec3(p.xy,-6.),.001); screen *= mix(vec3(.80,.86,.93),vec3(1.),sh);
  // Held in the hand, the page around the cloth is only the hem going on: never more free space.
  vec3 c = mix(screen, u_phone.w > .5 ? ground : vec3(.012,.026,.115), smoothstep(-1.,1.,inside));
  o = vec4(pow(c,vec3(1./2.2)),1.);
}`,
  ],
  veil: [
    `${COMMON} layout(location=0) in vec2 a_p; out vec2 v_g; void main(){ vec2 g = (a_p*.5+.5)*1.5-.25; v_g = g; vec2 p = (g-.5)*vec2(1.,-1.)*GRID*u_cell; gl_Position = u_mvp*vec4(p,46.,1.); }`,
    `${COMMON} in vec2 v_g; out vec4 o; void main(){ vec4 g = texture(u_glow, clamp(v_g,.004,.996)); vec2 e = max(vec2(0.),abs(v_g-.5)-.5)*GRID*u_cell; float k = exp(-dot(e,e)/900.); o = vec4(pow(u_lamp,vec3(.7))*(g.g*.40+g.b*.20)*k,0.); }`,
  ],
  metal: [
    `${COMMON} layout(location=0) in vec2 a_ring; uniform vec4 u_frame; uniform vec4 u_bar; out vec3 v_n; out vec3 v_p;
void main(){ vec3 c; vec2 nrm; float th = a_ring.y*2.*PI;
  if(u_bar.w > 0.){ c = vec3(u_bar.x, u_bar.y+(a_ring.x-.5)*u_bar.z, -5.); nrm = vec2(sign(u_bar.x),0.); }
  else { float a = a_ring.x*2.*PI, r = u_frame.z; vec2 h = u_frame.xy-r; vec2 d = vec2(cos(a),sin(a)); vec2 s = vec2(d.x>=0.?1.:-1., d.y>=0.?1.:-1.); vec2 k = pow(abs(d),vec2(.72)); k /= length(k); nrm = k*s; c = vec3(h*s+nrm*r,-5.); }
  vec2 pr = u_bar.w > 0. ? vec2(2.2,3.4) : vec2(u_frame.w,11.); vec2 q = vec2(cos(th),sin(th)); q = sign(q)*pow(abs(q),vec2(.55));
  v_p = c+vec3(nrm*q.x*pr.x,q.y*pr.y); v_n = vec3(nrm*cos(th),sin(th)); gl_Position = u_mvp*vec4(v_p,1.); }`,
    `${COMMON} in vec3 v_n,v_p; out vec4 o; void main(){ vec3 n = normalize(v_n); float up = n.y*.5+.5, l = max(0.,dot(n,u_light));
  float band = smoothstep(.35,.75,n.z)*.35; vec3 c = mix(vec3(.10,.11,.15),vec3(.62,.64,.70),up*.6+band)+pow(l,14.)*.9+pow(1.-abs(n.z),3.)*.12; o = vec4(pow(c,vec3(1./2.2)),1.); }`,
  ],
};
