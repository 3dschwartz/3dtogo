import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export function mountViewport(el){
  const renderer=new THREE.WebGLRenderer({antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  el.appendChild(renderer.domElement);

  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x3d3d3d);
  const cam=new THREE.PerspectiveCamera(40,1,.1,500);
  cam.position.set(6,5,7);

  scene.add(new THREE.GridHelper(20,20,0x808080,0x4a4a4a));
  scene.add(new THREE.HemisphereLight(0xffffff,0x444444,1.6));
  const sun=new THREE.DirectionalLight(0xffffff,1.2); sun.position.set(4,8,5); scene.add(sun);
  const cube=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:0xc8c8c8,roughness:.7}));
  cube.position.y=.5; scene.add(cube);

  const controls=new OrbitControls(cam,renderer.domElement);
  controls.enableDamping=true;

  const resize=()=>{const w=el.clientWidth,h=el.clientHeight;
    renderer.setSize(w,h,false); cam.aspect=w/h; cam.updateProjectionMatrix();};
  new ResizeObserver(resize).observe(el); resize();
  renderer.setAnimationLoop(()=>{controls.update();renderer.render(scene,cam);});
}
