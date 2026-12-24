// the scene: a photo or a video behind the silver, and effects on the background, on the silver and on the whole frame
(function (root) {
'use strict';
const LAYER = ['frames', 'panels', 'blocks', 'melt', 'ghost', 'lines', 'grey', 'contrast', 'negative', 'glow'], WHOLE = ['scratches', 'grain', 'flicker', 'cold', 'edges', 'shadow', 'labels'], MODES = ['normal', 'hard light', 'difference', 'glass', 'window'], MAX = 7;
const VS = `#version 300 es
out vec2 vU;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);vU=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp int;in vec2 vU;out vec4 o;
uniform sampler2D uA,uB,uC;uniform float uF[20],uW[7];uniform vec2 uR,uZ;uniform vec4 uP[42];uniform int uN[2];uniform float uT,uHas,uSeed,uMid,uOp,uStill;uniform int uMode;uniform vec3 uPaper;
// random numbers from whole numbers, the same on every phone
float h(ivec3 p){uvec3 q=uvec3(p+8192)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=2246822519u;n^=n>>13;return float(n>>8)/16777216.;}
float h(int a,int b,int c){return h(ivec3(a,b,c));}
float n1(float x,int k,int s){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h(int(i),k,s),h(int(i)+1,k,s),f);}
// melt comes in jolts: for a moment the columns drop, then the picture snaps back. x is the strength now, y the number of the jolt
vec2 jolt(float t,int sd){float T=t/.85+h(sd,41,7);int k=int(floor(T));float u=fract(T)*.85,a=.38*h(k,42,sd),l=.1+.3*h(k,43,sd);float on=h(k,44,sd)<.62&&u>a&&u<a+l?.55+.45*h(int(floor(t*14.)),45,sd):0.;return vec2(uStill>.5?1.:on,float(k));}
float lum(vec3 c){return dot(c,vec3(.3,.59,.11));}
// q is measured from the centre in heights of the frame
vec4 tap(int L,vec2 q,float l){
 if(L==1)return textureLod(uB,vec2(q.x*uR.y/uR.x,q.y)+.5,l);
 if(uHas<.5)return vec4(0,0,0,1);vec2 u=vec2(q.x*uR.y/uR.x,q.y)+.5;u=1.-abs(mod(u,2.)-1.);return vec4(textureLod(uA,u,l).rgb,1);}
float curve(float x,float g,float m){x=clamp(x,0.,1.);return x<m?m*pow(x/m,g):1.-(1.-m)*pow((1.-x)/(1.-m),g);}
vec4 layer(int L,vec2 q){
 int k=L*10,s12=int(floor(uT*12.)),sd=int(uSeed)+L*371;float a=uR.x/uR.y,cut=1.,edge=0.,px=1./uR.y,own=L==1?.3:1.;
 // panels: pieces of the picture cut out and tilted
 for(int i=uN[L]-1;i>=0;i--){vec4 A=uP[L*21+i*3],B=uP[L*21+i*3+1],C=uP[L*21+i*3+2];vec2 d=q-A.xy;d=vec2(d.x*B.x+d.y*B.y,-d.x*B.y+d.y*B.x);d/=1.+dot(B.zw,d);vec2 e=A.zw-abs(d);float m=min(e.x,e.y);
  if(m>-px*1.5){edge=smoothstep(px*2.2,px*.6,abs(m))*.5*A.z/(A.z+.02);q=C.xy+d*C.z;break;}
  if(i==0&&L==0)cut=0.;}
 // frames: the picture runs through the gate as separate frames of film
 float f=uF[k];if(f>0.){float w=1.9+.8*h(sd,1,1),ep=floor(uT/w),in0=fract(uT/w)*w;int E=int(ep);float y=q.y+.5,b1=.16+.24*h(E,2,sd),b2=.6+.24*h(E,3,sd);int st=y<b1?0:y<b2?1:2;vec2 lo=vec2(-a*.5,st==0?-.2:st==1?b1:b2),hi=vec2(a*.5,st==0?b1:st==1?b2:1.2);
  vec2 c=vec2(0.,(lo.y+hi.y)*.5),hf=vec2(a*.5-.006,(hi.y-lo.y)*.5-.0045),d=abs(vec2(q.x,y)-c)-hf+.022;float r=length(max(d,0.))+min(max(d.x,d.y),0.)-.022;cut*=1.-smoothstep(-.004,.0015,r)*min(1.,f*4.);
  float R1=h(E,st,sd+5),R2=h(E,st,sd+6),R3=h(E,st,sd+7);float z=mix(1.,mix(.42,1.25,R1),f*own);q=q*z+vec2(R2-.5,(R3-.5)*.8)*.62*f*own;if(st==1&&L==1)q=vec2(q.x,q.y);q.y+=f*own*.5*exp(-in0*22.)*(R2>.5?1.:-1.);}
 // blocks: squares that lost their place
 f=uF[k+2];if(f>0.){for(int j=0;j<2;j++){vec2 cell=j==0?vec2(.15,.052):vec2(.062,.078);ivec2 id=ivec2(floor(q/cell+vec2(.37,.11)));int tt=int(floor(uT*(j==0?3.:5.)+h(id.x,id.y,sd+j)));float near=n1(q.y*3.+float(tt/4),j,sd)*n1(q.x*3.+7.,j,sd+tt/5)*2.2;
  if(h(id.x+tt*17,id.y,sd+9+j)<f*.75*near)q+=(vec2(h(id.x,id.y+tt,sd+11),h(id.x,id.y+tt,sd+12))-.5)*vec2(.42,.14)*(.35+f)*(L==1?.45:1.);}}
 // lines: the picture shakes line by line
 float ln=uF[k+5];if(ln>0.)q.x+=ln*(.035*pow(n1(q.y*9.,s12,sd),6.)*sign(h(s12,3,sd)-.5)+.006*sin(q.y*520.+uT*9.)*n1(q.y*6.+uT,2,sd));
 // melt: every column runs down as far as it can
 vec4 c=tap(L,q,0.);vec2 jl=jolt(uT,sd);f=uF[k+3]*jl.x;if(f>0.){int jk=int(jl.y);float cx=floor(q.x*uR.y/max(2.,uR.y/620.)),wv=n1(cx*.021,4+jk,sd),part=uStill>.5?1.:smoothstep(.35,.6,n1(cx*.012,60+jk,sd)),len=f*part*(.06+.55*pow(wv,2.))*(.25+.75*pow(h(int(cx),5+jk,sd),1.4));float best=lum(c.rgb)+c.a*.25*float(L);float jit=h(int(gl_FragCoord.x),int(gl_FragCoord.y),s12);
  for(int i=1;i<=16;i++){float v=(float(i)-jit)/16.;vec4 t=tap(L,q+vec2(0.,v*len),0.);float w=(lum(t.rgb)+t.a*.25*float(L))*(1.-.3*v);if(w>best){best=w;c=t;}}}
 // ghost: late copies of the same picture
 f=uF[k+4];if(f>0.)for(int i=1;i<=3;i++){float g=float(i);vec2 d=vec2(sin(uT*.7+float(sd)),.45*cos(uT*.53))*.075*f*g;vec4 t=tap(L,q*(1.-.03*g*f)+d,.6*g);if(L==1)c+=t*(1.-c.a)*(.55/g)*min(1.,f*2.);else c=mix(c,max(c,t*.92),.75/g*min(1.,f*1.6));}
 float A=c.a;vec3 v=A>0.?c.rgb/A:vec3(0);
 if(ln>0.){float p=q.x*uR.y/max(2.6,uR.y/420.)+2.2*lum(v)+.9*sin(q.y*21.+uT);float z=smoothstep(.45,.62,n1(q.y*3.+floor(uT*2.)*3.7,6,sd));v*=1.-ln*z*.75*smoothstep(.1,.9,.5+.5*sin(p*3.1416));}
 v=mix(v,vec3(lum(v)),uF[k+6]);f=uF[k+7];if(f>0.){float g=1.+5.*f*f+f;float m=L==1?.42:uMid;v=vec3(curve(v.r,g,m),curve(v.g,g,m),curve(v.b,g,m));}
 f=uF[k+8];if(f>0.&&(f>.98||h(int(floor(uT*2.6)),8,sd)<f))v=1.-v*.97;
 c=vec4(v*A,A);
 // glow: light things burn out and shine over their edges
 f=uF[k+9];if(f>0.){vec4 b=vec4(0);for(int i=0;i<5;i++){float l=2.+float(i);vec2 d=vec2(exp2(l))*px*.5;b+=tap(L,q+d,l)+tap(L,q-d,l)+tap(L,q+vec2(d.x,-d.y),l)+tap(L,q+vec2(-d.x,d.y),l);}vec3 g=b.rgb/20.;g=mix(g,vec3(lum(g)),uF[k+6]);g=f*(L==1?1.1*g:1.7*g*smoothstep(.25,.8,lum(g)));c.rgb=1.-(1.-min(c.rgb,1.))*exp(-g);}
 c*=cut;c=mix(c,vec4(1),edge*.85);return c;}
// how the silver lies on the picture: B below, S the metal
vec3 lay(vec3 B,vec3 S){
 if(uMode==1)return mix(2.*B*S,1.-2.*(1.-B)*(1.-S),step(.5,S)); // hard light
 return abs(B-S);}                                              // difference
// the slope of the metal, read from its own picture
vec2 slope(vec2 q){float e=.0045;vec2 g=vec2(0);for(int i=0;i<2;i++){float l=i==0?1.5:3.5,k=e*(i==0?1.:3.);g+=vec2(tap(1,q+vec2(k,0),l).a-tap(1,q-vec2(k,0),l).a,tap(1,q+vec2(0,k),l).a-tap(1,q-vec2(0,k),l).a);}return g;}
void main(){
 float a=uR.x/uR.y;int s12=int(floor(uT*12.)),s24=int(floor(uT*24.)),sd=int(uSeed);vec2 q=(vU-.5)*vec2(a,1.);
 q+=uW[2]*.007*(vec2(h(s12,1,sd),h(s12,2,sd))-.5);
 vec4 b=layer(0,q),s=layer(1,q);float soft=uMode==0||uMode==3?uOp:0.;if(uHas>.5&&uW[5]*soft>0.){float m=0.;for(int i=0;i<4;i++)m+=tap(1,q+vec2(-.012,.026)+(vec2(i&1,i>>1)-.5)*.03,4.5).a;b.rgb*=1.-uW[5]*soft*.24*m;}
 vec3 B=b.rgb*b.a,c;float sa=min(1.,s.a);vec3 S=sa>.002?clamp(s.rgb/s.a,0.,1.):vec3(0),halo=max(s.rgb-vec3(s.a),0.);
 if(uMode==0)c=B*(1.-sa*uOp)+s.rgb*uOp;
 else if(uMode==3){vec2 g=slope(q);vec3 t=vec3(tap(0,q+g*.10,0.).r,tap(0,q+g*.115,0.).g,tap(0,q+g*.13,0.).b);float l=lum(S),rim=smoothstep(.25,1.1,length(g));vec3 w=t*(1.16-.6*rim)+pow(l,7.)*1.1+.035;c=mix(B,w,sa*uOp)+halo*uOp;}   // glass
 else if(uMode==4){vec2 g=slope(q);vec3 t=tap(0,q+g*.03,0.).rgb;float l=lum(S);t=1.-exp(-t*1.7);c=mix(mix(B,uPaper,uOp),t*(.7+.7*l)+pow(l,5.)*.5+.03,sa)+halo;}   // window: the picture is seen only inside the letters
 else c=mix(B,lay(clamp(B,0.,1.),S),sa*uOp)+halo*uOp;
 c*=1.+uW[2]*.34*(h(s12,3,sd)-.6);
 float w=uW[0];if(w>0.){for(int i=0;i<7;i++){int e=int(floor(uT*(.5+h(i,1,sd))+h(i,2,sd)*9.));if(h(i,e,sd+3)>w*.8)continue;float x=(h(i,e,sd+4)-.5)*a+.004*sin(uT*2.+float(i))+.0015*h(s12,i,4);float d=abs(q.x-x)*uR.y/max(1.,uR.y/1300.);float g=smoothstep(1.4,.4,d)*(.35+.65*n1(q.y*5.+float(s12)*.7,i,sd));c=mix(c,vec3(h(i,e,sd+5)<.78?.95:.02),g*.75);}
  vec2 cell=q*17.;ivec2 id=ivec2(floor(cell));vec2 z=fract(cell)-.5;float r=h(id.x+s12*7,id.y,sd+6);if(r<w*.022){vec2 p=(vec2(h(id.x,id.y,s12),h(id.x,id.y,s12+99))-.5)*.6;float d=length((z-p)*vec2(1.,.4+h(id.x,s12,5)));c=mix(c,vec3(h(id.y,s12,6)<.6?.95:.03),smoothstep(.05,.02,d-.1*h(id.x,id.y,s12+7))*.85);}}
 float l=lum(c);vec3 cd=mix(vec3(l),c,.55)*vec3(.88,.985,.96)+vec3(.004,.012,.022)*(1.-l);c=mix(c,cd,uW[3]);
 if(uW[1]>0.){float gz=max(1.,uR.y/1300.);ivec2 g=ivec2(gl_FragCoord.xy/gz);float n=h(g.x,g.y,s24)+h(g.x/2,g.y/2,s24+7)*.6-.8;c+=n*uW[1]*.42*(1.-.55*l);}
 if(uW[4]>0.){vec2 d=abs(q)-vec2(a,1.)*.5+.05;float r=length(max(d,0.))+min(max(d.x,d.y),0.)-.05;c*=1.-uW[4]*smoothstep(-.012,-.001,r);c*=1.-uW[4]*.75*smoothstep(.25,.95,length(q/vec2(a,1.))*1.35);}
 if(uW[6]>0.){vec4 t=texture(uC,vU);c=c*(1.-t.a)+t.rgb;}
 o=vec4(clamp(c,0.,1.),1.);}`;

// one picture as a plane in space. Its fault moves the picture together with its outline, so pieces hang over the edge
const PV = `#version 300 es
uniform vec3 uO,uU,uV;uniform vec2 uHf;uniform float uA,uGrow;out vec2 vP;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=c*(uHf+uGrow);vec3 P=uO+vP.x*uU+vP.y*uV;gl_Position=vec4(P.x*2./uA,P.y*2.,0.,1.-P.z/2.4);}`;
const PF = `#version 300 es
precision highp float;precision highp int;in vec2 vP;out vec4 o;uniform sampler2D uI;uniform vec2 uHf;uniform vec4 uCr,uE,uG;uniform vec2 uX;uniform float uStill;
float h(int a,int b,int c){uvec3 q=uvec3(ivec3(a,b,c)+8192)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=2246822519u;n^=n>>13;return float(n>>8)/16777216.;}
float n1(float x,int k,int s){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(h(int(i),k,s),h(int(i)+1,k,s),f);}
// melt comes in jolts: for a moment the columns drop, then the picture snaps back. x is the strength now, y the number of the jolt
vec2 jolt(float t,int sd){float T=t/.85+h(sd,41,7);int k=int(floor(T));float u=fract(T)*.85,a=.38*h(k,42,sd),l=.1+.3*h(k,43,sd);float on=h(k,44,sd)<.62&&u>a&&u<a+l?.55+.45*h(int(floor(t*14.)),45,sd):0.;return vec2(uStill>.5?1.:on,float(k));}
// colour correction of the pictures: exposure contrast saturation warmth, tint fade, and the shift that matches a picture to the first one
uniform vec4 uGr;uniform vec2 uGt;uniform vec3 uMa,uMb;
vec3 grade(vec3 c){c=max(c*uMa+uMb,0.);c*=exp2(uGr.x)*vec3(1.+uGr.w*.26+uGt.x*.1,1.+uGr.w*.03-uGt.x*.2,1.-uGr.w*.3+uGt.x*.1);c=mix(c,1.-(1.-.85)*exp(-(c-.85)/.15),step(.85,c));   // light tones roll off, they do not clip
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,1.+uGr.z),0.);float g=uGr.y>0.?1.+uGr.y*1.6:1.+uGr.y*.6;vec3 a=pow(c/.45,vec3(g))*.45,b=1.-.55*pow(max(1.-c,0.)/.55,vec3(g));c=mix(a,b,step(.45,c));return clamp(c*(1.-uGt.y*.24)+uGt.y*vec3(.13,.13,.15),0.,1.);}
// the outline of a cut stone: 1 an emerald cut with its corners taken off, 2 an oval
vec3 stone(vec2 p,out vec2 n){vec2 q=abs(p),g=vec2(p.x<0.?-1.:1.,p.y<0.?-1.:1.);if(uE.w>1.5){vec2 e=q/uHf;float k=length(e);float a=atan(e.y,e.x)*5.0930;float f=(floor(a)+.5)/5.0930;n=vec2(cos(f),sin(f))*g;float d=dot(e,vec2(cos(f),sin(f)))/cos(.5/5.0930)-1.;return vec3(d*min(uHf.x,uHf.y),fract(a),k);}float ch=.42*min(uHf.x,uHf.y),a=q.x-uHf.x,b=q.y-uHf.y,c=(q.x+q.y-uHf.x-uHf.y+ch)*.7071;float d=max(max(a,b),c);n=d==a?vec2(g.x,0):d==b?vec2(0,g.y):g*.7071;float m=d==a?max(b,c):d==b?max(a,c):max(a,b);return vec3(d,d-m,0);}
float box(vec2 p){vec2 d=abs(p)-uHf+uG.x;return length(max(d,0.))+min(max(d.x,d.y),0.)-uG.x;}
vec4 pic(vec2 p,float l){vec2 u=uCr.xy+p*uCr.zw;u=1.-abs(mod(u,2.)-1.);return vec4(textureLod(uI,u,uX.y+l).rgb,1);}
void main(){
 vec2 p=vP;int ty=int(uE.x),sd=int(uG.z);float A=uE.y,t=uG.w,px=uX.x,al=1.;
 float pull=0.;
 if(ty==1){vec2 jl=jolt(t,sd);A*=jl.x;int jk=int(jl.y);if(A>0.){float cx=floor(p.x/max(px*1.6,.0016)),wv=n1(cx*.045,1+jk,sd),w2=n1(cx*.011,2+jk,sd);float d=A*(.012+.05*wv*wv+.035*h(int(cx),3,sd)*wv);p.y+=d-A*.03;float y0=uHf.y*(.9*w2-.35)+.02*h(int(cx),4,sd);if(p.y<y0){float k=A*(.35+.6*wv);pull=(y0-p.y)*k;}}}
 if(ty==2){for(int j=0;j<2;j++){vec2 c=j==0?vec2(.085,.034):vec2(.03,.022);ivec2 id=ivec2(floor(p/c+vec2(.3,.6)));int tt=int(floor(t*(j==0?2.5:5.)+h(id.x,id.y,sd)));float near=smoothstep(.15,.9,n1(p.x*9.+float(tt/6),5+j,sd))+.7*smoothstep(-.03,.01,max(abs(p.x)-uHf.x,abs(p.y)-uHf.y));if(h(id.x+tt*13,id.y,sd+j)<A*.6*near)p+=(vec2(h(id.x,id.y+tt,sd+7),h(id.x,id.y+tt,sd+8))-.5)*vec2(.16,.06)*(.5+A);}}
 if(ty==5){float rw=floor(p.y/max(px*2.5,.0025));float b=smoothstep(.45,.75,n1(rw*.03+t*.6,6,sd));p.x+=(mod(rw,2.)*2.-1.)*A*(.003+.03*b*b);}
 vec2 fn=vec2(0);vec3 st=uE.w>0.?stone(p,fn):vec3(0);float d=uE.w>0.?st.x:box(p),fl=1.,fe=0.;al=1.-smoothstep(-px*.6,px*.6,d);
 vec2 s=p;
 // two steps of facets around a flat table: each one bends the picture its own way and takes its own light
 if(uE.w>0.){float w=min(uHf.x,uHf.y)*.17,k=-d/w;if(k<2.){float lv=floor(max(k,0.));s+=fn*(lv<.5?-.05:.03);fl=1.+dot(fn,normalize(vec2(-.5,.86)))*(lv<.5?.5:-.3);}float r=min(abs(k-1.),abs(k-2.))*w;fe=smoothstep(px*1.4,px*.3,min(r,abs(d)));if(k<2.&&uE.w<1.5)fe=max(fe,smoothstep(px*1.6,px*.3,abs(st.y)*.6));}
 s.y+=pull;vec3 c=pic(s,0.).rgb;
 if(ty==1&&pull>0.){float b=dot(c,vec3(.3,.59,.11));for(int i=1;i<=6;i++){vec3 q=pic(s+vec2(0.,float(i)*.012*A),0.).rgb;float w=dot(q,vec3(.3,.59,.11));if((h(sd,9,1)<.5)?w<b:w>b){b=w;c=q;}}}
 if(ty==3){vec3 q=pic(s+vec2(.035,.012)*A*(1.+.4*sin(t*.8)),1.).rgb;c=mix(c,q,.5);}
 c=grade(c);c=pow(c,vec3(1.+uG.y*2.2))*(1.-.65*uG.y);if(uE.w>0.){c=c*fl+max(fl-1.,0.)*.12;c=mix(c,vec3(1),fe*.42);}
 if(ty==4){vec2 q=(p/uHf-vec2(h(sd,2,2)-.5,h(sd,3,2)-.5)*1.1)*vec2(uHf.x/uHf.y>1.?1.:.9,1.);vec3 g=vec3(0);for(int i=0;i<4;i++){vec2 e=(vec2(i&1,i>>1)-.5)*.06;g+=pic(s+e,4.5).rgb;}g*=.25;float H=exp(-dot(q,q)*2.3);c=1.-(1.-c)*exp(-A*(g*1.3+(.35+g)*5.5*H));}
 float a=al*uE.z;o=vec4(c*a,a);
 // four silver prongs hold the stone
 if(uE.w>0.){vec2 g=vec2(vP.x<0.?-1.:1.,vP.y<0.?-1.:1.),q=abs(vP),e=uE.w>1.5?uHf*.7071:uHf-.21*min(uHf.x,uHf.y),u=normalize(uE.w>1.5?1./uHf:vec2(1)),v=vec2(-u.y,u.x);vec2 l=vec2(dot(q-e,u),dot(q-e,v));float L=.036,x=(L*.42-l.x)/(L*1.42);l.y+=.011*sin(x*2.6)*(.6+.4*x);float w=.0088*pow(max(0.,1.-x),.62)*smoothstep(-.12,.16,x)+.0004,k=l.y/w;if(x>-.1&&x<1.02&&abs(k)<1.25){float cv=(1.-smoothstep(1.-px/w,1.+px/w*.5,abs(k)));float z=sqrt(max(0.,1.-k*k)),y=k*g.x*g.y;float m=.16+.95*smoothstep(-.1,.75,y*.6+z*.55)-.75*smoothstep(.25,.6,y)*(1.-smoothstep(.6,.85,y))+.35*pow(z,14.);o=mix(o,vec4(vec3(clamp(m,.05,1.)),1),cv);}}}`;

// a cut stone: a solid of flat facets, and every facet shows its own piece of a picture or a video, each with its own fault
const GV = `#version 300 es
uniform vec3 uPt[9];uniform vec2 uLp[9];uniform float uA;uniform int uCount;out vec2 vP;out float vE;void main(){int t=gl_VertexID/3,k=gl_VertexID%3;int i=k==0?0:k==1?t+1:(t+1)%uCount+1;vec3 P=uPt[i];vP=uLp[i];vE=k==0?1.:0.;gl_Position=vec4(P.x*2./uA,P.y*2.,0.,1.-P.z/2.4);}`;
const GF = `#version 300 es
precision highp float;precision highp int;in vec2 vP;in float vE;out vec4 o;uniform sampler2D uI;uniform vec4 uCr;uniform vec4 uS;uniform vec3 uNo;uniform float uLod,uDm,uRim,uH,uStill;
float h(int a,int b,int c){uvec3 q=uvec3(ivec3(a,b,c)+8192)*uvec3(1597334673u,3812015801u,2798796415u);uint n=(q.x^q.y^q.z)*1597334673u;n^=n>>15;n*=2246822519u;n^=n>>13;return float(n>>8)/16777216.;}
// colour correction of the pictures: exposure contrast saturation warmth, tint fade, and the shift that matches a picture to the first one
uniform vec4 uGr;uniform vec2 uGt;uniform vec3 uMa,uMb;
vec3 grade(vec3 c){c=max(c*uMa+uMb,0.);c*=exp2(uGr.x)*vec3(1.+uGr.w*.26+uGt.x*.1,1.+uGr.w*.03-uGt.x*.2,1.-uGr.w*.3+uGt.x*.1);c=mix(c,1.-(1.-.85)*exp(-(c-.85)/.15),step(.85,c));   // light tones roll off, they do not clip
 float l=dot(c,vec3(.3,.59,.11));c=max(mix(vec3(l),c,1.+uGr.z),0.);float g=uGr.y>0.?1.+uGr.y*1.6:1.+uGr.y*.6;vec3 a=pow(c/.45,vec3(g))*.45,b=1.-.55*pow(max(1.-c,0.)/.55,vec3(g));c=mix(a,b,step(.45,c));return clamp(c*(1.-uGt.y*.24)+uGt.y*vec3(.13,.13,.15),0.,1.);}
vec3 pic(vec2 p){vec2 u=uCr.xy+p*uCr.zw;u=1.-abs(mod(u,2.)-1.);return textureLod(uI,u,uLod).rgb;}
void main(){int sd=int(uS.x),id=int(uS.y);float t=uS.z,R=uS.w;vec2 p=vP;
 // the same faults as on the screens: squares out of place, columns that drop, torn rows, a second copy, burnt light. A facet keeps one for a while, then takes another
 float T=t/2.3+h(id,1,sd);int k=int(floor(T)),ty=(id*3+k*2+sd)%5;float px=1./uH,pull=0.;
 if(ty==0)for(int j=0;j<2;j++){vec2 c=R*(j==0?vec2(.62,.25):vec2(.24,.17));ivec2 q=ivec2(floor(p/c+vec2(.3,.6)));int tt=int(floor(t*(j==0?2.5:5.)+h(q.x,q.y,sd+id)));if(h(q.x+tt*13,q.y,sd+j+id)<.42)p+=(vec2(h(q.x,q.y+tt,sd+7),h(q.x,q.y+tt,sd+8))-.5)*R*vec2(1.3,.5);}
 if(ty==1){float J=t/.85+h(id,41,sd);int w=int(floor(J));float u=fract(J)*.85,on=uStill>.5?1.:h(w,44,sd+id)<.62&&u>.3*h(w,42,sd)&&u<.3*h(w,42,sd)+.12+.3*h(w,43,sd)?1.:0.;if(on>0.){float cx=floor(p.x/max(px*1.6,R*.025)),y0=R*(.8*h(int(cx/6.),3+w,sd)-.2+.2*h(int(cx),4+w,sd));p.y+=on*R*.18*h(int(cx),5+w,sd);if(p.y<y0)p.y+=(y0-p.y)*(.55+.45*h(int(cx),6+w,sd));}}
 if(ty==2){float rw=floor(p.y/max(px*2.5,R*.04)),b=smoothstep(.35,.8,.5+.5*sin(rw*.5+t*2.+float(id)));p.x+=(mod(rw,2.)*2.-1.)*R*(.03+.28*b*b);}
 vec3 c=pic(p);if(ty==3)c=mix(c,pic(p+R*vec2(.3,.12)*(1.+.4*sin(t*.8))),.5);if(ty==4){float H=exp(-dot(p,p)/(R*R)*3.);c=1.-(1.-c)*exp(-(.35+c)*3.4*H);}
 c=grade(c);c=pow(c,vec3(1.+uDm*2.2))*(1.-.65*uDm);
 float l=dot(uNo,normalize(vec3(-.45,.7,.55))),sp=pow(max(dot(reflect(vec3(0,0,-1),uNo),normalize(vec3(-.5,.62,.6))),0.),14.);c=c*(.62+.62*max(l,0.))+.05*uNo.z+sp*.75;
 c=mix(vec3(.93),c,smoothstep(uRim*.5,uRim*1.6,vE));o=vec4(c,1);}`;

function make(gl, rng) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const link = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p)); return p; }, p = link(VS, FS), pp = link(PV, PF), gp = link(GV, GF), Y = {}, Q = {}; for (const n of ['uPt', 'uLp', 'uA', 'uCount', 'uI', 'uCr', 'uS', 'uNo', 'uLod', 'uDm', 'uRim', 'uH', 'uStill', 'uGr', 'uGt', 'uMa', 'uMb']) Y[n] = gl.getUniformLocation(gp, n); for (const n of ['uGr', 'uGt', 'uMa', 'uMb', 'uO', 'uU', 'uV', 'uHf', 'uA', 'uGrow', 'uI', 'uCr', 'uE', 'uG', 'uX', 'uStill']) Q[n] = gl.getUniformLocation(pp, n);
  const u = n => gl.getUniformLocation(p, n), U = {}; for (const n of ['uA', 'uB', 'uC', 'uF', 'uW', 'uR', 'uP', 'uN', 'uT', 'uHas', 'uSeed', 'uMid', 'uStill', 'uOp', 'uMode', 'uPaper']) U[n] = u(n);
  const texture = (min, wrap) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
  gl.activeTexture(gl.TEXTURE1); const A = texture(gl.LINEAR_MIPMAP_LINEAR), none = texture(gl.LINEAR), B = texture(gl.LINEAR_MIPMAP_LINEAR), C = texture(gl.LINEAR); gl.activeTexture(gl.TEXTURE0);
  const vao = gl.createVertexArray(), many = gl.createFramebuffer(), one = gl.createFramebuffer(), set = gl.createFramebuffer(), col = gl.createRenderbuffer(), dep = gl.createRenderbuffer(), type = POST.Type(); let W = 0, H = 0;
  function size(w, h) { if (w === W && h === H) return; W = w; H = h; const s = Math.min(4, gl.getParameter(gl.MAX_SAMPLES));
    gl.bindRenderbuffer(gl.RENDERBUFFER, col); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.RGBA8, w, h); gl.bindRenderbuffer(gl.RENDERBUFFER, dep); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, s, gl.DEPTH_COMPONENT24, w, h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, many); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, col); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, dep);
    gl.bindTexture(gl.TEXTURE_2D, B); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, one); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, B, 0);
    gl.bindTexture(gl.TEXTURE_2D, A); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, set); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, A, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  function put(t, src, mip) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !mip); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); if (mip) gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0); }
  // the pictures: each has its own texture, a video sends its current frame
  const load = shot => { if (!shot.tex) { gl.activeTexture(gl.TEXTURE1); shot.tex = texture(gl.LINEAR_MIPMAP_LINEAR); } if (!shot.video || shot.video.readyState > 1) { put(shot.tex, shot.el, true); shot.ready = true; } }, drop = shot => { if (shot.tex) gl.deleteTexture(shot.tex); shot.tex = null; shot.ready = false; };
  // where the cut-out pieces of the silver are at this moment
  function panels(L, amt, t, seed, a) { if (!amt) return []; const out = [], n = Math.round(L ? 1 + amt * 4 : 1 + amt * 5);
    for (let i = 0; i < n; i++) { const q = rng(seed * 31 + L * 977 + i * 131 + 5), T = 1.5 + q() * 2.2, e = Math.floor(t / T + q()), R = rng(seed * 57 + L * 1931 + i * 389 + e * 6151 + 11), b = R(), g = R(), tall = R() < .5, hw = a * (tall ? .09 + .1 * R() : .16 + .15 * R()), hh = tall ? .13 + .15 * R() : .06 + .1 * R(), y = L ? .36 : .8, w = t * .6 + i * 2.1;
      const c = [(b - .5) * (a - hw), (g - .5) * y], z = L ? .5 + .6 * R() : .35 + .75 * R();
      out.push({ c: [c[0] + .012 * Math.sin(w), c[1] + .01 * Math.cos(w * 1.3)], f: [hw, hh], r: (R() - .5) * .3 + .035 * Math.sin(w * .8), k: [(R() - .5) * 1.3 + .3 * Math.sin(w * .9), (R() - .5) * 1.1 + .3 * Math.cos(w * .7)], s: L ? [c[0] * .7 + (R() - .5) * .16, (R() - .5) * .14] : [(R() - .5) * a * .7, (R() - .5) * .6], z }); }
    return out; }
  /* o: w h t seed · f the 20 amounts of the two layers · whole the 7 of the frame · shots, planes {list yaw pitch pivot} · paper [r g b] · type for POST.Type · silver() draws the silver */
  function frame(o) { const { w, h, t } = o, a = w / h; size(w, h);
    // the set: paper and pictures
    if (type.draw({ w, h, t, ...o.type })) put(C, type.over, false);
    gl.bindFramebuffer(gl.FRAMEBUFFER, many); gl.viewport(0, 0, w, h); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.clearColor(...o.paper, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(pp); gl.bindVertexArray(vao); gl.uniform1i(Q.uI, 1); gl.uniform1f(Q.uA, a); gl.uniform1f(Q.uStill, o.still ? 1 : 0); const tone = (U, S) => { gl.uniform4fv(U.uGr, o.grade.slice(0, 4)); gl.uniform2fv(U.uGt, o.grade.slice(4)); gl.uniform3fv(U.uMa, S.mul || [1, 1, 1]); gl.uniform3fv(U.uMb, S.add || [0, 0, 0]); }; gl.activeTexture(gl.TEXTURE1);
    o.planes.list.forEach((q, i) => { const S = o.shots[q.s]; if (!S || !S.ready) return; const P = POST.pose(q, o.planes), near = 1 / (1 - P.C[2] / 2.4), px = 1 / h / near; gl.bindTexture(gl.TEXTURE_2D, S.tex); gl.uniform3fv(Q.uO, P.C); gl.uniform3fv(Q.uU, P.U); gl.uniform3fv(Q.uV, P.V); gl.uniform2fv(Q.uHf, q.f); tone(Q, S); gl.uniform1f(Q.uGrow, q.fx || q.cut ? .11 : 0); gl.uniform4fv(Q.uCr, q.cr); gl.uniform4f(Q.uE, ['', 'melt', 'blocks', 'ghost', 'burn', 'lines'].indexOf(q.fx || ''), q.amt || 0, q.alpha, q.cut || 0); gl.uniform4f(Q.uG, q.round || 0, S.dimmed, o.seed + (q.id || i) * 37, t); gl.uniform2f(Q.uX, px, Math.max(0, Math.log2(S.h * q.cr[3] * px))); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); });
    
    if (o.planes.stone.length) { gl.useProgram(gp); gl.uniform1i(Y.uI, 1); gl.uniform1f(Y.uA, a); gl.uniform1f(Y.uH, h); gl.uniform1f(Y.uStill, o.still ? 1 : 0); for (const q of o.planes.stone) { const S = o.shots[q.s]; if (!S || !S.ready) continue; gl.bindTexture(gl.TEXTURE_2D, S.tex); tone(Y, S); gl.uniform3fv(Y.uPt, q.pts.flat()); gl.uniform2fv(Y.uLp, q.loc.flat()); gl.uniform1i(Y.uCount, q.pts.length - 1); gl.uniform4fv(Y.uCr, q.cr); gl.uniform4f(Y.uS, o.seed % 997, q.id, t, q.R); gl.uniform3fv(Y.uNo, q.n); gl.uniform1f(Y.uDm, S.dimmed); gl.uniform1f(Y.uLod, Math.max(0, Math.log2(S.h * q.cr[3] / h))); gl.uniform1f(Y.uRim, 1.1 / h / q.R); gl.drawArrays(gl.TRIANGLES, 0, (q.pts.length - 1) * 3); } }
    gl.bindVertexArray(null); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, set); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    gl.bindTexture(gl.TEXTURE_2D, A); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.generateMipmap(gl.TEXTURE_2D);
    // the silver, with the set reflected in it
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, A); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER, many); o.silver(w, h);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, one); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const L = panels(1, o.f[11], t, o.seed, a), dat = new Float32Array(MAX * 2 * 12); L.forEach((q, i) => dat.set([...q.c, ...q.f, Math.cos(q.r), Math.sin(q.r), ...q.k, ...q.s, q.z, 0], MAX * 12 + i * 12)); const f = o.f.slice(); f[0] = f[1] = 0; const whole = o.whole.slice(); whole[6] = 1;
    gl.viewport(0, 0, w, h); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(p); gl.bindVertexArray(vao);
    [[A, 0, 'uA'], [B, 1, 'uB'], [C, 2, 'uC']].forEach(([x, i, n]) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); gl.uniform1i(U[n], i); }); gl.activeTexture(gl.TEXTURE1); gl.generateMipmap(gl.TEXTURE_2D); gl.activeTexture(gl.TEXTURE0);
    gl.uniform1fv(U.uF, f); gl.uniform1fv(U.uW, whole); gl.uniform2f(U.uR, w, h); gl.uniform4fv(U.uP, dat); gl.uniform1iv(U.uN, [0, L.length]); gl.uniform1f(U.uT, t); gl.uniform1f(U.uHas, 1); gl.uniform1f(U.uMid, o.mid); gl.uniform1f(U.uOp, o.op); gl.uniform1f(U.uStill, o.still ? 1 : 0); gl.uniform1i(U.uMode, MODES.indexOf(o.mode)); gl.uniform3f(U.uPaper, ...o.paper); gl.uniform1f(U.uSeed, o.seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null); gl.bindTexture(gl.TEXTURE_2D, none); }
  return { load, drop, frame, boxes: type.boxes };
}
root.FX = { make, LAYER, WHOLE, MODES };
})(window);
