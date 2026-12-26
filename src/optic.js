// Front-surface coating only: no scene copy, secondary reticle or displaced
// image. The centre of the reflex sight always transmits the original pixels.
import { maps, rainfall, canvasMap } from "./art.js?rev=20261226-r2";
import { sunlight } from "./atmosphere.js?rev=20261226-r2";
import { twilight } from "./daylight.js?rev=20261226-r2";

const T = window.THREE;

function coating(kind, bevel = 0) {
  const ocular = kind === "ocular";
  return new T.ShaderMaterial({
    transparent: !ocular,
    depthWrite: ocular,
    uniforms: {
      daylight: { value: maps.get("cloudbreak") },
      squall: { value: maps.get("squall") },
      drops: { value: maps.get("droplets") },
      sun: { value: sunlight },
      wet: rainfall,
      dusk: twilight,
      aperture: { value: bevel },
      arch: { value: kind === "arched" },
      ocularFrame: { value: new T.Vector3() },
      glass: { value: ocular ? 2 : kind === "dial" ? 1 : 0 },
      focus: { value: 0 },
    },
    vertexShader: `
    varying vec2 disk;
    varying vec3 eye,normalW,bend;
    uniform int glass;
    uniform vec3 ocularFrame;
    void main(){
      vec4 world=modelMatrix*vec4(position,1.);
      eye=cameraPosition-world.xyz;
      // The shipped ocular is a capped cylinder with non-square metric
      // UVs. Recover the actual radius from its compressed vertex frame.
      disk=glass==2 ? ocularFrame.xy+position.xy*ocularFrame.z : uv*2.-1.;
      normalW=normalize(mat3(modelMatrix)*vec3(0.,0.,1.));
      vec3 tangent=normalize(mat3(modelMatrix)*vec3(1.,0.,0.));
      bend=disk.x*tangent+disk.y*cross(normalW,tangent);
      gl_Position=projectionMatrix*viewMatrix*world;
    }
    `,
    fragmentShader: `
    varying vec2 disk;
    varying vec3 eye,normalW,bend;
    uniform sampler2D daylight,squall,drops;
    uniform vec3 sun;
    uniform float wet,dusk,aperture,focus;
    uniform int glass;
    uniform bool arch;

    // Same orientation and horizon as the world probe. Only sample
    // the broad cloud shapes, not the full lighting of the sky dome.
    vec3 cloud(vec2 uv) {
      return mix(texture2D(daylight,uv+vec2(.606,0.)).rgb,
                 texture2D(squall,uv+vec2(.465,0.)).rgb,wet);
    }
    vec3 reflectSky(vec3 d){
      vec2 west=normalize(sun.xz);
      vec2 heading=vec2(dot(d.xz,vec2(-west.y,west.x)),dot(d.xz,west));
      float h=asin(clamp(d.y,0.,1.))*.31831;
      float v=.503+h*(.37+1.26*h);
      // Unwrap both sides so the backward-facing ocular never shows
      // the panorama's mip seam as a dark vertical scratch.
      vec3 front=cloud(vec2(atan(heading.x,heading.y)*.159155,v));
      vec3 back=cloud(vec2(atan(-heading.x,-heading.y)*.159155+.5,v));
      vec3 clouds=heading.y<0.?back:front;
      vec3 blue=clouds*clouds*vec3(.52,.77,1.13)*mix(1.,.66,wet);
      blue*=mix(vec3(1.),vec3(.19,.26,.39),dusk);
      float facing=max(0.,dot(d,sun));
      vec3 westLight=vec3(1.,.57,.25)*(.42*pow(facing,9.)+2.1*pow(facing,110.));
      return mix(vec3(.019,.034,.051),blue+westLight*(1.-wet),smoothstep(-.16,.13,d.y));
    }

    void main(){
      vec2 p=abs(disk);
      float r=length(disk);
      if(glass==0){
        r=max(max(p.x,p.y),.7071*(p.x+p.y-(2.-aperture))+1.);
        if(arch && disk.y>0.42)
          r=length(vec2(disk.x,(disk.y-.42)/.58));
        if(r>1.01)discard;
      }
      vec3 look=normalize(eye);
      float slope=1.-max(0.,dot(look,normalW));
      vec3 n=normalize(normalW+bend*(glass==2?.346:glass==1?.076:.176));
      vec3 ray=reflect(-look,n);
      vec3 sky=reflectSky(ray);
      float rim=smoothstep(.68,1.,r);
      float line=1.-smoothstep(.006,.025,abs(r-.97));
      float glint=clamp(.31+.56*disk.y-.29*disk.x+.17*ray.y,0.,1.);
      vec3 amber=vec3(.84,.375,.092);
      vec3 cool=vec3(.08,.36,.51);
      vec3 film=mix(cool,amber,smoothstep(.38,.82,glint+.18*slope));
      float shine=.25+.75*max(.0,1.-dusk*.56-wet*.19);
      vec3 color=sky;
      float alpha;
      if(glass==0) {
        // Curved secondary image of the light falling past the hood.
        // It slides with the reflected horizon, not with a clock.
        float hood=disk.y-.24*disk.x+.17*disk.x*disk.x-.58+.21*ray.y;
        float arc=exp2(-35.*hood*hood);
        color=sky*.54+film*shine*(.41+rim*.32+line*.56);
        color+=mix(amber,vec3(.61,.82,1.),wet)*shine*arc*.57;
        // Two internal reflections in the edge seal, fading towards
        // optical centre. No glint ever crosses the point of aim.
        float seat=1.-smoothstep(.012,.047,abs(r-.914));
        color*=1.-seat*.79;
        alpha=(.29+.34*slope+.24*glint+.17*arc)*(1.-.59*focus);
        alpha+=.17*rim+.16*line+.18*seat;
        alpha*=smoothstep(.18+.21*focus,.83,r);
      }else if(glass==1){
        color=sky*vec3(.79,.92,1.)+.067*cool;
        alpha=.065+.26*slope+.18*rim;
      }else{
        vec2 ghost=disk+vec2(.16,-.09)+vec2(ray.x,ray.y)*.17;
        float ring=1.-smoothstep(0.,.062,abs(length(ghost)-.77));
        color=(.45*sky+vec3(.007,.014,.021)+.042*film)*(1.-.85*rim);
        color+=sky*(.43*line+.19*ring);
        alpha=1.;
      }
      if(wet>0.){
        vec3 bead=texture2D(drops,disk*.188+vec2(.231,.597)).rgb;
        float rain=wet*bead.b*smoothstep(glass==0?.59:.31,.94,r);
        color=mix(color,vec3(.57,.82,1.)*(.04+1.42*bead.y*bead.y),rain*shine);
        alpha+=rain*.42;
      }
      gl_FragColor=vec4(color,min(1.,alpha));
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }
    `,
  });
}

export function lens(body, i, height) {
  if (i === 3) {
    // Reuse the physical S82 ocular and its depth; full zoom is still
    // drawn by the dedicated scope overlay.
    body.traverse((m) => {
      if (m.material?.name !== "visor") return;
      const { position, scale } = m.parent;
      m.material = coating("ocular");
      m.material.uniforms.ocularFrame.value
        .set(position.x, position.y - height, scale.x)
        .divideScalar(0.046);
    });
  }
  if (i > 1) return null;
  const compact = i === 1;
  const width = compact ? 0.062 : 0.074;
  const pane = new T.Mesh(
    new T.PlaneGeometry(width, compact ? 0.05408 : 0.06476),
    coating(compact ? "arched" : "reflex", 0.018 / width),
  );
  pane.position.set(0, height, compact ? 0.01 : 0.03);
  body.add(pane);
  return pane;
}

export function watchFace(wrist, pivot, normal) {
  const map = canvasMap(384, 384, (c) => {
    c.translate(192, 192);
    const ink = c.createRadialGradient(-24, -62, 4, 0, 0, 185);
    ink.addColorStop(0, "#263537");
    ink.addColorStop(0.75, "#0b191c");
    ink.addColorStop(1, "#030a0c");
    c.fillStyle = ink;
    c.fillRect(-192, -192, 384, 384);
    for (let r = 38; r < 139; r += 4) {
      c.strokeStyle = "#d7fffb11";
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
    }
    // Leave the real luminous indices, pivot and three hands unobstructed.
    for (let i = 0; i < 60; i++) {
      c.fillStyle = i % 5 ? "#b7c9c5" : "#e88c42";
      c.fillRect(-2, -182, 4, i % 5 ? 9 : 17);
      c.rotate(Math.PI / 30);
    }
    c.textBaseline = "middle";
    c.textAlign = "center";
    c.font = "900 49px Arial";
    c.fillStyle = "#e4f5e5";
    for (const [i, x, y] of [
      [12, 0, -112],
      [3, 111, 2],
      [6, 0, 113],
      [9, -111, 2],
    ])
      c.fillText(i, x, y);
    c.font = "900 italic 32px Arial";
    c.fillStyle = "#ffb862";
    c.fillText("AF", 0, -60);
    c.font = "bold 15px Arial";
    c.fillStyle = "#acbabb";
    c.fillText("NORTH / 07", 0, 63);
  });
  map.encoding = T.sRGBEncoding;
  const disc = new T.CircleGeometry(0.0336, 64);
  const face = new T.Mesh(
    disc,
    new T.MeshBasicMaterial({ map, toneMapped: false }),
  );
  face.rotation.set(-1.014, -0.59, 0.31, "YXZ");
  face.position.copy(pivot).addScaledVector(normal, -0.00158);
  const glass = new T.Mesh(disc, coating("dial"));
  glass.rotation.copy(face.rotation);
  glass.position.copy(pivot).addScaledVector(normal, 0.004);
  wrist.add(face, glass);
}
