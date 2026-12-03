// "서로 엇갈려 도는 금색 링 세 개"
export default ({ THREE, color }) => {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: .25, envMapIntensity: 2 });
  const rings = [1.25, 1.0, .76].map((r, i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, .07 - i * .012, 24, 120), gold);
    m.rotation.set(i * .9, i * .6, 0); g.add(m); return m;
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(.32, 1), new THREE.MeshStandardMaterial({ color: 0xF3EEE4, metalness: .3, roughness: .1, flatShading: true }));
  g.add(core);
  return {
    object: g,
    update: t => {
      rings[0].rotation.x = t * .35; rings[1].rotation.y = t * .5; rings[2].rotation.x = -t * .7; rings[2].rotation.z = t * .3;
      core.rotation.y = t * .8;
    }
  };
};
