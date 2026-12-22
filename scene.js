// The 3D table: thick glossy cards, studio lighting, floating shapes, confetti.
import * as THREE from "three";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

const { animate } = window.Motion;
const COLUMNS = 4;
const ROWS = 3;
const CARD_W = 1;
const CARD_H = 1.7;
const CARD_D = 0.09;
const CORNER = 0.068;
const GAP = 0.13;
const BOARD_W = COLUMNS * CARD_W + (COLUMNS - 1) * GAP;
const BOARD_H = ROWS * CARD_H + (ROWS - 1) * GAP;
const FOV = 30;
const BRAND = ["#fa3d8d", "#83df4a", "#ffc42d", "#0086eb", "#00cfec"];
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function roundedRect(width, height, radius) {
  const x = -width / 2;
  const y = -height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.absarc(x + width - radius, y + radius, radius, -Math.PI / 2, 0);
  shape.lineTo(x + width, y + height - radius);
  shape.absarc(x + width - radius, y + height - radius, radius, 0, Math.PI / 2);
  shape.lineTo(x + radius, y + height);
  shape.absarc(x + radius, y + height - radius, radius, Math.PI / 2, Math.PI);
  shape.lineTo(x, y + radius);
  shape.absarc(x + radius, y + radius, radius, Math.PI, Math.PI * 1.5);
  return shape;
}

export async function createScene({ canvas, boardArea, faceUrls, backUrl, onLayout }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#020f26");
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

  const loader = new THREE.TextureLoader();
  const loadTexture = async (url) => {
    const texture = await loader.loadAsync(url);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
    return texture;
  };
  const [backTexture, ...faceTextures] = await Promise.all([backUrl, ...faceUrls].map(loadTexture));

  // --- lighting -----------------------------------------------------------
  const key = new THREE.DirectionalLight("#ffffff", 1.5);
  key.position.set(-3, 5, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -6, near: 1, far: 20 });
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  scene.add(key, new THREE.AmbientLight("#bcd4ff", 0.5));
  const glows = [
    ["#00cfec", 4.5, 5],
    ["#fa3d8d", -4.5, -5],
    ["#0086eb", -4.5, 4],
    ["#83df4a", 4.5, -5.5],
  ].map(([color, x, y]) => {
    const light = new THREE.PointLight(color, 26, 14, 1.8);
    light.position.set(x, y, 1.6);
    scene.add(light);
    return light;
  });

  // --- table --------------------------------------------------------------
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshLambertMaterial({ color: "#0b2a63", envMapIntensity: 0 })
  );
  table.position.z = -0.9;
  table.receiveShadow = true;
  scene.add(table);

  const board = new THREE.Group();
  board.rotation.x = -0.17; // lean the top row away for depth
  scene.add(board);

  // --- cards --------------------------------------------------------------
  const bevel = 0.018;
  const bodyGeometry = new THREE.ExtrudeGeometry(roundedRect(CARD_W - bevel * 2, CARD_H - bevel * 2, CORNER - bevel), {
    depth: CARD_D - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 14,
  });
  bodyGeometry.translate(0, 0, -(CARD_D - bevel * 2) / 2);
  const faceInset = 0.012;
  const faceGeometry = new THREE.ShapeGeometry(
    roundedRect(CARD_W - faceInset * 2, CARD_H - faceInset * 2, CORNER - faceInset),
    14
  );
  const uv = faceGeometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, uv.getX(i) / CARD_W + 0.5, uv.getY(i) / CARD_H + 0.5);
  }

  const edgeMaterial = new THREE.MeshPhysicalMaterial({ color: "#f4f8ff", roughness: 0.22, clearcoat: 1 });
  const wonEdgeMaterial = new THREE.MeshPhysicalMaterial({
    color: "#83df4a",
    emissive: "#83df4a",
    emissiveIntensity: 0.9,
    roughness: 0.25,
    clearcoat: 1,
  });
  // Mostly emissive with no specular, so brand colours and text stay true
  // under every light; the glossy edges carry the shine.
  const printMaterial = (map) =>
    new THREE.MeshLambertMaterial({
      map,
      emissiveMap: map,
      emissive: "#ffffff",
      emissiveIntensity: 0.72,
      color: "#6e6e6e",
      envMapIntensity: 0,
    });
  const backMaterial = printMaterial(backTexture);
  const faceMaterials = new Map(faceUrls.map((url, i) => [url, printMaterial(faceTextures[i])]));

  const cards = Array.from({ length: COLUMNS * ROWS }, (_, index) => {
    const column = index % COLUMNS;
    const row = Math.floor(index / COLUMNS);
    const home = new THREE.Vector3(
      -BOARD_W / 2 + CARD_W / 2 + column * (CARD_W + GAP),
      BOARD_H / 2 - CARD_H / 2 - row * (CARD_H + GAP),
      0
    );
    const slot = new THREE.Group();
    slot.position.copy(home);
    const flipper = new THREE.Group();
    const body = new THREE.Mesh(bodyGeometry, edgeMaterial);
    body.castShadow = true;
    body.receiveShadow = true;
    const back = new THREE.Mesh(faceGeometry, backMaterial);
    back.position.z = CARD_D / 2 + 0.002;
    const face = new THREE.Mesh(faceGeometry, faceMaterials.get(faceUrls[0]));
    face.position.z = -CARD_D / 2 - 0.002;
    face.rotation.y = Math.PI;
    flipper.add(body, back, face);
    slot.add(flipper);
    board.add(slot);
    return { index, column, row, home, slot, flipper, body, face, up: false, running: [] };
  });

  function run(card, ...controls) {
    card.running.push(...controls);
  }

  function settle(card) {
    card.running.forEach((control) => control.stop());
    card.running = [];
  }

  // --- floating glossy shapes --------------------------------------------
  const shapeGeometries = [
    new THREE.SphereGeometry(0.34, 40, 28),
    new THREE.TorusGeometry(0.3, 0.11, 20, 48),
    new THREE.CylinderGeometry(0.34, 0.34, 0.1, 48),
  ];
  const floaters = Array.from({ length: 10 }, (_, i) => {
    const mesh = new THREE.Mesh(
      shapeGeometries[i % shapeGeometries.length],
      new THREE.MeshPhysicalMaterial({ color: BRAND[i % BRAND.length], roughness: 0.18, clearcoat: 1, metalness: 0.1 })
    );
    mesh.castShadow = true;
    mesh.rotation.set(i * 1.3, i * 0.7, i);
    scene.add(mesh);
    return { mesh, phase: i * 1.7, home: new THREE.Vector3() };
  });

  // --- confetti -----------------------------------------------------------
  const CONFETTI = 260;
  const confetti = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(0.075, 0.12),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    CONFETTI
  );
  confetti.frustumCulled = false;
  const pieces = Array.from({ length: CONFETTI }, (_, i) => {
    confetti.setColorAt(i, new THREE.Color(BRAND[i % BRAND.length]));
    return { life: 0, position: new THREE.Vector3(), velocity: new THREE.Vector3(), spin: new THREE.Vector3(), scale: 1 };
  });
  let nextPiece = 0;
  scene.add(confetti);

  function burst(origin, count, power) {
    if (calm) return;
    for (let i = 0; i < count; i += 1) {
      const piece = pieces[nextPiece];
      nextPiece = (nextPiece + 1) % CONFETTI;
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.35 + Math.random() * 0.65);
      piece.position.copy(origin);
      piece.velocity.set(Math.cos(angle) * speed, Math.sin(angle) * speed + power * 0.5, 0.5 + Math.random() * 1.6);
      piece.spin.set(Math.random() * 9, Math.random() * 9, Math.random() * 9);
      piece.scale = 0.7 + Math.random() * 0.7;
      piece.life = 1.4 + Math.random() * 1.2;
    }
  }

  // --- layout: fit the board into the DOM area below the HUD ---------------
  const lookAt = new THREE.Vector3();
  const cameraHome = new THREE.Vector3();
  const corner = new THREE.Vector3();
  let unitPx = 1;

  function layout() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const area = boardArea.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    unitPx = Math.min((area.width * 0.95) / BOARD_W, (area.height * 0.97) / BOARD_H);
    const distance = height / unitPx / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    const offsetX = (width / 2 - (area.left + area.width / 2)) / unitPx;
    const offsetY = (area.top + area.height / 2 - height / 2) / unitPx;
    lookAt.set(offsetX, offsetY, 0);
    cameraHome.set(offsetX, offsetY, distance);
    camera.position.copy(cameraHome);
    camera.lookAt(lookAt);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    board.updateMatrixWorld();

    const halfW = width / unitPx / 2;
    const halfH = height / unitPx / 2;
    const spaceAbove = boardArea.previousElementSibling.getBoundingClientRect().top / unitPx;
    const spaceBelow = (height - area.bottom) / unitPx;
    floaters.forEach((floater, i) => {
      const side = i % 2 ? 1 : -1;
      const t = i / (floaters.length - 1);
      if (halfW > BOARD_W / 2 + 0.9) {
        // Landscape: fill the space either side of the board.
        floater.mesh.visible = true;
        const reach = BOARD_W / 2 + 0.9 + ((i * 0.37) % 1) * Math.max(0, halfW - BOARD_W / 2 - 1.3);
        floater.home.set(offsetX + side * reach, offsetY + halfH * 0.85 - t * halfH * 1.7, -0.1);
      } else {
        // Portrait: line the top and bottom edges, clear of cards and title.
        floater.mesh.visible = (side > 0 ? spaceAbove : spaceBelow) > 0.75;
        const inset = halfH - 0.05 - ((i * 0.37) % 1) * 0.3;
        floater.home.set(offsetX - halfW + t * halfW * 2, side * inset, -0.1);
      }
    });

    const boxes = cards.map(({ home }) => {
      const project = (x, y) => {
        corner.set(home.x + x, home.y + y, CARD_D / 2).applyMatrix4(board.matrixWorld).project(camera);
        return [((corner.x + 1) / 2) * width, ((1 - corner.y) / 2) * height];
      };
      const [left, top] = project(-CARD_W / 2, CARD_H / 2);
      const [right, bottom] = project(CARD_W / 2, -CARD_H / 2);
      return { left, top, width: right - left, height: bottom - top };
    });
    onLayout?.(boxes, { left: boxes[0].left, width: boxes[COLUMNS - 1].left + boxes[COLUMNS - 1].width - boxes[0].left });
  }

  // --- public card moves ---------------------------------------------------
  const api = {
    setFaces(urls) {
      cards.forEach((card, i) => {
        card.face.material = faceMaterials.get(urls[i]);
      });
    },

    flip(index, up) {
      const card = cards[index];
      settle(card);
      card.up = up;
      const angle = up ? Math.PI : 0;
      run(
        card,
        animate(card.flipper.rotation, { y: angle, x: 0, z: 0 }, { duration: up ? 0.34 : 0.3, ease: "easeInOut" }),
        animate(card.slot.position, { z: [card.slot.position.z, 0.75, up ? 0.12 : 0] }, { duration: 0.34, ease: "easeInOut" }),
        animate(card.slot.scale, { x: 1, y: 1, z: 1 }, { duration: 0.2 })
      );
    },

    match(indexes) {
      indexes.forEach((index) => {
        const card = cards[index];
        settle(card);
        card.body.material = wonEdgeMaterial;
        const turn = calm ? Math.PI : Math.PI * 3;
        run(
          card,
          animate(card.flipper.rotation, { y: [Math.PI, turn] }, { duration: 0.75, ease: [0.2, 0.8, 0.2, 1] }),
          animate(card.slot.position, { z: [card.slot.position.z, 1.1, 0.06] }, { duration: 0.75, ease: "easeInOut" }),
          animate(card.slot.scale, { x: [1, 1.1, 1], y: [1, 1.1, 1] }, { duration: 0.75 })
        );
        const origin = card.home.clone();
        origin.z = 0.5;
        burst(origin, 26, 2.4);
      });
    },

    mismatch(indexes) {
      indexes.forEach((index) => {
        run(cards[index], animate(cards[index].flipper.rotation, { z: [0, 0.07, -0.07, 0] }, { duration: 0.18 }));
      });
    },

    // Turn every card face down in a wave, then hand back so faces can change.
    async gather() {
      const turns = cards.map((card) => {
        settle(card);
        card.body.material = edgeMaterial;
        const delay = card.up ? (card.column + card.row) * 0.04 : 0;
        card.flipper.rotation.y %= Math.PI * 2;
        const turn = animate(card.flipper.rotation, { x: 0, y: 0, z: 0 }, { duration: card.up ? 0.4 : 0.01, delay });
        const move = animate(card.slot.position, { x: card.home.x, y: card.home.y, z: 0 }, { duration: 0.3, delay });
        const scale = animate(card.slot.scale, { x: 1, y: 1, z: 1 }, { duration: 0.2 });
        run(card, turn, move, scale);
        card.up = false;
        return turn;
      });
      await Promise.all(turns);
    },

    // Snap face down and fly the cards in from the top of the table.
    deal() {
      cards.forEach((card) => {
        settle(card);
        card.up = false;
        card.body.material = edgeMaterial;
        card.flipper.rotation.set(0, 0, 0);
        card.slot.scale.setScalar(1);
        if (calm) {
          card.slot.position.copy(card.home);
          return;
        }
        const delay = card.index * 0.025;
        run(
          card,
          animate(card.slot.position, { z: [card.slot.position.z, 1.3, 0] }, { duration: 0.42, delay, ease: "easeInOut" }),
          animate(card.flipper.rotation, { x: [0, -0.5, 0] }, { duration: 0.42, delay, ease: "easeInOut" })
        );
      });
    },

    celebrate() {
      [-1.4, 0, 1.4].forEach((x, i) => {
        window.setTimeout(() => burst(new THREE.Vector3(x, -0.5, 1), 80, 4.6), i * 180);
      });
    },

    idle: true,
  };

  // --- render loop ---------------------------------------------------------
  const pointer = { x: 0, y: 0 };
  if (!calm) {
    window.addEventListener("pointermove", (event) => {
      pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
    });
  }
  const dummy = new THREE.Object3D();
  let last = performance.now();

  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const time = now / 1000;

    if (!calm) {
      camera.position.x += (cameraHome.x + pointer.x * 0.5 - camera.position.x) * 0.06;
      camera.position.y += (cameraHome.y - pointer.y * 0.4 - camera.position.y) * 0.06;
      camera.lookAt(lookAt);
      cards.forEach((card) => {
        // Rolling wave behind the start screen; a barely-there float in play.
        const wave = Math.sin(time * 1.6 - card.column * 0.7 - card.row * 0.5);
        const strength = api.idle ? 1 : 0.12;
        card.flipper.position.z += (Math.max(0, wave) * 0.35 * strength - card.flipper.position.z) * 0.08;
      });
      glows.forEach((light, i) => {
        light.intensity = 24 + Math.sin(time * 0.8 + i * 1.6) * 8;
      });
    }
    floaters.forEach(({ mesh, home, phase }) => {
      const drift = calm ? 0 : 1;
      mesh.position.set(
        home.x + Math.sin(time * 0.4 + phase) * 0.08 * drift,
        home.y + Math.sin(time * 0.7 + phase) * 0.14 * drift,
        home.z
      );
      mesh.rotation.x += dt * 0.25 * drift;
      mesh.rotation.y += dt * 0.35 * drift;
    });
    pieces.forEach((piece, i) => {
      if (piece.life > 0) {
        piece.life -= dt;
        piece.velocity.y -= 4.6 * dt;
        piece.velocity.multiplyScalar(1 - 1.1 * dt);
        piece.position.addScaledVector(piece.velocity, dt);
      }
      dummy.position.copy(piece.position);
      dummy.rotation.set(piece.spin.x * time, piece.spin.y * time, piece.spin.z);
      dummy.scale.setScalar(piece.life > 0 ? piece.scale * Math.min(1, piece.life * 2) : 0);
      dummy.updateMatrix();
      confetti.setMatrixAt(i, dummy.matrix);
    });
    confetti.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  });

  new ResizeObserver(layout).observe(boardArea);
  window.addEventListener("resize", layout);
  layout();
  return api;
}
