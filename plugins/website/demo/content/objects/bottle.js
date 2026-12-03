// "앰버빛 향수가 든 유리병, 금색 뚜껑"
export default ({ THREE, color }) => {
  const g = new THREE.Group();
  const V = (x, y) => new THREE.Vector2(x, y);

  // glass body (lathe profile: bottom → shoulder → neck)
  const body = [V(0, -1.1), V(.86, -1.1), V(.98, -1.0), V(1.0, -.85), V(1.0, .62), V(.94, .8), V(.6, .94), V(.32, 1.0), V(.3, 1.16)];
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .03, metalness: 0, transparent: true, opacity: .14, envMapIntensity: 2.4, clearcoat: 1, clearcoatRoughness: .05, depthWrite: false, side: THREE.DoubleSide });
  const shell = new THREE.Mesh(new THREE.LatheGeometry(body, 72), glass); shell.renderOrder = 2; g.add(shell);

  // perfume inside
  const juice = [V(0, -1.0), V(.88, -1.0), V(.92, -.92), V(.92, .38), V(0, .38)];
  const liquid = new THREE.MeshPhysicalMaterial({ color, roughness: .2, metalness: 0, clearcoat: .6, transparent: true, opacity: .9, emissive: new THREE.Color(color).multiplyScalar(.35) });
  const lq = new THREE.Mesh(new THREE.LatheGeometry(juice, 72), liquid); lq.renderOrder = 0; g.add(lq);

  // gold cap
  const gold = new THREE.MeshStandardMaterial({ color: 0xF0CF8A, metalness: 1, roughness: .28, envMapIntensity: 2 });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(.42, .44, .62, 64), gold); cap.position.y = 1.46; g.add(cap);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.43, .035, 16, 64), gold); rim.rotation.x = Math.PI / 2; rim.position.y = 1.16; g.add(rim);

  return { object: g, update: t => { g.rotation.z = Math.sin(t * .6) * .03; } };
};
