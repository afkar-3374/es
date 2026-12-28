import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

export function horizon(scene: T.Scene, small: boolean) {
  const time = { value: 0 },
    day = { value: 0 },
    night = { value: 0 },
    wet = { value: 0 };
  const sky = new T.Mesh(
    new T.SphereGeometry(950, 48, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { time, day, night, wet },
      vertexShader: `varying vec3 ray;
 void main(){ray=position; gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);}`,
      fragmentShader: `varying vec3 ray; uniform float time,day,night,wet;
 float rand(vec2 p){return fract(sin(dot(p,vec2(41.3,289.7)))*43758.545);}
 float noise(vec2 p){vec2 q=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(rand(q),rand(q+vec2(1,0)),f.x),mix(rand(q+vec2(0,1)),rand(q+1.),f.x),f.y);}
 void main(){
 vec3 d=normalize(ray);float y=max(d.y,0.);
 vec3 c=mix(vec3(1.,.39,.09),vec3(.99,.07,.33),smoothstep(0.,.25,y));
 c=mix(c,vec3(.15,.025,.57),smoothstep(.18,.53,y));
 c=mix(c,vec3(.013,.007,.11),smoothstep(.43,.95,y));
 vec2 p=d.xz/(.22+y)*vec2(2.,5.)+vec2(time*.018,0.);
 float n=.61*noise(p)+.28*noise(p*2.2)+.11*noise(p*5.);
 float band=smoothstep(.03,.19,y)*(1.-smoothstep(.32,.7,y));
 c=mix(c,mix(vec3(1.,.46,.18),vec3(.94,.068,.32),smoothstep(.55,.65,n)),smoothstep(.54,.58,n)*band*.88);
 c=mix(c,mix(vec3(.75,.85,1.),vec3(.024,.21,.75),smoothstep(.0,.74,y))+max(0.,n-.48)*band,day);
 c=mix(c,mix(vec3(.12,.025,.26),vec3(.003,.005,.046),smoothstep(.0,.42,y)),night);
 float s=distance(d,normalize(vec3(.61,.208+day*.48,-1.)));
 c+=(1.-night)*vec3(1.,.48,.16)*(.64*exp(-4.*s)+.89*exp(-15.*s));
 c=mix(c,mix(vec3(1.,.94,.63),vec3(.72,.88,1.),night),1.-smoothstep(.074,.077,s));
 c=mix(c,vec3(.14,.14,.24)*(n+.22),wet*.9);
 vec2 st=d.xz/max(.01,y)*190.;
 c+=step(.996,rand(floor(st)))*(1.-smoothstep(.04,.23,distance(fract(st),vec2(.5))))*smoothstep(.33,.68,y);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`,
    }),
  );
  sky.renderOrder = -8;
  sky.frustumCulled = false;
  scene.add(sky);
  const water = new Reflector(new T.PlaneGeometry(1350, 1350), {
    textureWidth: small ? 320 : 512,
    textureHeight: small ? 208 : 320,
    multisample: 0,
    clipBias: 0.001,
  });
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.55;
  const mat = water.material as T.ShaderMaterial;
  mat.uniforms.time = time;
  mat.fragmentShader =
    'uniform float time;\n' +
    mat.fragmentShader
      .replace(
        'vec4 base = texture2DProj( tDiffuse, vUv );',
        `
 vec2 uv=vUv.xy/vUv.w;
 float n=sin(uv.y*550.+sin(uv.x*29.+time)*2.+time*2.)+sin(uv.y*230.+time*1.3+uv.x*21.);
 uv.y+=n*.004;uv.x+=n*.0018;
 vec4 base=texture2D(tDiffuse,uv);
 `,
      )
      .replace(
        'blendOverlay( base.rgb, color )',
        'mix(vec3(.012,.074,.22),base.rgb,.67)+vec3(.008,.06,.08)*max(0.,n)',
      );
  scene.add(water);
  scene.fog = new T.FogExp2('#d575bb', 0.00235);
  const hemi = new T.HemisphereLight('#ffedff', '#c491e9', 1.85);
  const sun = new T.DirectionalLight('#ffd29d', 2.25);
  sun.position.set(40, 55, -36);
  scene.add(hemi, sun);
  return {
    time,
    water,
    update(ms: number) {
      const phase = Math.sin((ms / 1440000) * Math.PI * 2);
      day.value = Math.max(0, phase) ** 2;
      night.value = Math.max(0, -phase) ** 2;
      const t = ms % 480000;
      wet.value = Math.max(0, Math.min(1, (t - 400000) / 14000, (480000 - t) / 10000));
      const thunder = t > 447000 && t < 471000;
      const flash = thunder && ms % 7500 < 210 ? 0.85 : 0;
      sun.intensity = 2.25 + day.value * 0.55 - night.value * 1.8 - wet.value * 0.8 + flash;
      sun.position.x = 60 * Math.cos((ms / 1440000) * Math.PI * 2);
      hemi.intensity = 1.85 - night.value * 0.68 + flash;
      scene
        .fog!.color.set('#d575bb')
        .lerp(new T.Color('#aadfff'), day.value)
        .lerp(new T.Color('#221951'), night.value);
      return {
        wet: wet.value,
        label: thunder
          ? 'Thunderstorm'
          : wet.value > 0.1
            ? 'Rain'
            : night.value > 0.5
              ? 'Night'
              : day.value > 0.5
                ? 'Daylight'
                : 'Twilight',
      };
    },
  };
}
