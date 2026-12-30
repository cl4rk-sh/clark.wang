// Ray-marched cumulus. World Y is altitude, Z points along the flight path.
export const fragmentShader = /* glsl */ `
precision highp sampler3D;
uniform sampler3D field;
uniform float time, aspect, pitch, roll;
uniform vec3 eye;
uniform vec2 look;
varying vec2 coord;
const mat3 rot=mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64);
vec2 noiseAt(vec3 p){return texture(field,p/8.).rg;}

float billow(vec3 p,vec3 center,vec3 radii){
  return (1.-length((p-center)/radii))*radii.y;
}

// Wide bases with uneven rising lobes. Keep the distant banks low enough
// that the route between them stays clear at reading height.
float outline(vec3 p){
  float lane=clamp(aspect*.62,.48,1.3);
  p.x/=lane;
  float d=-p.y-.78;
  if(p.x>0.){
    d=max(d,billow(p,vec3(4.3,.22,5.6),vec3(2.55,1.13,1.55)));
    d=max(d,billow(p,vec3(4.68,1.47,6.1),vec3(1.24,1.23,1.36)));
    d=max(d,billow(p,vec3(3.54,1.21,5.45),vec3(.9,.8,.94)));
    d=max(d,billow(p,vec3(3.14,.58,4.74),vec3(.7,.79,.9)));
    d=max(d,billow(p,vec3(5.36,2.15,6.8),vec3(1.76,1.45,1.82)));
  } else {
    d=max(d,billow(p,vec3(-4.8,.34,7.8),vec3(2.55,.88,1.92)));
    d=max(d,billow(p,vec3(-4.85,1.04,7.45),vec3(1.04,1.0,1.21)));
    d=max(d,billow(p,vec3(-6.32,.89,7.21),vec3(1.36,1.63,1.79)));
    d=max(d,billow(p,vec3(-2.66,-.16,3.34),vec3(1.42,1.02,1.18)));
  }
  return d;
}

float density(vec3 p,bool fine){
  p.x+=.08*sin(time*.13);
  vec3 q=p+vec3(.009*time,0.,.055*time);
  vec2 base=noiseAt(q*.49);
  float shape=max(outline(p),-.59-p.y+1.65*(base.r-.39)+.36*(base.g-.5));
  shape-=smoothstep(8.,12.,p.z)*.55;
  if(shape<-.72)return shape;
  float coarse=shape;
  // Warp cellular boundaries with turbulent noise to break round silhouettes.
  vec3 bend=vec3(base.g,base.r,base.g)-.5;
  q+=bend*.077;
  vec2 a=noiseAt(rot*q*1.42);
  vec2 b=noiseAt(q*3.45);
  shape+=.93*(a.r-.46)+.34*(b.r-.49)+.04*(a.g-.5);
  if(fine){
    vec2 c=noiseAt(rot*q*8.7);
    shape+=.13*(c.r-.51)+.024*(b.g-.5)+.011*(c.g-.5);
  }
  return mix(coarse,shape,smoothstep(-.72,-.36,coarse));
}

// A thin ice layer, sheared by upper-level winds.
float cirrus(vec3 ray){
  if(ray.y<.09)return 0.;
  vec2 uv=ray.xz/max(ray.y,.09);
  vec3 p=vec3(uv.x*.57+.005*time,uv.y*1.8,3.25);
  float warp=noiseAt(p*.19).g;
  p.y+=.72*p.x+warp*.84+.16*sin(3.*p.x);
  float cover=noiseAt(p*.41).g;
  p.y+=.28*noiseAt(p).g;
  p.xy*=vec2(1.9,3.4);
  float strand=.49*noiseAt(p).g+.26*noiseAt(2.17*p).g+
               .16*noiseAt(4.33*p).g+.09*noiseAt(9.01*p).g;
  return smoothstep(.48,.81,.56*cover+.44*strand)*smoothstep(.09,.33,ray.y);
}

// A rounded cross-section through each cloud cluster. Interpolate random
// control points with zero endpoint slope to avoid triangular peaks.
float profile(float x,float seed){
  float i=floor(x);
  float t=fract(x);
  return mix(noiseAt(vec3((i+.5)/8.,seed,2.2)).g,
             noiseAt(vec3((i+1.5)/8.,seed,2.2)).g,t*t*(3.-2.*t));
}

vec3 bank(vec3 sky,vec3 ray,float z,float altitude,float size,float seed,float haze){
  vec2 pos=eye.xy+ray.xy*((z-eye.z)/ray.z);
  vec2 uv=(pos+vec2(.021*time,-altitude))/size;
  float pixel=fwidth(uv.y);
  if(abs(uv.y) > 1.7) return sky;
  float x=uv.x+seed*6.;
  float y=uv.y-.49*(profile(x*.59,seed*2.41)-.5);
  float coverage=profile(x*.81,seed+.32);
  vec3 q=vec3(x,y,seed);
  vec2 a=noiseAt(q*1.08);
  vec2 b=noiseAt(rot*q*2.32);
  vec2 c=noiseAt(q*5.4);
  c.r=mix(c.r,.46,smoothstep(.04,.12,pixel));
  float soft=.56*(a.r-.42)+.28*(b.r-.46)+.12*(c.r-.47);
  float body=1.32*(coverage-.53)+.38+soft;
  float top=body-y;
  float bottom=y+.12+.34*soft;
  float shape=min(top,bottom);
  float feather=max(1.1*pixel,.078+.155*haze);
  float opacity=smoothstep(-feather,feather,shape)*smoothstep(-.23,.22,body);
  // Estimate exposure toward the upper left from a neighboring billow.
  float coverLeft=noiseAt((q+vec3(-.21,.14,0.))*1.08).r;
  float light=exp(-max(0.,top+.48*(coverLeft-a.r))*3.55);
  vec3 rgb=mix(vec3(.476,.568,.737),vec3(1.12,1.024,.87),light);
  rgb+=.21*(b.r+c.r-.92)+.084*clamp(y,0.,1.);
  return mix(sky,mix(rgb,vec3(.862,.897,.946),haze),opacity);
}
void main(){
  vec2 st=(coord-.5)*vec2(aspect,1.)+look*.038;
  st=mat2(cos(roll),sin(roll),-sin(roll),cos(roll))*st;
  vec3 ray=normalize(vec3(st.x,st.y+pitch,.95));
  vec3 sun=normalize(vec3(-.83,.51,.39));
  float light=max(0.,dot(ray,sun));
  vec3 horizon=vec3(.91,.932,.97);
  vec3 sky=mix(horizon,vec3(.086,.546,.86),1.-exp(-max(ray.y,0.)*7.6));
  sky=mix(sky,vec3(.018,.22,.52),smoothstep(.02,.78,ray.y));
  sky+=vec3(1.,.79,.58)*(.26*pow(light,5.)+.72*pow(light,25.));
  float veil=cirrus(ray);
  sky=mix(sky,vec3(.96,.975,1.),veil*(.08+.22*smoothstep(.23,.57,ray.y)));
  // The lower stratus sheet fills gaps between individual cloud clusters.
  if(ray.y<.045){
    vec3 sheet=vec3(st.x*6.6+time*.009,ray.y*11.2,1.9);
    vec2 rolls=noiseAt(sheet);
    float ripples=noiseAt(rot*sheet*2.67).r;
    float billows=.64*rolls.r+.26*ripples+.1*rolls.g;
    vec3 deck=mix(vec3(.681,.746,.857),vec3(1.,.981,.95),smoothstep(.22,.72,billows));
    sky=mix(sky,deck,(1.-smoothstep(-.159,.012,ray.y))*.86);
  }
  sky=bank(sky,ray,112.,3.42,2.18,4.54,.58);
  sky=bank(sky,ray,57.,1.66,2.16,6.74,.45);
  sky=bank(sky,ray,41.,.14,1.85,1.23,.42);
  sky=bank(sky,ray,29.,.31,1.94,2.64,.31);
  sky=bank(sky,ray,21.,-.56,1.25,3.35,.31);
  sky=bank(sky,ray,16.,-.46,1.98,5.41,.22);
  float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec4 cloud=vec4(0.);
  float t=.72;
  for(int i=0;i<76;i++){
    // Stratify the samples to prevent contour bands on distant billows.
    float stepSize=.039+t*.017;
    float offset=.32+.36*fract(jitter+float(i)*.618034);
    vec3 p=eye+ray*(t+stepSize*offset);
    if(p.y>4.35 || cloud.a>.992 || p.z>12.) break;

    float d=density(p,true);
    if(d>0.){
      float a=(1.-exp(-min(d,.52)*stepSize*16.))*(1.-smoothstep(10.5,12.,p.z));
      float s1=max(0.,density(p+sun*.14,false));
      float s2=max(0.,density(p+sun*.38,false));
      float s3=max(0.,density(p+sun*.96,false));
      float tau=.65*d+3.1*s1+3.8*s2+2.5*s3;
      // Direct sunlight and a softer, multiply scattered component.
      float direct=.74*exp(-tau*1.65)+.26*exp(-tau*.285);
      float ambient=clamp(.53+.18*p.y-.46*s3-.29*d,0.,1.);
      vec3 diffuse=mix(vec3(.051,.094,.194),vec3(.38,.469,.655),ambient);
      vec3 radiance=diffuse+vec3(1.,.745,.435)*direct*(.96+.57*pow(light,5.));
      vec3 lit=sqrt(radiance);
      lit-=.72*max(lit-vec3(.94),vec3(0.));
      lit=mix(lit,vec3(.896,.897,.945),smoothstep(4.,13.,t)*.61);
      cloud+=(1.-cloud.a)*vec4(lit*a,a);
    }
    t+=stepSize+min(.56,max(0.,-d-.12)*.38);
  }
  vec3 col=sky*(1.-cloud.a)+cloud.rgb;
  float shade=(1.-smoothstep(.14,.49,abs(coord.x-.5)))*exp(-19.*pow(abs(coord.y-.46),2.));
  col=mix(col,vec3(.038,.235,.49),.34*shade);
  gl_FragColor=vec4(col+.006*(jitter-.5),1.);
}
`;
