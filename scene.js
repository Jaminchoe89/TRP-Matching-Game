// Chinese New Year scene: thick gold cards on a cream wall, red lanterns,
// gold ingots and coins, red hills, sparkles and confetti.
import * as THREE from "three";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";

const { animate } = window.Motion;
const COLUMNS = 4;
const ROWS = 3;
const CARD_W = 1;
const CARD_H = 1.5;
const CARD_D = 0.09;
const CORNER = 0.085;
const GAP = 0.13;
const BOARD_W = COLUMNS * CARD_W + (COLUMNS - 1) * GAP;
const BOARD_H = ROWS * CARD_H + (ROWS - 1) * GAP;
const FOV = 30;
const WALL_Z = -0.55;
// Official card colours from the Illustrator file.
const GOLD = "#febf10";
const PINK = "#ed328b";
const GREEN = "#74c044";
const BLUE = "#1a81c4";
const RED = "#c60f26";
const CREAM = "#fdebdb";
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

// Red paper with a gold blossom branch, placed on the side facing the players.
function paintLantern() {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ink = canvas.getContext("2d");
  ink.fillStyle = RED;
  ink.fillRect(0, 0, 1024, 512);
  ink.translate(256, 256);
  ink.strokeStyle = "#f3b73a";
  ink.fillStyle = "#ffcf5c";
  ink.lineCap = "round";
  ink.lineWidth = 7;
  ink.beginPath();
  ink.moveTo(-34, 150);
  ink.bezierCurveTo(-90, 90, -20, 40, -14, -10);
  ink.bezierCurveTo(-8, -60, 30, -70, 62, -120);
  ink.moveTo(-40, 66);
  ink.lineTo(-74, 10);
  ink.stroke();
  for (const [x, y, r] of [[-60, 78, 21], [-76, 4, 15], [-8, 26, 23], [14, -52, 25], [66, -122, 16], [52, -20, 13]]) {
    for (let i = 0; i < 5; i += 1) {
      const angle = (i / 5) * Math.PI * 2 - Math.PI / 2;
      ink.beginPath();
      ink.arc(x + Math.cos(angle) * r * 0.72, y + Math.sin(angle) * r * 0.72, r * 0.52, 0, Math.PI * 2);
      ink.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export async function createScene({ canvas, boardArea, clearArea, timerArea, faceUrls, backUrl, ingotsUrl, ingotUrl, onLayout }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(CREAM);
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
  const [backTexture, ingotsTexture, ingotTexture, ...faceTextures] = await Promise.all(
    [backUrl, ingotsUrl, ingotUrl, ...faceUrls].map(loadTexture)
  );

  // --- lighting -----------------------------------------------------------
  const key = new THREE.DirectionalLight("#ffffff", 1.5);
  key.position.set(-2, 3.6, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 6, bottom: -6, near: 1, far: 20 });
  key.shadow.radius = 9;
  key.shadow.bias = -0.0005;
  scene.add(key, new THREE.AmbientLight("#ffe9d6", 0.55));
  const glows = [
    [GOLD, 4.5, 4.5],
    ["#fff1dc", -4.5, -4.5],
    [GOLD, -4.5, 4.5],
    ["#fff1dc", 4.5, -4.5],
  ].map(([color, x, y]) => {
    const light = new THREE.PointLight(color, 11, 14, 1.8);
    light.position.set(x, y, 1.6);
    scene.add(light);
    return light;
  });

  // --- table --------------------------------------------------------------
  // Cream wall with a faint overlapping-wave pattern.
  const silk = document.createElement("canvas");
  silk.width = 256;
  silk.height = 128;
  const ink = silk.getContext("2d");
  ink.fillStyle = CREAM;
  ink.fillRect(0, 0, 256, 128);
  ink.strokeStyle = "#f8dfc8";
  ink.lineWidth = 4;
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
    new THREE.MeshBasicMaterial({ map: silkTexture })
  );
  table.position.z = WALL_Z;
  // Shadows fall on their own layer so the cream stays an exact colour.
  const shade = new THREE.Mesh(table.geometry, new THREE.ShadowMaterial({ color: "#8a3d10", opacity: 0.17 }));
  shade.position.z = WALL_Z + 0.01;
  shade.receiveShadow = true;
  // Plain cream patch that fades the pattern out around the wordmark.
  const FADE = 64;
  const fade = new Uint8Array(FADE * FADE * 4);
  const edge = (i) => THREE.MathUtils.smoothstep(Math.min(i, FADE - 1 - i) / (FADE - 1), 0, 0.1);
  for (let i = 0; i < FADE * FADE; i += 1) fade.fill(255 * edge(i % FADE) * edge(Math.floor(i / FADE)), i * 4, i * 4 + 4);
  const fadeTexture = new THREE.DataTexture(fade, FADE, FADE);
  fadeTexture.magFilter = fadeTexture.minFilter = THREE.LinearFilter;
  fadeTexture.needsUpdate = true;
  const clearing = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: CREAM, alphaMap: fadeTexture, transparent: true, depthWrite: false })
  );
  clearing.position.z = WALL_Z + 0.005;
  clearing.renderOrder = -1;
  scene.add(table, clearing, shade);

  const board = new THREE.Group();
  board.rotation.x = -0.1; // lean the top row away for depth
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
  backMaterial.emissiveIntensity = 0.88;
  const faceMaterials = new Map(faceUrls.map((url, i) => [url, printMaterial(faceTextures[i])]));

  const goldMaterial = new THREE.MeshPhysicalMaterial({
    color: GOLD,
    emissive: GOLD,
    emissiveIntensity: 0.18,
    roughness: 0.24,
    metalness: 0.55,
    clearcoat: 1,
  });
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
  const lanternTexture = paintLantern();
  const lanternMaterial = new THREE.MeshPhysicalMaterial({
    map: lanternTexture,
    emissiveMap: lanternTexture,
    emissive: "#ffffff",
    emissiveIntensity: 0.22,
    roughness: 0.45,
    clearcoat: 0.4,
  });
  const silkMaterial = new THREE.MeshLambertMaterial({ color: RED, emissive: RED, emissiveIntensity: 0.15 });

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
    part(stringGeometry, silkMaterial, 4.3, 8);
    part(stringGeometry, silkMaterial, -0.43, 0.16);
    part(beadGeometry, goldMaterial, -0.5);
    part(tasselGeometry, silkMaterial, -0.68);
    return group;
  }

  const lanterns = Array.from({ length: 2 }, (_, i) => ({ object: makeLantern(), phase: i * 1.9, home: new THREE.Vector3() }));
  lanterns.forEach(({ object }) => scene.add(object));

  // Rendered gold standing on the hills: the wide group for a vertical screen,
  // one ingot on each side of the board for a landscape screen.
  const treasures = [
    { texture: ingotsTexture, wide: false, side: 0 },
    { texture: ingotTexture, wide: true, side: -1 },
    { texture: ingotTexture, wide: true, side: 1 },
  ].map((item) => {
    const { width, height } = item.texture.image;
    // One unit wide, with its base at the origin so it stretches upwards.
    const geometry = new THREE.PlaneGeometry(1, height / width).translate(0, height / width / 2, 0);
    const material = new THREE.MeshBasicMaterial({ map: item.texture, transparent: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    return { ...item, mesh, aspect: width / height, size: 1 };
  });
  const bounce = { y: 0 };
  function cheer(times = 1) {
    if (calm) return;
    animate(bounce, { y: [0, ...Array.from({ length: times }, () => [0.14, 0]).flat()] }, { duration: 0.42 * times, ease: "easeOut" });
  }

  // Red hills with gold trim along the bottom. Heights are 0 to 1 across x -1 to 1.
  const hillMaterial = (color) => new THREE.MeshBasicMaterial({ color });
  const trimMaterial = new THREE.MeshBasicMaterial({ color: "#f3b13c" });
  const ease = (v) => v * v * (3 - 2 * v);
  const mound = (x) => ease(THREE.MathUtils.clamp(x, 0, 1));
  const HILLS = [
    { z: -0.25, color: "#cf142f", from: -1.1, to: 1.1, height: (x) => 0.36 + 0.13 * Math.cos(x * 9.4) + 0.12 * x * x },
    { z: 0.02, color: "#ad0c26", from: -1.1, to: -0.45, height: (x) => 1.02 * mound((-0.45 - x) / 0.62) },
    { z: 0.02, color: "#ad0c26", from: 0.45, to: 1.1, height: (x) => 1.02 * mound((x - 0.45) / 0.62) },
  ];
  const hills = new THREE.Group();
  HILLS.forEach(({ z, color, from, to, height }) => {
    const strip = (top, bottom) => {
      const shape = new THREE.Shape();
      const steps = 70;
      for (let i = 0; i <= steps; i += 1) {
        const x = from + ((to - from) * i) / steps;
        shape[i ? "lineTo" : "moveTo"](x, top(x));
      }
      for (let i = steps; i >= 0; i -= 1) {
        const x = from + ((to - from) * i) / steps;
        shape.lineTo(x, bottom(x));
      }
      return new THREE.ShapeGeometry(shape);
    };
    const hill = new THREE.Mesh(strip(height, () => -1), hillMaterial(color));
    hill.position.z = z;
    const trim = new THREE.Mesh(strip((x) => height(x) - 0.07, (x) => height(x) - 0.105), trimMaterial);
    trim.position.z = z + 0.01;
    hills.add(hill, trim);
  });
  scene.add(hills);

  // Four-point sparkles twinkling on the wall.
  const starShape = new THREE.Shape();
  for (let i = 0; i <= 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const r = i % 2 ? 0.026 : 0.13;
    starShape[i ? "lineTo" : "moveTo"](Math.cos(angle) * r, Math.sin(angle) * r);
  }
  const SPARKLES = 16;
  const sparkles = new THREE.InstancedMesh(
    new THREE.ShapeGeometry(starShape),
    new THREE.MeshBasicMaterial({ color: "#f9c650" }),
    SPARKLES
  );
  sparkles.frustumCulled = false;
  scene.add(sparkles);
  const view = { halfW: 1, halfH: 1, x: 0, y: 0, wide: true, above: 0, below: 0 };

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
    const lanternRoom = timerArea.getBoundingClientRect().top / unitPx;
    const spaceBelow = (height - area.bottom) / unitPx;
    const wide = halfW > BOARD_W / 2 + 0.9;
    Object.assign(view, { halfW, halfH, x: offsetX, y: offsetY, wide, above: spaceAbove, below: spaceBelow });
    const zone = clearArea.getBoundingClientRect();
    const wallScale = (distance - WALL_Z) / distance / unitPx;
    clearing.position.x = offsetX + (zone.left + zone.width / 2 - width / 2) * wallScale;
    clearing.position.y = offsetY - (zone.top + zone.height / 2 - height / 2) * wallScale;
    // Oversized so the soft edge stays outside the clear space as the camera drifts.
    clearing.scale.set((zone.width + zone.height * 0.5) * wallScale, zone.height * 1.5 * wallScale, 1);
    const sideRoom = halfW - BOARD_W / 2;
    const top = offsetY + halfH;
    const bottom = offsetY - halfH;
    const hillH = Math.min(halfH * 0.27, halfW * 0.27);
    hills.position.set(offsetX, bottom, 0);
    hills.scale.set(halfW, hillH, 1);

    lanterns.forEach(({ object, home }, i) => {
      const side = i ? 1 : -1;
      // Landscape: either side of the board. Portrait: either side of the headline, above the timer.
      const size = wide ? Math.min(1.45, sideRoom * 0.56) : Math.min(halfW * 0.33, lanternRoom / 1.45);
      object.visible = wide || lanternRoom > 0.5;
      object.scale.setScalar(size);
      home.set(offsetX + side * (wide ? BOARD_W / 2 + sideRoom * 0.56 : halfW * 0.78), top - size * (wide ? 0.98 : 0.52), 0);
    });

    const room = spaceBelow - 0.12;
    treasures.forEach((item) => {
      item.mesh.visible = item.wide === wide && (wide || spaceBelow > 0.45);
      item.size = wide ? sideRoom * 0.86 : Math.min(halfW * 1.76, room * 0.86 * item.aspect);
      const x = offsetX + item.side * (BOARD_W / 2 + sideRoom * 0.52);
      item.mesh.position.set(x, bottom + (wide ? hillH * 0.34 : Math.min(hillH * 0.09, room * 0.06)), 0.1);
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
      cheer();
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
      cheer(4);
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
        light.intensity = 11 + Math.sin(time * 0.8 + i * 1.6) * 5;
      });
    }
    const drift = calm ? 0 : 1;
    lanterns.forEach(({ object, home, phase }) => {
      const swing = Math.sin(time * 0.9 + phase) * 0.045 * drift;
      object.position.set(home.x + swing * 1.6, home.y, home.z);
      object.rotation.set(0, Math.sin(time * 0.5 + phase) * 0.3 * drift, swing);
    });
    treasures.forEach(({ mesh, size, side }) => {
      mesh.scale.set(side > 0 ? -size : size, size * (1 + bounce.y), 1);
    });
    for (let i = 0; i < SPARKLES; i += 1) {
      const twinkle = calm ? 0.7 : Math.max(0, Math.sin(time * 1.1 + i * 2.4));
      // Only in the open wall around the board, never behind the title.
      const across = (i * 0.618 + 0.09) % 1;
      const along = (i * 0.381 + 0.2) % 1;
      const side = i % 2 ? 1 : -1;
      if (view.wide) {
        const reach = BOARD_W / 2 + 0.2 + across * (view.halfW - BOARD_W / 2 - 0.3);
        dummy.position.set(view.x + side * reach, view.y + (along * 1.5 - 0.55) * view.halfH, WALL_Z + 0.03);
      } else {
        const y = side > 0 ? view.halfH - along * Math.max(0, view.above - 0.3) : -view.halfH + (0.4 + along * 0.55) * view.below;
        dummy.position.set(view.x + (across * 2 - 1) * view.halfW * 0.92, view.y + y, WALL_Z + 0.03);
      }
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(twinkle * (0.6 + ((i * 0.27) % 1) * 0.7));
      dummy.updateMatrix();
      sparkles.setMatrixAt(i, dummy.matrix);
    }
    sparkles.instanceMatrix.needsUpdate = true;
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
