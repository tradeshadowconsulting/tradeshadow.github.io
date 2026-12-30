// Every surface in the world. Light is linear and high range. The last pass behaves like a camera.
const COMMON = `
uniform vec3 uEye;uniform vec4 uL[16];uniform vec3 uC[16];uniform int uN;uniform vec4 uFog;uniform float uTime;
uniform sampler2D uEnv;uniform highp sampler2DShadow uSh;uniform mat4 uShM;uniform vec3 uKey,uKeyC,uKeyD;uniform float uShR;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*ns(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;a*=.5;}return s;}
/* what shiny things see: the lot at night, blurrier the rougher the surface */
vec3 env(vec3 d,float ro){return textureLod(uEnv,vec2(atan(d.z,d.x)*.159155+.5,asin(clamp(d.y,-1.,1.))*.31831+.5),ro*6.5).rgb;}
/* damp air: light scattered towards the eye along the whole ray */
vec3 air(vec3 c,vec3 P){vec3 r=P-uEye;float t=length(r);r/=t;vec3 s=vec3(0);
for(int i=0;i<uN;i++){float w=uL[i].w;if(w<=0.)continue;vec3 q=uL[i].xyz-uEye;float b=dot(r,q),h=sqrt(max(dot(q,q)-b*b,.05));s+=uC[i]*w*(atan((t-b)/h)+atan(b/h))/h;}
float k=exp(-uFog.a*t);return c*k+uFog.rgb*(1.-k)+s*.0016;}
struct Lit{vec3 d,s;};
void one(inout Lit o,vec3 L,vec3 e,vec3 N,vec3 V,float ro,vec3 f0,float nv){float nl=dot(N,L);if(nl<=0.)return;e*=nl;vec3 H=normalize(L+V);float a=ro*ro,a2=a*a,nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);
o.d+=e*.3183;float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.)),k=(ro+1.)*(ro+1.)/8.,g=1./((nv*(1.-k)+k)*(nl*(1.-k)+k)*4.);o.s+=e*D*g*(f0+(1.-f0)*pow(1.-vh,5.));}
/* soft shadow of the work light */
float shade(vec3 P,vec3 N){vec4 q=uShM*vec4(P+N*.012,1.);if(q.w<=0.)return 1.;vec3 c=q.xyz/q.w*.5+.5;if(c.x<.01||c.x>.99||c.y<.01||c.y>.99)return 1.;float s=0.;
for(int i=0;i<16;i++){float a=float(i)*2.39996,r=sqrt((float(i)+.5)/16.)*uShR;s+=texture(uSh,vec3(c.xy+vec2(cos(a),sin(a))*r,c.z-.0006));}return s/16.;}
Lit lit(vec3 P,vec3 N,vec3 V,float ro,vec3 f0){Lit o;o.d=vec3(0);o.s=vec3(0);float nv=max(dot(N,V),.02);
for(int i=0;i<uN;i++){vec3 q=uL[i].xyz-P;float d2=dot(q,q);one(o,q/sqrt(d2),uC[i]/(d2+.12),N,V,min(1.,ro+.34/(sqrt(d2)+.25)),f0,nv);}
if(uKeyC.r+uKeyC.g>0.){vec3 q=uKey-P;float d2=dot(q,q);vec3 L=q/sqrt(d2);if(dot(N,L)>0.){float cone=smoothstep(.80,.96,dot(-L,uKeyD));if(cone>0.)one(o,L,uKeyC/d2*cone*shade(P,N),N,V,max(ro,.18),f0,nv);}}return o;}
vec3 spec(vec3 N,vec3 V,vec3 f0,float ro){float nv=max(dot(N,V),0.);vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);return env(reflect(-V,N),ro)*F;}
vec3 amb(vec3 N){return env(N,1.)*.42;}
vec3 bump(vec3 N,vec3 P,vec2 g){vec3 t=normalize(abs(N.y)>.9?cross(N,vec3(1,0,0)):cross(vec3(0,1,0),N));return normalize(N+t*g.x+cross(N,t)*g.y);}
`;
const VS = `in vec3 aP;in vec3 aN;in vec2 aU;uniform mat4 uVP,uM;out vec3 vP,vN,vQ;out vec2 vU;
void main(){vec4 w=uM*vec4(aP,1);vP=w.xyz;vQ=aP;vN=mat3(uM)*aN;vU=aU;gl_Position=uVP*w;}`;
const IN = `in vec3 vP,vN,vQ;in vec2 vU;out vec4 o;` + COMMON;
const FULL = `in vec3 aP;out vec2 v;void main(){v=aP.xy*.5+.5;gl_Position=vec4(aP.xy,.9999,1);}`;

export default {
  shadow: [`in vec3 aP;in vec3 aN;in vec2 aU;uniform mat4 uVP,uM;void main(){gl_Position=uVP*uM*vec4(aP,1);}`, `out vec4 o;void main(){o=vec4(1);}`],

  /* uKind 0 plain, 1 satin paint on aluminum, 2 brushed metal, 3 printed label, 4 cast concrete, 5 white can interior with traced light */
  solid: [VS, IN + `uniform vec3 uCol,uGlowC;uniform float uMetal,uRough,uGlow,uEmit,uCh;uniform int uKind;uniform sampler2D uMap,uRet,uGr,uTex;uniform vec4 uExt;
void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 al=uCol;float ro=uRough,me=uMetal,ao=1.;
vec2 s=abs(vN.z)>.5?vQ.xy:vec2(vQ.x+vQ.y,vQ.z);
if(uKind==1){float g=texture(uGr,s*.55).r;float pe=ns(s*420.)-.5,pf=ns(s*420.+7.)-.5;N=bump(N,vP,vec2(pe,pf)*.022);ro=clamp(ro+(g-.27)*1.1,.14,.8);al*=.82+g*.7;float ed=smoothstep(.62,.72,ns(vQ.xy*37.)*.5+ns(vQ.xy*120.)*.5);al=mix(al,vec3(.32),ed*.05);}
if(uKind==2){float fw=fwidth(s.y),b=.5+(ns(vec2(s.x*3.,s.y*260.))-.5)*.7*smoothstep(.006,.0012,fw)+(ns(vec2(s.x*9.,s.y*900.))-.5)*.5*smoothstep(.0016,.0003,fw);float g=texture(uGr,s*.8).r;N=bump(N,vP,vec2(0.,(b-.5)*.10));ro=clamp(ro+(b-.5)*.18+(g-.27)*.6,.1,.8);al*=.84+.3*b;}
if(uKind==3&&vN.z>.5){vec3 t=texture(uTex,vU*vec2(.5,.5)+.5).rgb;al=t;me=0.;ro=.34;}
if(uKind==4){vec2 q=abs(vN.y)>.7?vP.xz:vec2(atan(vQ.z,vQ.x)*.3+vP.z,vP.y);vec3 t=texture(uGr,q*.7).rgb;al=t*uCol;ro=.86;}
vec3 f0=mix(vec3(.04),al,me);Lit l=lit(vP,N,V,ro,f0);vec3 c;
if(uKind==5){vec4 t=vU.x<-.5?texture(uMap,(vQ.xy-uExt.xy)/(uExt.zw-uExt.xy)):texture(uRet,vU);float e=uCh<.5?t.r:t.g;e*=e;ao=.45+.55*smoothstep(-.125,.10,vQ.z);float g=texture(uGr,vQ.xy*.9).r;al*=.86+.5*g;c=al*(l.d+amb(N))*ao+l.s*.5+al*uGlowC*e*uGlow+spec(N,V,f0,.5)*.25;}
else c=al*(1.-me)*(l.d+amb(N))+l.s+spec(N,V,f0,ro);
c+=uCol*uEmit;o=vec4(air(c,vP),1);}`],

  /* scanned painted steel, with a bay of cast concrete for the halo letter */
  wall: [VS, IN + `uniform sampler2D uMapA,uHalo,uSc,uSn,uCc,uCn;uniform vec4 uExtA,uExtH;uniform vec3 uGA,uGA2,uGH;uniform vec2 uBay;uniform float uHB;
vec2 gm(vec2 p){vec2 u=(p-uExtA.xy)/(uExtA.zw-uExtA.xy);vec2 k=smoothstep(vec2(0),vec2(.15),u)*smoothstep(vec2(0),vec2(.15),1.-u);vec2 g=texture(uMapA,u).rg;return g*g*k.x*k.y;}
void main(){vec3 V=normalize(uEye-vP);bool fr=vN.z>.5;vec2 p=fr?vP.xy:vec2(vP.z+3.,vP.y);bool con=p.y<.52||(fr&&p.x>uBay.x&&p.x<uBay.y);
vec3 al,n;float ro,ao;if(con){vec2 u=p/3.3+vec2(.08,.13);vec3 t=texture(uCn,u).rgb;al=texture(uCc,u).rgb;n=vec3(t.rg*2.-1.,0.);n.xy*=1.5;ro=mix(.62,.9,t.b);ao=1.;al*=mix(.55,1.,smoothstep(.0,.75,p.y+.25*fbm(p*3.)));}
else{vec2 u=p/6.2+vec2(.17,.31);vec3 t=texture(uSn,u).rgb;al=texture(uSc,u).rgb;n=vec3(t.rg*2.-1.,0.);ro=mix(.26,.62,t.b);ao=1.;float str=fbm(vec2(p.x*3.1,p.y*.28)),d=fbm(p*vec2(1.2,.5)+4.);al*=.62+.62*str;ro=clamp(ro+(d-.5)*.35,.2,.9);al=mix(al,al*vec3(.55,.5,.44),smoothstep(1.7,.45,p.y)*.7*str*1.6);}
n.z=sqrt(max(1.-dot(n.xy,n.xy),.04));vec3 N=normalize(n);if(!fr)N=normalize(vec3(sign(vN.x)*n.z,n.y,-n.x));
Lit l=lit(vP,N,V,ro,vec3(con?.035:.055));vec3 c=al*(l.d+amb(N))*ao+l.s+spec(N,V,vec3(con?.03:.05),ro);
if(fr){vec2 g=gm(p),dx=gm(p+vec2(.16,0))-gm(p-vec2(.16,0)),dy=gm(p+vec2(0,.16))-gm(p-vec2(0,.16));vec3 L1=normalize(vec3(dx.r/(g.r+.02),dy.r/(g.r+.02),.62)),L2=normalize(vec3(dx.g/(g.g+.02),dy.g/(g.g+.02),.62));
c+=al*(uGA*g.r*max(dot(N,L1),0.)+uGA2*g.g*max(dot(N,L2),0.))*1.25;
vec2 u=(p-uExtH.xy)/(uExtH.zw-uExtH.xy);if(u.x>0.&&u.y>0.&&u.x<1.&&u.y<1.){float h=textureLod(uHalo,u,uHB).r;h*=h;vec2 e=smoothstep(vec2(0),vec2(.12),u)*smoothstep(vec2(0),vec2(.12),1.-u);c+=al*uGH*h*e.x*e.y*(.75+.25*N.z+dot(n.xy,normalize(vec2(.5)-u+1e-4))*1.1);}}
if(fr){float b=min(abs(p.x-uBay.x),abs(p.x-uBay.y));c*=mix(1.,smoothstep(.0,.05,b),step(.52,p.y)*.85);}
c*=smoothstep(-.02,.45,vP.y)*.7+.3;o=vec4(air(c,vP),1);}`],

  /* wet asphalt from a scan. Water sits in the low spots, the mirror picture was drawn first */
  floor: [VS, IN + `uniform sampler2D uRef,uAc,uAn;uniform vec2 uRes;uniform float uWet,uLines;
void main(){vec3 V=normalize(uEye-vP);float dist=length(uEye-vP);vec2 p=vP.xz;float far=exp(-dist*.03);
vec2 u=p/3.4;vec3 al=texture(uAc,u).rgb,t=texture(uAn,u).rgb;float lo=1.-t.b;
float w=fbm(p*.34+vec2(3.1,8.7))+(lo-.5)*.34+(uWet-.5)*.34;float pud=smoothstep(.47,.53,w),damp=smoothstep(.25,.47,w);
vec2 rip=vec2(ns(p*3.+uTime*.25),ns(p*3.+9.-uTime*.2))-.5;vec2 nx=mix((t.rg*2.-1.)*vec2(1.,-1.)*1.25,rip*.007,pud)*far;vec3 N=normalize(vec3(nx.x,1.,nx.y));
float nv=max(dot(N,V),0.),F=.025+.975*pow(1.-nv,5.);float ro=mix(mix(.72,.30,damp),.05,pud);
vec2 uv=gl_FragCoord.xy/uRes,off=vec2(nx.x,-nx.y*1.8)*.30;float lod=mix(mix(4.2,2.6,damp),.35,pud);vec3 r=vec3(0);float ws=0.;
for(int i=-3;i<=3;i++){float q=float(i)/3.,k=1.-abs(q)*.7;r+=textureLod(uRef,uv+off+vec2(0.,q*mix(.085,.004,pud)),lod).rgb*k;ws+=k;}r/=ws;
al*=mix(1.,.34,damp)*mix(1.,.6,pud);
if(uLines>0.){float z=abs(fract((p.y-8.)/2.8+.5)-.5)*2.8;float a=smoothstep(.065,.05,z)*step(abs(p.x-44.),3.1);float wear=smoothstep(.30,.46,t.b*.6+fbm(p*6.)*.4);al=mix(al,vec3(.40,.37,.28)*mix(1.,.5,damp),a*wear*uLines);}
Lit l=lit(vP,N,V,ro,vec3(.025));vec3 c=al*(l.d*1.1+amb(vec3(0,1,0)))+r*mix(mix(.05,.16,damp)+F*.55,.10+F*.95,pud)+l.s*mix(.55,.08,pud);
c*=mix(.42,1.,smoothstep(0.,.7,abs(p.y)+step(31.,p.x)*3.));o=vec4(air(c,vP),1);}`],

  /* neon. The deeper the gas you look through, the brighter it burns, so the edges stay glass */
  tube: [VS, IN + `uniform vec3 uCol,uHot;uniform float uLvl,uFront,uFlat;uniform vec2 uPoly[7];
void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.){if(uFlat>0.)N=-N;else discard;}float nv=dot(N,V),gas=nv,ed=9.;
if(uFlat>0.){for(int i=0;i<7;i++){vec2 a=uPoly[i],b=uPoly[(i+1)%7],q=vQ.xy-a,e=b-a;ed=min(ed,length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.)));}gas=.52+.40*exp(-ed*26.)+.1*(N.z>.5?0.:1.);}
float L=max(vU.y,.4),run=vU.x*L,w=ns(vec2(run*1.5-uTime*.5,uTime*.3))*.7+ns(vec2(run*4.+uTime*.7,4.))*.3;
float on=uLvl*(1.-smoothstep(uFront-.03,uFront,vU.x)),hd=uFront<1.?exp(-abs(vU.x-uFront)*40.)*uLvl*1.5:0.;
float d=uFlat>0.?pow(gas,1.9):smoothstep(.16,.98,gas);vec3 em=mix(uCol*.30,mix(uCol,uHot,pow(gas,3.)),d)*(.22+1.6*d*d)*(.84+.32*w)*(on+hd);em*=uFlat>0.?2.1:mix(.30,1.,smoothstep(.10,.30,nv));
float rim=pow(1.-nv,3.);Lit l=lit(vP,N,V,.09,vec3(.045));float rs=smoothstep(.02,.16,nv);vec3 gl=(spec(N,V,vec3(.05),.02)*(uFlat>0.?.7:2.4)+uCol*on*.30*pow(1.-nv,2.5)+l.s*.7)*rs+(amb(N)*.05+vec3(.004,.006,.006))*(1.-on);
float a=mix(.16+.62*rim,.42+.44*d+.2*rim,clamp(on,0.,1.));o=vec4(air(em*1.9,vP)*step(.001,on+hd)+gl,a);}`],

  /* clear acrylic, with or without a gilded edge */
  face: [VS, IN + `uniform vec3 uGl;uniform float uGold,uFade;uniform sampler2D uGr;
void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float g=uGold*smoothstep(.071,.067,vU.x)*smoothstep(.022,.026,vU.x);
float cr=fbm(vQ.xy*26.),lap=smoothstep(.02,.0,abs(fract(vQ.x*3.1+vQ.y*2.3)-.5));vec3 n2=bump(N,vP,vec2(cr-.5,fbm(vQ.yx*23.)-.5)*.22);vec3 f0=vec3(1.,.70,.29)*(1.-.35*lap);Lit m=lit(vP,n2,V,.30,f0);
vec3 es=spec(n2,V,vec3(1),.24+.2*cr);vec3 au=f0*(vec3(dot(m.s,vec3(.33)))*.8+m.d.r*.25+uGl*.05+dot(es,vec3(.25,.5,.25))*vec3(1.1,1.,.9)+.004);float sm=texture(uGr,vQ.xy*.6).r;Lit q=lit(vP,N,V,.10+.2*sm,vec3(.04));float F=.04+.96*pow(1.-max(dot(N,V),0.),5.);
vec3 cl=spec(N,V,vec3(.04),.05+.22*sm)*1.3+q.s*.8+amb(N)*.012*sm;float a=mix(.045+F*.5,.98,g);o=vec4((mix(cl,au,g)+air(vec3(0),vP)*a)*uFade,a*uFade);}`],

  /* white acrylic over LED modules. The unevenness is the traced light landing on its back */
  acry: [VS, IN + `uniform vec3 uGl;uniform float uLvl;uniform sampler2D uMap,uGr;uniform vec4 uExt;
void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float e=texture(uMap,(vQ.xy-uExt.xy)/(uExt.zw-uExt.xy)).b;e*=e;float g=texture(uGr,vQ.xy*.7).r;float ro=.12+.25*g;Lit l=lit(vP,N,V,ro,vec3(.04));float nv=max(dot(N,V),0.);
vec3 c=vec3(.74,.75,.74)*(l.d+amb(N))*(1.-.0*uLvl)+l.s+spec(N,V,vec3(.04),ro);c+=uGl*uLvl*mix(e,.6,.12)*(.72+.28*nv);o=vec4(air(c,vP),1);}`],

  /* the paper install pattern taped to the bare wall, corner curling away as the days go by */
  paper: [`in vec3 aP;in vec3 aN;in vec2 aU;uniform mat4 uVP,uM;uniform float uCurl;out vec3 vP,vN,vQ;out vec2 vU;
vec3 bend(vec2 u,vec3 p){float d=(1.-u.x)*1.5+(1.-u.y)*.8;float k=max(uCurl-d,0.);float d2=u.x*1.5+u.y*1.3;float k2=max(uCurl*.7-d2,0.);p.z+=k*k*1.5+k2*k2*1.4+.010*sin(u.x*17.+u.y*5.)+.006*sin(u.y*23.);p.x-=k*k*.55;p.y-=k*k*.7;return p;}
void main(){vec3 a=bend(aU,aP),b=bend(aU+vec2(.02,0),aP+vec3(.02*3.8,0,0)),c=bend(aU+vec2(0,.02),aP+vec3(0,.02*1.62,0));vec4 w=uM*vec4(a,1);vP=w.xyz;vQ=aP;vN=normalize(cross(b-a,c-a));vU=aU;gl_Position=uVP*w;}`,
  IN + `uniform sampler2D uTex,uGr;uniform float uAge;
void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);bool bk=dot(N,V)<0.;if(bk)N=-N;vec2 q=vU*vec2(3.8,1.62);
float f=0.;vec2 g=vec2(0);for(int i=0;i<4;i++){float s=pow(1.9,float(i));vec2 z=q*s*1.6+float(i)*7.;vec2 c=vec2(ns(z+vec2(.06,0))-ns(z-vec2(.06,0)),ns(z+vec2(0,.06))-ns(z-vec2(0,.06)));g+=c*(1.4/float(i+1));}
float fold=smoothstep(.012,.0,abs(vU.x-.333))+smoothstep(.012,.0,abs(vU.x-.666))+smoothstep(.02,.0,abs(vU.y-.5));N=normalize(N+vec3(-g*1.5,0.));
vec3 t=texture(uTex,vU).rgb;if(bk)t=vec3(.50,.45,.37);float st=fbm(vU*vec2(5.,2.)+7.),run=fbm(vec2(vU.x*26.,vU.y*1.5));t*=mix(1.,.40+.55*st+.25*run,uAge);t=mix(t,t*vec3(1.,.84,.58),uAge*.75);t*=1.-.16*fold;t*=.9+.35*texture(uGr,q*.8).r;
Lit l=lit(vP,N,V,.85,vec3(.02));o=vec4(air(t*(l.d*1.1+amb(N))+l.s*.4,vP),1);}`],

  /* Rob's real job: one frame dark, one frame lit, from the same spot */
  photo: [VS, IN + `uniform sampler2D uOff,uOn;uniform float uLvl,uVis;uniform vec2 uBeam;uniform float uBeamOn;
void main(){vec2 u=vU;vec3 a=texture(uOff,u).rgb,b=texture(uOn,u).rgb;vec2 q=(u-uBeam)*vec2(1.78,1.);float r=dot(q,q);
float cone=exp(-r*26.)+.25*exp(-r*7.);vec3 c=a*(1.1+vec3(1.,.95,.84)*cone*16.*uBeamOn);vec3 li=b*b*2.6+b*1.15;c=mix(c,li,uLvl);
float ed=smoothstep(0.,.10,u.x)*smoothstep(1.,.90,u.x)*smoothstep(1.,.86,u.y);ed*=uVis*smoothstep(0.,.05,u.y);o=vec4(air(c,vP)*ed,ed);}`],

  cone: [VS, IN + `uniform vec3 uCol;void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);float f=pow(abs(dot(N,V)),2.6);float k=pow(1.-vU.x,1.9)*.9+.03;k*=smoothstep(0.,.05,vU.x)*smoothstep(1.,.7,vU.x)*(.75+.5*fbm(vP.zy*vec2(.8,.5)+vec2(uTime*.05,-uTime*.03)));o=vec4(uCol*f*k*exp(-uFog.a*length(uEye-vP)),0);}`],
  spark: [`in vec3 aP;in vec3 aN;in vec2 aU;uniform mat4 uVP;out vec3 c;out vec2 v;void main(){c=aN;v=aU;gl_Position=uVP*vec4(aP,1);}`,
    `in vec3 c;in vec2 v;out vec4 o;void main(){float a=max(1.-abs(v.x),0.);o=vec4(c*a*a*v.y,0);}`],
  /* night sky and the town beyond the lot */
  sky: [`in vec3 aP;uniform vec3 uR,uU,uF;uniform vec2 uK,uS;out vec3 d;void main(){vec2 q=(aP.xy+uS)*uK;d=uF+uR*q.x+uU*q.y;gl_Position=vec4(aP.xy,.99999,1);}`,
    `in vec3 d;out vec4 o;uniform vec4 uFog;uniform vec3 uSky;uniform float uTown;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
void main(){vec3 r=normalize(d);float y=max(r.y,0.);vec3 c=uFog.rgb*exp(-y*7.)+uSky*exp(-y*11.)+vec3(.0005,.0013,.0015);
if(uTown>0.){float az=atan(r.z,r.x),e=r.y/length(r.xz);for(int i=0;i<3;i++){float n=float(i),k=mix(34.,15.,n/2.),x=az*k+n*3.7,id=floor(x),fx=fract(x),H=(.022+.055*pow(h(vec2(id,n)),1.6))*(1.+n*.25)*mix(1.,.72,step(.5,h(vec2(id,9.+n))));
if(e<H&&e>-.05&&fx>.02&&fx<.98){vec3 b=mix(uFog.rgb*.62,uSky*.05,n/2.*.8);vec2 g=vec2(fx*floor(5.+6.*h(vec2(id,3.))),e*(170.-n*34.));vec2 ce=floor(g),fr=fract(g);float on=step(.86,h(ce+id*17.+n*5.));vec3 w=mix(vec3(1.,.55,.20),vec3(.55,.95,.95),step(.72,h(ce.yx+id)));b=mix(b,uFog.rgb*.9,exp(-max(e,0.)*85.));b+=w*on*(.10+.32*h(ce+3.))*smoothstep(.18,.3,fr.x)*smoothstep(.82,.7,fr.x)*smoothstep(.2,.35,fr.y)*smoothstep(.85,.7,fr.y);c=mix(c,b,uTown);}}
float xx=az*46.,li=floor(xx);vec2 q=vec2(fract(xx)-.5,(e-.004-.007*h(vec2(li,5.)))*46.);c+=step(.45,h(vec2(li,1.)))*mix(vec3(1.,.45,.12),vec3(.75,1.,.95),step(.7,h(vec2(li,2.))))*exp(-dot(q,q)*260.)*3.2*uTown;}
if(r.y<0.)c*=exp(r.y*60.);o=vec4(c,1);}`],

  /* ---- the camera ---- */
  ao: [FULL, `in vec2 v;out vec4 o;uniform sampler2D uD;uniform vec2 uP;uniform vec4 uPr;
float z(vec2 u){float d=texture(uD,u).r*2.-1.;return 2.*uPr.z*uPr.w/(uPr.w+uPr.z-d*(uPr.w-uPr.z));}
vec3 p(vec2 u){float q=z(u);return vec3((u*2.-1.)*uPr.xy*q,q);}
void main(){vec3 P=p(v);if(P.z>60.){o=vec4(1);return;}vec3 a=p(v+vec2(uP.x,0))-P,b=P-p(v-vec2(uP.x,0)),c=p(v+vec2(0,uP.y))-P,d=P-p(v-vec2(0,uP.y));vec3 N=normalize(cross(abs(c.z)<abs(d.z)?c:d,abs(a.z)<abs(b.z)?a:b));if(N.z>0.)N=-N;
float R=.34,n=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.283,s=0.;float px=R/(P.z*uPr.y)*.5;px=min(px,.16);
for(int i=0;i<14;i++){float t=(float(i)+.5)/14.,an=n+float(i)*2.4;vec2 u=v+vec2(cos(an)*uPr.y/uPr.x,sin(an))*px*t;vec3 q=p(u)-P;float l=length(q);s+=max(dot(q,N)/max(l,.001)-.12,0.)*smoothstep(R*1.6,R*.2,l);}
o=vec4(clamp(1.-s/14.*2.6,0.,1.));}`],
  aob: [FULL, `in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uP;void main(){float s=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++)s+=texture(uT,v+(vec2(x,y)+.5)*uP).r;o=vec4(s/16.);}`],
  /* lens blur: out of focus lights open into discs */
  dof: [FULL, `in vec2 v;out vec4 o;uniform sampler2D uT,uD;uniform vec2 uP;uniform vec4 uPr;uniform float uFoc,uAp;
float z(vec2 u){float d=texture(uD,u).r*2.-1.;return 2.*uPr.z*uPr.w/(uPr.w+uPr.z-d*(uPr.w-uPr.z));}
float coc(float q){float c=(1.-uFoc/q)*uAp;return clamp(c<0.?c*.55:c,-1.,1.);}
void main(){float c0=coc(z(v)),R=14.;vec3 s=min(texture(uT,v).rgb,vec3(14.))*.4;float w=.4,m=abs(c0);
for(int i=1;i<72;i++){float q0=float(i)/72.,r=pow(q0,.68)*R,a=float(i)*2.39996;vec2 u=v+vec2(cos(a),sin(a))*r*uP;float c=coc(z(u)),k=c>c0+.04?min(abs(c),abs(c0)):abs(c);float g=smoothstep(r-1.2,r+1.2,k*R+.4)*pow(q0,.36)*1.4;s+=min(texture(uT,u).rgb,vec3(14.))*g;w+=g;m=max(m,c<c0?abs(c)*g:0.);}
o=vec4(s/w,smoothstep(.05,.22,m));}`],
  dofb: [FULL, `in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uP;void main(){vec4 a=vec4(0);for(int i=0;i<8;i++){float g=float(i)*.785398+.3;a+=texture(uT,v+vec2(cos(g),sin(g))*uP*(i%2==0?1.1:2.1));}vec4 c=texture(uT,v);o=mix(c,a/8.,.82);}`],
  down: [FULL, `in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uP;uniform float uFirst;
vec3 s(vec2 d){vec3 c=min(texture(uT,v+d*uP).rgb,vec3(40.));return uFirst>0.?c/(1.+dot(c,vec3(.02))):c;}
void main(){vec3 c=s(vec2(0))*.125+(s(vec2(-2,-2))+s(vec2(2,-2))+s(vec2(-2,2))+s(vec2(2,2)))*.03125+(s(vec2(0,-2))+s(vec2(0,2))+s(vec2(-2,0))+s(vec2(2,0)))*.0625+(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125;o=vec4(c,1);}`],
  up: [FULL, `in vec2 v;out vec4 o;uniform sampler2D uT;uniform vec2 uP;uniform float uA;
vec3 s(float x,float y){return texture(uT,v+vec2(x,y)*uP).rgb;}
void main(){vec3 c=s(0.,0.)*4.+(s(-1.,0.)+s(1.,0.)+s(0.,-1.)+s(0.,1.))*2.+s(-1.,-1.)+s(1.,-1.)+s(-1.,1.)+s(1.,1.);o=vec4(c/16.*uA,1);}`],
  /* film response: bright colour rolls off to white the way it does on a sensor (AgX) */
  final: [FULL, `in vec2 v;out vec4 o;uniform sampler2D uT,uB,uA,uDf;uniform float uBloom,uExp,uFx;
vec3 agx(vec3 c){c=mat3(.842479062,.0423282423,.0423756549,.0784336,.878468636,.0784336,.0792237451,.0791661274,.879142974)*c;c=(clamp(log2(max(c,1e-8)),-12.47393,4.026069)+12.47393)/16.5;vec3 a=c*c,b=a*a;return 15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;}
void main(){vec3 c=texture(uT,v).rgb;if(uFx>0.){float ao=texture(uA,v).r;c*=mix(ao,1.,smoothstep(.5,2.5,max(c.r,max(c.g,c.b))));vec4 d=texture(uDf,v);c=mix(c,d.rgb*mix(ao,1.,.5),d.a);}
c+=texture(uB,v).rgb*uBloom;vec2 w=v-.5;c*=1.-dot(w,w)*.85;c=agx(c*uExp);float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.40));c=max(mix(vec3(l=dot(c,vec3(.2126,.7152,.0722))),c,1.46),0.);
c=mat3(1.196879,-.0528968518,-.0529716355,-.0980208811,1.15190313,-.0980434501,-.099029744,-.0989611768,1.15107367)*c;c=clamp(c,0.,1.);
float n=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));o=vec4(c+(n-.5)/255.,1);}`],
};
