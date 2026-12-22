// Chinese New Year table: thick gold-edged cards, lanterns, coins, ingots,
// drifting plum blossom and confetti.
import * as THREE from "three";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

const { animate } = window.Motion;
const COLUMNS = 4;
const ROWS = 3;
const CARD_W = 1;
const CARD_H = 1.4;
const CARD_D = 0.09;
const CORNER = 0.068;
const GAP = 0.13;
const BOARD_W = COLUMNS * CARD_W + (COLUMNS - 1) * GAP;
const BOARD_H = ROWS * CARD_H + (ROWS - 1) * GAP;
const FOV = 30;
// Official card colours from the Illustrator file.
const GOLD = "#febf10";
const PINK = "#ed328b";
const GREEN = "#74c044";
const BLUE = "#1a81c4";
const BRAND = [GOLD, PINK, GREEN, BLUE];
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
  scene.background = new THREE.Color("#5e0b35");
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
  scene.add(key, new THREE.AmbientLight("#ffe9d6", 0.55));
  const glows = [
    [GOLD, 4.5, 4.5],
    [PINK, -4.5, -4.5],
    [GOLD, -4.5, 4.5],
    [PINK, 4.5, -4.5],
  ].map(([color, x, y]) => {
    const light = new THREE.PointLight(color, 26, 14, 1.8);
    light.position.set(x, y, 1.6);
    scene.add(light);
    return light;
  });

  // --- table --------------------------------------------------------------
  // Overlapping-wave silk pattern, tinted from the brand pink.
  const silk = document.createElement("canvas");
  silk.width = 256;
  silk.height = 128;
  const ink = silk.getContext("2d");
  ink.fillStyle = "#8f1450";
  ink.fillRect(0, 0, 256, 128);
  ink.strokeStyle = "#a81c61";
  ink.lineWidth = 5;
  for (const [cx, cy] of [[0, 64], [128, 64], [256, 64], [64, 0], [192, 0], [64, 128], [192, 128]]) {
    for (const r of [60, 40, 20]) {
      ink.beginPath();
      ink.arc(cx, cy, r, Math.PI, Math.PI * 2);
      ink.stroke();
    }
  }
  const silkTexture = new THREE.CanvasTexture(silk);
  silkTexture.colorSpace = THREE.SRGBColorSpace;
  silkTexture.wrapS = silkTexture.wrapT = THREE.RepeatWrapping;
  silkTexture.repeat.set(60, 120);
  silkTexture.anisotropy = 8;
  const table = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshLambertMaterial({ map: silkTexture, envMapIntensity: 0 })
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

  const edgeMaterial = new THREE.MeshPhysicalMaterial({
    color: GOLD,
    emissive: GOLD,
    emissiveIntensity: 0.25,
    roughness: 0.25,
    metalness: 0.35,
    clearcoat: 1,
  });
  const wonEdgeMaterial = new THREE.MeshPhysicalMaterial({
    color: GREEN,
    emissive: GREEN,
    emissiveIntensity: 0.9,
    roughness: 0.25,
    clearcoat: 1,
  });
  // Mostly emissive with no specular, so brand colours and text stay true
  // under every light; the glossy edges carry the shine.
  const printMaterial = (map) => {
    const material = new THREE.MeshLambertMaterial({
      map,
      emissiveMap: map,
      emissive: "#ffffff",
      emissiveIntensity: 0.72,
      color: "#6e6e6e",
      envMapIntensity: 0,
    });
    // Sample a sharper mip level so the small print stays crisp.
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <map_fragment>", "diffuseColor *= texture2D( map, vMapUv, -0.9 );")
        .replace(
          "#include <emissivemap_fragment>",
          "totalEmissiveRadiance *= texture2D( emissiveMap, vEmissiveMapUv, -0.9 ).rgb;"
        );
    };
    return material;
  };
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

  // --- festive decorations -------------------------------------------------
  const goldMaterial = new THREE.MeshPhysicalMaterial({
    color: GOLD,
    emissive: GOLD,
    emissiveIntensity: 0.18,
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 1,
  });
  const lanternMaterial = new THREE.MeshPhysicalMaterial({
    color: PINK,
    emissive: PINK,
    emissiveIntensity: 0.55,
    roughness: 0.45,
    clearcoat: 0.4,
  });
  const silkMaterial = new THREE.MeshLambertMaterial({ color: PINK, emissive: PINK, emissiveIntensity: 0.4 });

  // Lantern hung from its string: origin is the centre of the lantern body.
  const lanternBody = new THREE.SphereGeometry(0.42, 96, 32);
  for (let i = 0, p = lanternBody.attributes.position; i < p.count; i += 1) {
    const angle = Math.atan2(p.getZ(i), p.getX(i));
    const rib = 1 - 0.07 * Math.pow(Math.abs(Math.cos(angle * 6)), 6);
    p.setXYZ(i, p.getX(i) * rib, p.getY(i) * 0.8, p.getZ(i) * rib);
  }
  lanternBody.computeVertexNormals();
  const capGeometry = new THREE.CylinderGeometry(0.19, 0.19, 0.08, 40);
  const stringGeometry = new THREE.CylinderGeometry(0.012, 0.012, 1, 8);
  const beadGeometry = new THREE.SphereGeometry(0.055, 20, 14);
  const tasselGeometry = new THREE.CylinderGeometry(0.03, 0.075, 0.3, 20);
  function makeLantern() {
    const group = new THREE.Group();
    const part = (geometry, material, y, scaleY = 1) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = y;
      mesh.scale.y = scaleY;
      mesh.castShadow = true;
      group.add(mesh);
    };
    part(lanternBody, lanternMaterial, 0);
    part(capGeometry, goldMaterial, 0.33);
    part(capGeometry, goldMaterial, -0.33);
    part(stringGeometry, goldMaterial, 4.3, 8);
    part(stringGeometry, goldMaterial, -0.43, 0.16);
    part(beadGeometry, goldMaterial, -0.5);
    part(tasselGeometry, silkMaterial, -0.68);
    return group;
  }

  const coinShape = new THREE.Shape().absarc(0, 0, 0.3, 0, Math.PI * 2);
  const hole = new THREE.Path();
  [[-1, -1], [-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([x, y], i) => hole[i ? "lineTo" : "moveTo"](x * 0.085, y * 0.085));
  coinShape.holes.push(hole);
  const coinGeometry = new THREE.ExtrudeGeometry(coinShape, {
    depth: 0.05,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 4,
    curveSegments: 48,
  }).center();
  const makeCoin = () => new THREE.Mesh(coinGeometry, goldMaterial);

  // Gold ingot: a boat-shaped hull with raised ends and a dome in the middle.
  const hullGeometry = new THREE.SphereGeometry(0.4, 48, 32);
  for (let i = 0, p = hullGeometry.attributes.position; i < p.count; i += 1) {
    const x = p.getX(i) * 1.15;
    const y = p.getY(i);
    p.setXYZ(i, x, (y > 0 ? y * 0.12 : y * 0.6) + x * x * 1.25, p.getZ(i) * 0.62);
  }
  hullGeometry.computeVertexNormals();
  const domeGeometry = new THREE.SphereGeometry(0.2, 32, 24);
  function makeIngot() {
    const group = new THREE.Group();
    const dome = new THREE.Mesh(domeGeometry, goldMaterial);
    dome.position.y = 0.06;
    group.add(new THREE.Mesh(hullGeometry, goldMaterial), dome);
    return group;
  }

  const lanterns = Array.from({ length: 4 }, (_, i) => ({ object: makeLantern(), phase: i * 1.9, home: new THREE.Vector3() }));
  const treasures = Array.from({ length: 8 }, (_, i) => ({
    object: i % 2 ? makeIngot() : makeCoin(),
    coin: i % 2 === 0,
    phase: i * 1.7,
    home: new THREE.Vector3(),
  }));
  [...lanterns, ...treasures].forEach(({ object }) => {
    object.traverse((child) => {
      child.castShadow = true;
    });
    scene.add(object);
  });

  // Plum blossom drifting down behind and beside the cards.
  const blossomShape = new THREE.Shape();
  for (let i = 0; i <= 60; i += 1) {
    const angle = (i / 60) * Math.PI * 2;
    const r = 0.1 * (0.62 + 0.38 * Math.abs(Math.cos(angle * 2.5)));
    blossomShape[i ? "lineTo" : "moveTo"](Math.cos(angle) * r, Math.sin(angle) * r);
  }
  const PETALS = calm ? 0 : 34;
  const petals = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(blossomShape),
    new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    Math.max(PETALS, 1)
  );
  petals.count = PETALS;
  petals.frustumCulled = false;
  for (let i = 0; i < PETALS; i += 1) petals.setColorAt(i, new THREE.Color(PINK));
  scene.add(petals);
  const view = { halfW: 1, halfH: 1, x: 0, y: 0 };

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
    Object.assign(view, { halfW, halfH, x: offsetX, y: offsetY });
    const wide = halfW > BOARD_W / 2 + 0.9;
    const sideRoom = halfW - BOARD_W / 2;
    const top = offsetY + halfH;
    lanterns.forEach(({ object, home }, i) => {
      const side = i % 2 ? 1 : -1;
      const inner = i > 1;
      if (wide) {
        // Landscape: a pair either side of the board.
        const size = Math.min(1.5, sideRoom * 0.42);
        object.visible = true;
        object.scale.setScalar(inner ? size * 0.72 : size);
        home.set(offsetX + side * (BOARD_W / 2 + sideRoom * (inner ? 0.74 : 0.33)), top - size * (inner ? 1.9 : 0.85), 0);
      } else {
        // Portrait: a row across the top, only when there is headroom.
        const size = Math.min(1.15, spaceAbove / 1.15);
        object.visible = spaceAbove > 0.6;
        object.scale.setScalar(inner ? size * 0.72 : size);
        home.set(offsetX + side * halfW * (inner ? 0.27 : 0.74), top - size * (inner ? 0.28 : 0.4), 0);
      }
    });
    treasures.forEach(({ object, home }, i) => {
      const side = i % 2 ? 1 : -1;
      const pair = Math.floor(i / 2);
      if (wide) {
        object.visible = true;
        object.scale.setScalar(1.15);
        home.set(
          offsetX + side * (BOARD_W / 2 + sideRoom * [0.3, 0.72, 0.45, 0.85][pair]),
          offsetY - halfH * [0.12, 0.34, 0.62, 0.82][pair],
          0
        );
      } else {
        object.visible = spaceBelow > 0.75;
        object.scale.setScalar(1);
        home.set(offsetX - halfW * 0.88 + (i / 7) * halfW * 1.76, offsetY - halfH + 0.32 + (i % 3) * 0.12, 0);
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
        light.intensity = 20 + Math.sin(time * 0.8 + i * 1.6) * 8;
      });
    }
    const drift = calm ? 0 : 1;
    lanterns.forEach(({ object, home, phase }) => {
      const swing = Math.sin(time * 0.9 + phase) * 0.045 * drift;
      object.position.set(home.x + swing * 1.6, home.y, home.z);
      object.rotation.set(0, time * 0.15 * drift + phase, swing);
    });
    treasures.forEach(({ object, coin, home, phase }) => {
      object.position.set(home.x, home.y + Math.sin(time * 0.8 + phase) * 0.07 * drift, home.z);
      if (coin) object.rotation.set(0.15, time * 0.7 * drift + phase, 0.1);
      else object.rotation.set(0.42, Math.sin(time * 0.5 + phase) * 0.5 * drift, 0);
    });
    for (let i = 0; i < PETALS; i += 1) {
      const seed = (i * 0.618) % 1;
      const fall = (time * (0.035 + seed * 0.03) + i * 0.37) % 1;
      dummy.position.set(
        view.x + (((i * 0.754) % 1) * 2 - 1) * view.halfW + Math.sin(time * 0.6 + i) * 0.25,
        view.y + view.halfH * 1.1 - fall * view.halfH * 2.2,
        -0.45
      );
      dummy.rotation.set(Math.sin(time * 0.9 + i) * 0.9, Math.cos(time * 0.7 + i) * 0.9, time * 0.4 + i);
      dummy.scale.setScalar(0.7 + seed * 0.8);
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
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
