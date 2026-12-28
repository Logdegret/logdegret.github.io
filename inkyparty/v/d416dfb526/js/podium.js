// The end of a tournament: the top three on round wooden steps, everybody else applauding beside them.
import { THREE, V, world, sun, surface, mesh, clamp, lerp, rnd, Athlete } from './kit.js';
const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 72), HIGH = [1.05, .7, .42];
export async function start(ctx, rows) {   // rows: [place, player, , points], best first
  const { ui, el } = ctx, W = world(ctx, { env: 'studio', bg: false, fov: 30, exposure: .85 }), { scene, camera } = W, dark = 0x1a0f08; scene.background = new THREE.Color(dark); scene.fog = new THREE.Fog(dark, 11, 26);
  const [floor, wood] = await Promise.all([surface('wood', 14, 14, { color: 0x8a6a50 }), surface('wood', 5, 1, { color: 0xf0c79a }), W.ready]); scene.environmentIntensity = .55;
  sun(scene, V(-5, 11, 9), { span: 9, power: 3 }); scene.add(mesh(new THREE.PlaneGeometry(70, 70).rotateX(-Math.PI / 2), floor, 0, 0, 0, false));
  const brass = new THREE.MeshStandardMaterial({ color: 0xb98d3e, metalness: 1, roughness: .28 }), tags = el('div', 'tags'); ui.append(tags);
  const men = await Promise.all(rows.map(async ([place, p, , points], i) => {
    const a = await Athlete.make(i % 2 ? 'f' : 'm', p.color), up = i < 3 ? HIGH[Math.min(place, 3) - 1] : 0, side = i % 2 ? -1 : 1, x = i < 3 ? [0, -1.75, 1.75][i] : side * (3.05 + ((i - 3) >> 1) * .95), z = i < 3 ? 0 : -.25; a.fists(up ? .9 : .2); a.root.position.set(x, up, z); a.root.rotation.y = -x * .05; scene.add(a.root);
    if (up) { const h = up; scene.add(mesh(lathe([[.001, 0], [.8, 0], [.8, h - .05], [.785, h - .015], [.75, h], [.001, h]]), wood, x, 0, 0)); for (const y of [.05, h - .1]) scene.add(mesh(new THREE.TorusGeometry(.802, .014, 10, 90).rotateX(Math.PI / 2), brass, x, y, 0)) }
    const tag = el('div', 'tag', `${place}. ${p.name}, ${points}`); tag.style.setProperty('--c', p.color); tags.append(tag); return { a, up, x, z, tag, off: rnd(6), win: place === 1 };
  }));
  const N = 260, bits = new THREE.InstancedMesh(new THREE.CircleGeometry(.035, 10), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .5 }), N), o = new THREE.Object3D(), fall = Array.from({ length: N }, (_, i) => { bits.setColorAt(i, new THREE.Color(rows[i % rows.length][1].color)); return [rnd(-6, 6), rnd(3, 11), rnd(-2.5, 2.5), rnd(.7, 1.3), rnd(6)] }); bits.frustumCulled = false; scene.add(bits);
  const far = Math.max(2.9, ...men.map(m => Math.abs(m.x) + .8)), v = V(); let t = 0;
  return {
    men, scene, camera,
    frame(dt) {
      t += dt; W.pace(dt);
      for (const m of men) { const a = t * (m.win ? 5.2 : 4) + m.off, b = Math.abs(Math.sin(a)), g = m.a.gait(dt, 0), hop = m.win ? Math.max(0, Math.sin(a)) * .09 : 0; m.a.root.position.y = m.up + hop; g.drop = .03 + (m.win ? (1 - b) * .05 : b * .015); g.side = Math.sin(a * .5) * .05; g.lean = 0;
        if (m.win) g.hands = [V(.34, 1.92 + b * .06, .1), V(-.34, 1.92 + b * .06, .1)]; else if (m.up) g.hands = [V(.24, 1.05, .16), V(-.4, 1.85 + b * .07, .14)]; else { const c = .05 + Math.abs(Math.sin(a * 1.6)) * .12; g.hands = [V(c, 1.28, .36), V(-c, 1.28, .36)] } m.a.pose(g) }
      fall.forEach((f, i) => { f[1] -= dt * f[3]; if (f[1] < .01) f[1] = t < 14 ? rnd(6, 9) : .012; const down = f[1] <= .013; o.position.set(f[0] + (down ? 0 : Math.sin(t * 1.4 + f[4]) * .25), f[1], f[2]); o.rotation.set(down ? -Math.PI / 2 : t * 3 + f[4], down ? 0 : t * 2 + f[4], 0); o.updateMatrix(); bits.setMatrixAt(i, o.matrix) }); bits.instanceMatrix.needsUpdate = true;
      const tan = Math.tan(camera.fov * Math.PI / 360), d = Math.max(8.4, far / (tan * camera.aspect)); camera.position.set(Math.sin(t * .15) * .5, 1.9, d); camera.lookAt(0, 1.62, 0); scene.fog.near = d + 2; scene.fog.far = d + 16; camera.updateMatrixWorld();
      for (const m of men) { v.set(m.x, m.up ? m.up * .5 : -.12, m.up ? .82 : .3).project(camera); m.tag.style.left = (v.x + 1) * 50 + '%'; m.tag.style.top = (1 - v.y) * 50 + '%' } W.render();
    }, dispose() { W.dispose() },
  };
}
