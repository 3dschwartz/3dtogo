import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export function mountViewport(el){
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.shadowMap.enabled=true;
  el.appendChild(renderer.domElement);

  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x3d3d3d);
  const cam=new THREE.PerspectiveCamera(40,1,.1,500);
  cam.position.set(6,5,7);
  scene.add(new THREE.GridHelper(20,20,0x808080,0x4a4a4a));

  // Studiolicht (Wireframe/Solid/Material)
  const studio=new THREE.Group();
  studio.add(new THREE.HemisphereLight(0xffffff,0x444444,1.6));
  const head=new THREE.DirectionalLight(0xffffff,1.2); head.position.set(4,8,5); studio.add(head);
  scene.add(studio);

  // Szenenlicht mit Schatten (Modus "Mit Lichtquelle")
  const lit=new THREE.Group();
  lit.add(new THREE.AmbientLight(0xffffff,.3));
  const sun=new THREE.DirectionalLight(0xfff2dd,3); sun.position.set(-4,8,3); sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-8,right:8,top:8,bottom:-8,near:.5,far:30});
  sun.shadow.mapSize.set(1024,1024); lit.add(sun);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(20,20),new THREE.ShadowMaterial({opacity:.4}));
  floor.rotation.x=-Math.PI/2; floor.receiveShadow=true; lit.add(floor);
  scene.add(lit);

  const cube=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0xc8c8c8,roughness:.7}));
  cube.position.y=.5; cube.castShadow=cube.receiveShadow=true;
  cube.userData.mat=cube.material; scene.add(cube);
  const meshes=[cube];

  const wire=new THREE.MeshBasicMaterial({color:0xdddddd,wireframe:true});
  const solid=new THREE.MeshStandardMaterial({color:0xbfbfbf,roughness:.8});
  function setShading(mode){
    studio.visible=mode!=='licht'; lit.visible=mode==='licht';
    for(const m of meshes) m.material=mode==='wire'?wire:mode==='solid'?solid:m.userData.mat;
  }
  setShading('solid');

  const controls=new OrbitControls(cam,renderer.domElement);
  controls.enableDamping=true;
  const resize=()=>{const w=el.clientWidth,h=el.clientHeight;
    renderer.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix();};
  new ResizeObserver(resize).observe(el); resize();
  renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,cam);});
  return {setShading};
}
