import { sunlight } from "./atmosphere.js?rev=20261226-r1";
import { twilight } from "./daylight.js?rev=20261226-r1";
import { practicalPass } from "./harbour-light.js?rev=20261226-r1";
import { CLOUD_HEIGHT, MAX_CLOUDS } from "./smoke.js?rev=20261226-r1";
import { WATER } from "./theatre.js?rev=20261226-r1";
import { queuePrograms } from "./staging.js?rev=20261226-r1";
const T = window.THREE;
const vertexShader = `
  varying vec2 tex;
  void main() {
    tex=uv;
    gl_Position=vec4(position.xy,0.,1.);
  }
`;
const depth = `
  varying vec2 tex;
  uniform sampler2D colour;
  uniform sampler2D depthMap;
  uniform vec2 pixel;
  uniform vec2 clip;
  uniform vec2 extent;
  uniform vec3 solar,vertical;
  uniform float eyeHeight;
  float distanceAt(vec2 coord){
    float d=textureLod(depthMap,coord,0.).x;
    return clip.x/(1.-d*clip.y);
  }
`;
// Half-resolution ambient obscurance. Reconstruct the normal using the closer
// neighbour on each axis so a distant wall doesn't darken a foreground edge.
const ambientShader =
  depth +
  `
  #include <packing>
  uniform mat4 shadowFromEye;
  uniform sampler2D sunDepth;
  uniform float hasSun;
  uniform int count;
  uniform vec4 clouds[${MAX_CLOUDS}];
  uniform float density[${MAX_CLOUDS}];
  // Smoke slices blend over colour without writing depth. Attenuate only
  // effects *behind* smoke, using the same flattened ellipsoid as sight.
  // The extra dot product stretches the vertical axis in eye space.
  float throughSmoke(vec3 p){
    if(count==0)return 1.;
    float scale=${1 / (CLOUD_HEIGHT * CLOUD_HEIGHT) - 1};
    float h=dot(p,vertical),len=length(p);
    float a=dot(p,p)+scale*h*h;
    float veil=0.;
    for(int i=0;i<${MAX_CLOUDS};i++){
      if(i>=count)break;
      vec3 q=clouds[i].xyz;
      float y=dot(q,vertical);
      float t=(dot(q,p)+scale*y*h)/a;
      float d2=max(0.,dot(q,q)+scale*y*y-t*t*a);
      float r2=clouds[i].w*clouds[i].w;
      if(d2>=r2)continue;
      float span=sqrt((r2-d2)/a);
      float path=max(0.,min(1.,t+span)-max(0.,t-span))*len;
      veil+=path*density[i]*min(1.,2.4*(1.-d2/r2));
    }
    return 1.-smoothstep(.035,2.1,veil);
  }
  vec3 pointAt(vec2 coord){
    return vec3((coord*2.-1.)*extent,-1.)*distanceAt(coord);
  }
  float obscurance(vec3 p,vec2 centre){
    if(p.z < -77.)return 0.;
    vec2 x=vec2(pixel.x,0.),y=vec2(0.,pixel.y);
    vec3 e=pointAt(centre+x)-p,w=p-pointAt(centre-x),n=pointAt(centre+y)-p,s=p-pointAt(centre-y);
    vec3 normal=normalize(cross(abs(e.z)<abs(w.z)?e:w,abs(n.z)<abs(s.z)?n:s));
    float shade=0.;
    float spin=6.283185*fract(dot(floor(gl_FragCoord.xy),vec2(.25,.5625)));
    vec2 spoke=vec2(cos(spin),sin(spin));
    vec2 radius=clamp(.62/(-p.z*extent.y),pixel.y*5.,.22)*vec2(extent.y/extent.x,1.);
    for(int i=0;i<14;i++){
      float f=(float(i)+1.)/14.;
      vec2 q=centre+spoke*radius*(.032+f*f*.968);
      vec3 delta=pointAt((floor(q/pixel)+.5)*pixel)-p;
      float d2=dot(delta,delta);
      float slope=dot(normal,delta)*inversesqrt(.00004+d2);
      shade+=max(0.,slope-.09)*max(0.,1.-d2*.61);
      spoke=mat2(-.73737,.67549,-.67549,-.73737)*spoke;
    }
    return min(1.,shade*.236)*(1.-smoothstep(48.,77.,-p.z));
  }
  // Integrate low sea mist from the lens to the first opaque surface. Sample
  // the actual sun shadow map, so a roof or a moving rotor can cut a shaft
  // even when both the caster and the sun are outside the player's view.
  vec2 airLight(vec3 p){
    float reach=length(p);
    vec3 ray=p*min(1.,72./reach);
    vec3 entry=shadowFromEye[3].xyz;
    vec3 span=mat3(shadowFromEye)*ray;
    float climb=dot(ray,vertical);
    float shift=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
    vec2 air=vec2(0.);
    for(int i=0;i<14;i++){
      float t=(float(i)+shift)/14.;
      vec3 s=entry+t*span;
      float haze=1./(1.+.078*max(0.,eyeHeight+climb*t));
      float open=step(s.z-.00014,unpackRGBAToDepth(textureLod(sunDepth,s.xy,0.)));
      // Beyond the focused shadow map blend back to open air. Never
      // stretch the last row of texels up into the sky from a high cockpit.
      vec3 edge=abs(s-.5);
      float outside=smoothstep(.45,.50,max(edge.x,max(edge.y,edge.z)));
      air+=vec2(mix(open,1.,outside),1.)*haze;
    }
    return air*(min(1.,reach/72.)/14.);
  }
  void main(){
    // At half resolution the interpolated UV falls *between* depth texels.
    // Sampling neighbours from there can hit the same pixel twice and paint
    // horizontal bands of false occlusion across sloping sand or open water.
    vec2 centre=min((2.*gl_FragCoord.xy+.5)*pixel,1.-.5*pixel);
    vec3 p=pointAt(centre);
    float pass=throughSmoke(p);
    if(pass<=0.){
      gl_FragColor=vec4(0.,0.,0.,clamp(-p.z/80.,0.,1.));
      return;
    }
    vec2 air=hasSun>.5 ? airLight(p) : vec2(0.);
    gl_FragColor=vec4(vec3(obscurance(p,centre),air)*pass,clamp(-p.z/80.,0.,1.));
  }
`;

// A small colour pyramid keeps sparks amber, beacons red and sun glints
// white. Threshold before downsampling so a thin brilliant edge survives.
const highlights = `
  varying vec2 tex;
  uniform sampler2D colour;
  uniform vec2 pixel;
  uniform float dusk;
  vec3 pick(vec2 offset){
    vec3 c=texture2D(colour,tex+offset*pixel).rgb;
    float hot=max(max(c.r,c.b),c.g);
    return c*c*smoothstep(.74-.083*dusk,1.,.66*hot+.34*dot(c,vec3(.24,.63,.13)));
  }
  void main(){
    vec3 light=pick(vec2(-1.,-1.))+pick(vec2(-1.,1.))+
               pick(vec2(1.,-1.))+pick(vec2(1.,1.));
    gl_FragColor=vec4(light*.25,1.);
  }
`;
const diffuse = `
  varying vec2 tex;
  uniform sampler2D source;
  uniform vec2 stepSize;
  void main(){
    vec3 sum=vec3(0.);
    for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){
      vec2 tap=vec2(float(x),float(y));
      float weight=(2.-abs(tap.x))*(2.-abs(tap.y));
      sum+=weight*texture2D(source,tex+tap*stepSize).rgb;
    }
    gl_FragColor=vec4(sum/16.,1.);
  }
`;
const composeShader =
  depth +
  `
  uniform sampler2D ambient,halation;
  uniform float inspection;
  uniform float rain,dusk;
  // Pick up the *local* scenery in the sea and wet asphalt from this frame's
  // resolved depth, leaving the coast mirror and probes intact off screen.
  vec3 reflection(vec3 base,float amount,float depth){
    if(amount<.056||depth>76.)return base;
    vec3 p=vec3((tex*2.-1.)*extent,-1.)*depth;
    // The alpha channel also carries subpixel foliage coverage.
    float h=eyeHeight+dot(p,vertical);
    bool ocean=abs(h-(${WATER}))<.16 && amount>.42;
    if(!ocean&&(abs(h)>.046||depth>48.))return base;
    vec3 eye=normalize(p);
    vec3 ray=reflect(eye,vertical);
    if(ocean){
      float slope=.72-amount;
      ray=normalize(ray+slope*(.54*vertical+.21*cross(eye,vertical)));
      amount=.82*(1.-smoothstep(44.,76.,depth));
    }
    float incidence=dot(ray,vertical);
    if(incidence<=.013||incidence>.924)return base;
    float side=0.,last=.0;
    vec2 uv=tex;
    for(int i=0;i<24;i++){
      float k=(float(i)+1.)/24.;
      float t=.075+(.24+depth*.026)*float(i)+k*k*(ocean?72.:48.);
      vec3 q=p+ray*t;
      if(q.z>-.12)break;
      uv=.5-q.xy/(2.*extent*q.z);
      if(any(greaterThan(abs(uv-.5),vec2(.5))))break;
      float gap=-q.z-distanceAt(uv);
      if(side<=0.&&gap>0.&&gap<1.1+(t-last)*1.7){
        float hi=t;
        for(int j=0;j<4;j++){
          float mid=(last+hi)*.5;
          q=p+ray*mid;
          uv=.5-q.xy/(2.*extent*q.z);
          if(-q.z>distanceAt(uv))hi=mid;
          else last=mid;
        }
        q=p+ray*hi;
        uv=.5-q.xy/(2.*extent*q.z);
        float diff=abs(-q.z-distanceAt(uv));
        float fade=(1.-smoothstep(.414,.497,max(abs(uv.x-.5),abs(uv.y-.5))))*
          (1.-smoothstep(.27,1.37,diff))*(1.-smoothstep(23.,ocean?89.:62.,t));
        if(ocean)fade*=smoothstep(.088,.41,t*incidence);
        vec2 blur=pixel*min(3.1,.44+hi*.074);
        vec3 reflected=textureLod(colour,uv,0.).rgb*.5;
        reflected+=textureLod(colour,uv+blur,0.).rgb*.25;
        reflected+=textureLod(colour,uv-blur,0.).rgb*.25;
        float weight=amount*fade*(.15+.72*pow(1.-incidence,3.));
        return mix(base,reflected*vec3(.91,.92,.94),weight);
      }
      side=gap;
      last=t;
    }
    return base;
  }
  void main(){
    vec4 result=texture2D(colour,tex);
    float metres=distanceAt(tex);
    vec3 c=reflection(result.rgb,1.-result.a,metres);
    // Briefly rack focus to the independently rendered foreground. Keep
    // target tracking and ordinary aimed or hip-fire frames perfectly sharp.
    if(inspection>.025){
      float radius=inspection*min(8.6,.0075/pixel.y)*smoothstep(.7,4.,metres);
      vec2 dir=vec2(.8,.6);
      vec3 sum=c;
      float total=1.;
      for(int i=0;i<24;i++){
        vec3 col=texture2D(colour,tex+pixel*radius*dir*sqrt((float(i)+.45)/24.)).rgb;
        float w=1.+2.3*smoothstep(.78,1.,col.r);
        sum+=col*w;total+=w;
        dir=mat2(-.737369,.67549,-.67549,-.737369)*dir;
      }
      c=mix(c,sum/total*.91,inspection);
    }
    float z=clamp(metres/80.,0.,1.);
    vec3 light=vec3(0.);
    float total=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 off=vec2(float(i),float(j));
      vec4 s=texture2D(ambient,tex+pixel*off*2.32);
      float w=1./(1.+abs(z-s.a)*190.+.41*dot(off,off));
      light+=s.rgb*w;
      total+=w;
    }
    light/=total;
    c*=1.-light.x*(.51-.082*dusk);
    vec3 view=normalize(vec3((tex*2.-1.)*extent,-1.));
    float facing=max(0.,dot(view,solar));
    float scatter=.034+.209*pow(facing,8.)+.115*pow(facing,39.);
    vec3 shafts=mix(vec3(1.,.606,.263),vec3(1.05,.394,.109),dusk)*scatter*light.y*(1.-.965*rain);
    vec3 mist=mix(vec3(.026,.043,.061),vec3(.051,.077,.095),rain)*light.z;
    mist*=mix(vec3(1.),vec3(.74,.73,.93),dusk);
    c+=(mist+shafts)*(1.-c*.81);
    vec2 lobe=pixel*8.;
    vec3 spill=texture2D(halation,tex).rgb*.56;
    spill+=(texture2D(halation,tex+lobe).rgb+texture2D(halation,tex-lobe).rgb+
      texture2D(halation,tex+vec2(lobe.x,-lobe.y)).rgb+
      texture2D(halation,tex+vec2(-lobe.x,lobe.y)).rgb)*.11;
    c+=spill*(.164+.072*dusk)*(1.-c*.76);
    // A gentle shoulder retains shape in backlit clouds. The weapon is
    // rendered separately and the centre stays free of distortion or blur.
    float luma=dot(c,vec3(.24,.62,.14));
    c=mix(vec3(luma),c,1.013-.073*rain);
    c=(c-.40)*(1.093-.047*dusk)+.387;
    c+=mix(vec3(-.019,.013,.032),vec3(.027,.009,-.008),smoothstep(.19,.79,luma));
    // Let the eye recover the wheel wells, silhouettes and doorways in
    // blue hour without bleaching deep black or widening lamp highlights.
    float toe=smoothstep(.014,.092,luma)*(1.-smoothstep(.11,.33,luma));
    c+=toe*vec3(.023,.029,.035)*(.24+.76*dusk);
    c=mix(c,(c-.32)*vec3(1.027,1.036,1.05)+vec3(.304,.329,.341),rain);
    vec3 peak=max(vec3(0.),c-.77);
    c-=peak*peak*1.06;
    c=max(c,vec3(.012,.021,.03));
    vec2 v=tex*2.-1.;
    c*=1.-.103*smoothstep(.36,1.85,dot(v,v));
    gl_FragColor=vec4(c,1.);
  }
`;
const backdropShader = `
  uniform float rain,dusk;
  uniform float studio;
  varying vec2 tex;
  uniform sampler2D colour;
  uniform vec2 pixel;
  void main(){
    // A disc-shaped aperture with extra weight given to highlights.
    vec3 total=vec3(0.);
    float weight=0.;
    vec2 v=vec2(1.,0.);
    for(int i=0;i<25;i++){
      vec2 offset=v*sqrt((float(i)+.3)/25.)*pixel*4.;
      vec3 c=texture2D(colour,tex+offset).rgb;
      float f=1.+2.4*smoothstep(.79,1.,c.r);
      total+=c*f;
      weight+=f;
      v=mat2(-.73737,.67549,-.67549,-.73737)*v;
    }
    vec3 c=total/weight;
    float y=dot(c,vec3(.23,.69,.08));
    c=mix(vec3(y),c,.81);
    c=mix(c,mix(vec3(.065,.19,.241),vec3(.05,.095,.201),dusk),.257);
    vec2 d=tex-vec2(.408,.71);
    vec3 key=mix(vec3(.27,.136,.04),vec3(.094,.14,.18),rain);
    c+=key*mix(vec3(1.),vec3(1.13,.7,.73),dusk)*exp(-dot(d,d)*14.);
    c*=.61+.45*smoothstep(.04,.67,tex.y);
    if(studio>.5) {
      vec2 rel=(tex-vec2(.35,.52))*vec2(1.94,1.48);
      vec3 wall=mix(vec3(.042,.087,.104),vec3(.367,.471,.484),exp(-dot(rel,rel)*3.32));
      float floorLight=.5+smoothstep(.05,.34,tex.y);
      c=mix(wall,c,.17+.18*(tex.y))*min(1.,floorLight);
    }
    gl_FragColor=vec4(c,1.);
  }
`;

export function createCinema(renderer, rain, lamp) {
  const post = new T.Scene(),
    quad = new T.Mesh(new T.PlaneGeometry(2, 2), null);
  const ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  post.add(quad);
  quad.frustumCulled = false;
  let finish,
    linkedHigh = false;
  const draw = (material, target = null) => {
    if (finish) {
      finish();
      finish = null;
    }
    quad.material = material;
    renderer.setRenderTarget(target);
    renderer.render(post, ortho);
  };
  const shader = (uniforms, fragmentShader) =>
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
  const settings = { encoding: T.sRGBEncoding, stencilBuffer: false };
  const back = new T.WebGLRenderTarget(1, 1, settings);
  const defocus = shader(
    {
      rain,
      dusk: twilight,
      studio: { value: 0 },
      colour: { value: back.texture },
      pixel: { value: new T.Vector2() },
    },
    backdropShader,
  );
  const size = new T.Vector2();
  let output,
    light,
    ambient,
    compose,
    uniforms,
    bright,
    glow,
    extract,
    blur,
    lamps;
  if (renderer.capabilities.isWebGL2) {
    const depthMap = new T.DepthTexture(1, 1, T.UnsignedIntType);
    output = new T.WebGLMultisampleRenderTarget(1, 1, {
      ...settings,
      depthTexture: depthMap,
    });
    output.samples = 4;
    light = new T.WebGLRenderTarget(1, 1, {
      depthBuffer: false,
      stencilBuffer: false,
    });
    bright = light.clone();
    glow = light.clone();
    uniforms = {
      depthMap: { value: depthMap },
      dusk: twilight,
      colour: { value: output.texture },
      solar: { value: new T.Vector3() },
      vertical: { value: new T.Vector3() },
      eyeHeight: { value: 0 },
      pixel: { value: new T.Vector2() },
      clip: { value: new T.Vector2() },
      extent: { value: new T.Vector2() },
    };
    ambient = shader(
      {
        ...uniforms,
        shadowFromEye: { value: new T.Matrix4() },
        sunDepth: { value: null },
        hasSun: { value: 0 },
        clouds: {
          value: Array.from({ length: MAX_CLOUDS }, () => new T.Vector4()),
        },
        density: { value: new Float32Array(MAX_CLOUDS) },
        count: { value: 0 },
      },
      ambientShader,
    );
    extract = shader(uniforms, highlights);
    lamps = practicalPass(renderer, uniforms, rain, light.texture);
    blur = shader(
      {
        source: { value: bright.texture },
        stepSize: { value: new T.Vector2() },
      },
      diffuse,
    );
    compose = shader(
      {
        ...uniforms,
        rain,
        inspection: { value: 0 },
        ambient: { value: light.texture },
        halation: { value: glow.texture },
      },
      composeShader,
    );
  }
  let lastBackground = -1,
    high;
  function resize() {
    renderer.getDrawingBufferSize(size);
    const h = Math.max(1, Math.min(448, Math.round(size.y * 0.5)));
    const w = Math.max(1, Math.round((size.x * h) / size.y));
    back.setSize(w, h);
    defocus.uniforms.pixel.value.set(1 / w, 1 / h);
    lastBackground = -1;
    high = !!output && renderer.shadowMap.enabled;
    if (output) {
      output.setSize(high ? size.x : 1, high ? size.y : 1);
      light.setSize(
        high ? Math.ceil(size.x / 2) : 1,
        high ? Math.ceil(size.y / 2) : 1,
      );
      uniforms.pixel.value.set(1 / size.x, 1 / size.y);
      bright.setSize(Math.ceil(light.width / 2), Math.ceil(light.height / 2));
      glow.setSize(Math.ceil(bright.width / 2), Math.ceil(bright.height / 2));
      blur.uniforms.stepSize.value.set(1.5 / bright.width, 1.5 / bright.height);
    }
    // Begin linking the real passes during island staging. The ambient,
    // highlight and blur targets are linear; the final two use the canvas.
    // A player starting on Performance may enable shadows in the menu.
    // Queue the additional passes there, not on the first frame in combat.
    if (finish === undefined || (high && !linkedHigh)) {
      finish?.();
      finish = queuePrograms(renderer, () => {
        quad.material = high ? [compose, defocus] : defocus;
        renderer.compile(post, ortho);
        if (!high) return;
        const previous = renderer.getRenderTarget();
        try {
          renderer.setRenderTarget(light);
          quad.material = [ambient, extract, blur];
          renderer.compile(post, ortho);
        } finally {
          renderer.setRenderTarget(previous);
        }
      });
      linkedHigh = high;
    }
  }
  function menu(scene, camera, portrait, time) {
    // Slow camera drift and distant wind need a lower cadence than the
    // interactive portrait, which still responds on every animation frame.
    if (time - lastBackground >= 1 / 24 || lastBackground < 0) {
      lastBackground = time;
      renderer.setRenderTarget(back);
      renderer.render(scene, camera);
    }
    defocus.uniforms.studio.value = portrait.studio ? 1 : 0;
    draw(defocus);
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(portrait.scene, portrait.camera);
    renderer.autoClear = true;
  }
  function battlefield(scene, camera, inspect = 0, smoke = []) {
    lastBackground = -1;
    if (!high) {
      renderer.render(scene, camera);
      return;
    }
    renderer.setRenderTarget(output);
    renderer.render(scene, camera);
    const tan = 1 / camera.projectionMatrix.elements[5];
    uniforms.clip.value.set(camera.near, 1 - camera.near / camera.far);
    uniforms.extent.value.set(tan * camera.aspect, tan);
    compose.uniforms.inspection.value = T.MathUtils.smoothstep(
      inspect,
      0.16,
      0.96,
    );
    uniforms.eyeHeight.value = camera.position.y;
    uniforms.vertical.value
      .set(0, 1, 0)
      .transformDirection(camera.matrixWorldInverse);
    uniforms.solar.value
      .copy(sunlight)
      .transformDirection(camera.matrixWorldInverse);
    const u = ambient.uniforms;
    u.count.value = Math.min(MAX_CLOUDS, smoke.length);
    for (let i = 0; i < u.count.value; i++) {
      const c = smoke[i];
      const v = u.clouds.value[i];
      v.set(c.x, c.y, c.z, 1).applyMatrix4(camera.matrixWorldInverse);
      v.w = c.radius;
      u.density.value[i] = c.density;
    }
    const shadow = lamp?.castShadow && lamp.shadow;
    ambient.uniforms.hasSun.value = shadow?.map ? 1 : 0;
    if (shadow?.map) {
      ambient.uniforms.sunDepth.value = shadow.map.texture;
      ambient.uniforms.shadowFromEye.value.multiplyMatrices(
        shadow.matrix,
        camera.matrixWorld,
      );
    }
    draw(ambient, light);
    draw(extract, bright);
    draw(blur, glow);
    draw(compose);
    lamps(scene, camera);
  }
  return { menu, battlefield, resize };
}
