// Escena 3D del probador (three.js). No sabe nada de React: el componente
// solo la crea, le pasa qué mostrar y la destruye al salir.
//
// El celular y la funda se construyen por código (no hay archivos 3D):
// formas de rectángulo redondeado "extruidas". La estampa del diseño se
// proyecta sobre la funda de atrás hacia adelante, así envuelve los costados
// igual que una funda sublimada.
//
// Ejes: la espalda (la funda) mira a +z, la pantalla a -z. Unidades: cm.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { medidasDe, type MedidasModelo } from "./modelos";

export type Acabado = "BRILLOSA" | "MATE";
export type Vista = "atras" | "tres-cuartos" | "perfil" | "frente";

// Ángulos de cámara de cada vista (grados): giro horizontal y altura.
const VISTAS: Record<Vista, { giro: number; altura: number }> = {
  atras: { giro: 0, altura: 90 },
  "tres-cuartos": { giro: -32, altura: 80 },
  perfil: { giro: -90, altura: 90 },
  frente: { giro: 180, altura: 90 },
};

const PARED = 0.18; // grosor de la funda en los costados
const TAPA = 0.13; // grosor de la tapa trasera
const LABIO = 0.12; // cuánto sobresale la funda por delante de la pantalla

// ---------- Formas ----------

function contorno<T extends THREE.Path>(
  path: T,
  cx: number,
  cy: number,
  w: number,
  h: number,
  r: number,
): T {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const radio = Math.min(r, w / 2, h / 2);
  path.moveTo(x + radio, y);
  path.lineTo(x + w - radio, y);
  path.absarc(x + w - radio, y + radio, radio, -Math.PI / 2, 0, false);
  path.lineTo(x + w, y + h - radio);
  path.absarc(x + w - radio, y + h - radio, radio, 0, Math.PI / 2, false);
  path.lineTo(x + radio, y + h);
  path.absarc(x + radio, y + h - radio, radio, Math.PI / 2, Math.PI, false);
  path.lineTo(x, y + radio);
  path.absarc(x + radio, y + radio, radio, Math.PI, Math.PI * 1.5, false);
  return path;
}

type Rect = { cx: number; cy: number; w: number; h: number; r: number };

function forma(exterior: Rect, huecos: Rect[] = []) {
  const shape = contorno(
    new THREE.Shape(),
    exterior.cx,
    exterior.cy,
    exterior.w,
    exterior.h,
    exterior.r,
  );
  for (const h of huecos) {
    shape.holes.push(contorno(new THREE.Path(), h.cx, h.cy, h.w, h.h, h.r));
  }
  return shape;
}

// Losa de bordes redondeados que ocupa desde z0 hasta z1.
function losa(shape: THREE.Shape, z0: number, z1: number, bisel: number) {
  const b = Math.min(bisel, (z1 - z0) / 2 - 0.001);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: z1 - z0 - b * 2,
    bevelThickness: b,
    bevelSize: b,
    bevelOffset: -b, // el bisel no agranda la medida exterior
    bevelSegments: 4,
    curveSegments: 24,
  });
  geo.translate(0, 0, z0 + b);
  return geo;
}

// ---------- Disposición de cámaras ----------

type Lente = { x: number; y: number; r: number };
type Punto = { x: number; y: number; r: number };
type Camara = {
  modulo: Rect; // zona elevada del celular
  lentes: Lente[];
  flash: Punto;
  sensor?: Punto;
  recorte: Rect; // agujero de la funda
  agujeroFlash?: Punto; // si el flash queda fuera del recorte
};

// Todas las posiciones se miden mirando el celular de atrás: izquierda = -x.
function disenarCamara(m: MedidasModelo): Camara {
  const izq = -m.ancho / 2;
  const arriba = m.alto / 2;
  const holgura = 0.14;
  const conHolgura = (r: Rect): Rect => ({
    cx: r.cx,
    cy: r.cy,
    w: r.w + holgura * 2,
    h: r.h + holgura * 2,
    r: r.r + holgura,
  });

  if (m.camara === "barra") {
    const modulo = { cx: 0, cy: arriba - 0.3 - 1.85, w: m.ancho - 0.5, h: 3.7, r: 1.15 };
    const x1 = izq + 1.45;
    return {
      modulo,
      lentes: [
        { x: x1, y: modulo.cy + 0.86, r: 0.73 },
        { x: x1, y: modulo.cy - 0.86, r: 0.73 },
        { x: x1 + 1.55, y: modulo.cy, r: 0.73 },
      ],
      flash: { x: -izq - 1.1, y: modulo.cy + 0.75, r: 0.3 },
      sensor: { x: -izq - 1.1, y: modulo.cy - 0.75, r: 0.34 },
      recorte: conHolgura(modulo),
    };
  }

  if (m.camara === "triple") {
    const lado = 3.75;
    const modulo = {
      cx: izq + 0.32 + lado / 2,
      cy: arriba - 0.32 - lado / 2,
      w: lado,
      h: lado,
      r: 1.05,
    };
    const x1 = modulo.cx - 0.8;
    return {
      modulo,
      lentes: [
        { x: x1, y: modulo.cy + 0.86, r: 0.74 },
        { x: x1, y: modulo.cy - 0.86, r: 0.74 },
        { x: modulo.cx + 0.82, y: modulo.cy, r: 0.74 },
      ],
      flash: { x: modulo.cx + 1.05, y: modulo.cy + 1.22, r: 0.27 },
      sensor: { x: modulo.cx + 1.05, y: modulo.cy - 1.22, r: 0.3 },
      recorte: conHolgura(modulo),
    };
  }

  if (m.camara === "doble-diagonal") {
    const lado = 3.3;
    const modulo = {
      cx: izq + 0.34 + lado / 2,
      cy: arriba - 0.34 - lado / 2,
      w: lado,
      h: lado,
      r: 0.95,
    };
    return {
      modulo,
      lentes: [
        { x: modulo.cx - 0.66, y: modulo.cy + 0.66, r: 0.7 },
        { x: modulo.cx + 0.66, y: modulo.cy - 0.66, r: 0.7 },
      ],
      flash: { x: modulo.cx + 0.85, y: modulo.cy + 0.85, r: 0.27 },
      recorte: conHolgura(modulo),
    };
  }

  // doble-vertical: píldora angosta con el flash al lado
  const modulo = { cx: izq + 1.5, cy: arriba - 2.45, w: 1.95, h: 3.85, r: 0.97 };
  const flash = { x: modulo.cx + 1.65, y: modulo.cy, r: 0.27 };
  return {
    modulo,
    lentes: [
      { x: modulo.cx, y: modulo.cy + 0.92, r: 0.73 },
      { x: modulo.cx, y: modulo.cy - 0.92, r: 0.73 },
    ],
    flash,
    recorte: conHolgura(modulo),
    agujeroFlash: { x: flash.x, y: flash.y, r: flash.r + 0.1 },
  };
}

// ---------- Texturas dibujadas en canvas ----------

function lienzo(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d")! };
}

// Pantalla: fondo con los colores de Mood Case, isla dinámica y hora.
function texturaPantalla(m: MedidasModelo) {
  const W = 540;
  const H = Math.round((W * m.alto) / m.ancho);
  const { canvas, ctx } = lienzo(W, H);
  ctx.fillStyle = "#050506";
  ctx.fillRect(0, 0, W, H);

  const borde = 16;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(borde, borde, W - borde * 2, H - borde * 2, 70);
  ctx.clip();
  const fondo = ctx.createLinearGradient(0, 0, W, H);
  fondo.addColorStop(0, "#d1adf3");
  fondo.addColorStop(0.5, "#c8def3");
  fondo.addColorStop(1, "#fdc317");
  ctx.fillStyle = fondo;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#3b2d28";
  ctx.textAlign = "center";
  ctx.font = "600 30px system-ui, sans-serif";
  ctx.fillText("Retirá tu mood", W / 2, 190);
  ctx.font = "800 150px system-ui, sans-serif";
  ctx.fillText("9:41", W / 2, 330);
  // carita de la marca
  ctx.lineWidth = 16;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#675048";
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.63, 95, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.63, 52, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = "#675048";
  for (const dx of [-32, 32]) {
    ctx.beginPath();
    ctx.arc(W / 2 + dx, H * 0.63 - 26, 11, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = "#050506";
  ctx.beginPath();
  ctx.roundRect(W / 2 - 75, 44, 150, 42, 21);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Sombra difusa bajo el equipo.
function texturaSombra() {
  const { canvas, ctx } = lienzo(256, 256);
  const g = ctx.createRadialGradient(128, 128, 6, 128, 128, 126);
  g.addColorStop(0, "rgba(70,44,30,0.42)");
  g.addColorStop(1, "rgba(70,44,30,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

// Grano fino para el acabado mate (se usa como relieve).
function texturaGrano() {
  const { canvas, ctx } = lienzo(256, 256);
  const img = ctx.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 90 + Math.random() * 80;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 6);
  return tex;
}

// ---------- Escena ----------

const suavizar = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class EscenaProbador {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(30, 1, 1, 200);
  private controls: OrbitControls;
  private equipo = new THREE.Group(); // todo lo que flota y gira
  private celular = new THREE.Group();
  private funda = new THREE.Group();
  private sombra: THREE.Mesh;

  private materialFunda = new THREE.MeshPhysicalMaterial({ color: "#ffffff" });
  private materialCuerpo = new THREE.MeshPhysicalMaterial({
    metalness: 0.55,
    roughness: 0.38,
  });
  private grano = texturaGrano();
  private estampas = new Map<string, Promise<THREE.Texture>>();
  private estampaActual: THREE.Texture | null = null;
  private pedido = 0;

  private medidas: MedidasModelo = medidasDe("16");
  private distancia = 40;
  private reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private visible = true;
  private vuelo: { inicio: number; desde: THREE.Spherical; hasta: THREE.Spherical } | null = null;
  private vuelta: { inicio: number; cambiar: (() => void) | null } | null = null;
  private observadores: { disconnect(): void }[] = [];

  constructor(private contenedor: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.toneMapping = THREE.NeutralToneMapping; // respeta los colores
    contenedor.appendChild(this.renderer.domElement);

    // Entorno de estudio: es lo que se refleja en la funda brillosa.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
    this.scene.environmentIntensity = 0.62;
    // Gira el estudio para que el brillo caiga en diagonal y no tape la estampa.
    this.scene.environmentRotation.set(0.55, 0.9, 0);
    pmrem.dispose();

    const sol = new THREE.DirectionalLight("#fff6ea", 1.25);
    sol.position.set(-14, 16, 22);
    this.scene.add(sol, new THREE.AmbientLight("#ffffff", 0.35));
    const contraluz = new THREE.DirectionalLight("#dfe8ff", 0.6);
    contraluz.position.set(16, 6, -18);
    this.scene.add(contraluz);

    this.sombra = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 7),
      new THREE.MeshBasicMaterial({ map: texturaSombra(), transparent: true, depthWrite: false }),
    );
    this.sombra.rotation.x = -Math.PI / 2;

    this.equipo.add(this.celular, this.funda);
    this.scene.add(this.equipo, this.sombra);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.enableZoom = false; // la rueda sigue scrolleando la página
    this.controls.enableDamping = true;
    this.controls.minPolarAngle = Math.PI * 0.22;
    this.controls.maxPolarAngle = Math.PI * 0.72;
    this.controls.autoRotateSpeed = 3.2;
    this.controls.addEventListener("start", () => (this.vuelo = null));

    const resize = new ResizeObserver(() => this.ajustarTamano());
    resize.observe(contenedor);
    const vista = new IntersectionObserver(([e]) => (this.visible = e.isIntersecting));
    vista.observe(contenedor);
    this.observadores = [resize, vista];

    this.ponerCamara(this.angulos("tres-cuartos"));
    this.ajustarTamano();
    this.renderer.setAnimationLoop((t) => this.cuadro(t));
  }

  // ----- API -----

  setModelo(slug: string) {
    this.medidas = medidasDe(slug);
    this.construir();
    this.ajustarTamano();
  }

  setColorCelular(hex: string) {
    this.materialCuerpo.color.set(hex);
  }

  setAcabado(acabado: Acabado) {
    const m = this.materialFunda;
    const brillosa = acabado === "BRILLOSA";
    m.roughness = brillosa ? 0.16 : 0.82;
    m.clearcoat = brillosa ? 1 : 0;
    m.clearcoatRoughness = 0.04;
    m.envMapIntensity = brillosa ? 0.9 : 0.5;
    m.specularIntensity = brillosa ? 1 : 0.3;
    m.bumpMap = brillosa ? null : this.grano;
    m.bumpScale = 0.6;
    m.needsUpdate = true;
  }

  // Cambia la estampa. Con `animar`, la funda da una vuelta y cambia a mitad.
  async setEstampa(url: string, animar = false) {
    const pedido = ++this.pedido;
    let promesa = this.estampas.get(url);
    if (!promesa) {
      promesa = new THREE.TextureLoader().loadAsync(url).then((tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        return tex;
      });
      this.estampas.set(url, promesa);
    }
    const tex = await promesa;
    if (pedido !== this.pedido) return; // ya pidieron otra

    const aplicar = () => {
      this.estampaActual = tex;
      this.encuadrarEstampa();
      this.materialFunda.map = tex;
      this.materialFunda.needsUpdate = true;
    };
    if (animar && !this.reducido && this.materialFunda.map && this.funda.visible) {
      this.vuelta = { inicio: performance.now(), cambiar: aplicar };
    } else {
      aplicar();
    }
  }

  setVista(vista: Vista) {
    this.controls.autoRotate = false;
    const hasta = this.angulos(vista);
    const desde = new THREE.Spherical().setFromVector3(this.camera.position);
    // camino más corto
    while (hasta.theta - desde.theta > Math.PI) hasta.theta -= Math.PI * 2;
    while (hasta.theta - desde.theta < -Math.PI) hasta.theta += Math.PI * 2;
    if (this.reducido) this.ponerCamara(hasta);
    else this.vuelo = { inicio: performance.now(), desde, hasta };
  }

  setGirar(girar: boolean) {
    this.vuelo = null;
    this.controls.autoRotate = girar;
  }

  setConFunda(conFunda: boolean) {
    this.funda.visible = conFunda;
  }

  // Foto PNG de lo que se ve, sobre un fondo liso.
  foto(fondo = "#fdf6dc"): string {
    this.renderer.render(this.scene, this.camera);
    const origen = this.renderer.domElement;
    const { canvas, ctx } = lienzo(origen.width, origen.height);
    ctx.fillStyle = fondo;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(origen, 0, 0);
    ctx.fillStyle = "#675048";
    ctx.textAlign = "center";
    ctx.font = `800 ${Math.round(canvas.height * 0.035)}px system-ui, sans-serif`;
    ctx.fillText("Mood Case", canvas.width / 2, canvas.height * 0.965);
    return canvas.toDataURL("image/png");
  }

  destruir() {
    this.renderer.setAnimationLoop(null);
    this.observadores.forEach((o) => o.disconnect());
    this.controls.dispose();
    this.vaciar(this.funda);
    this.vaciar(this.celular);
    this.estampas.forEach((p) => p.then((t) => t.dispose()).catch(() => {}));
    this.grano.dispose();
    this.materialFunda.dispose();
    this.materialCuerpo.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ----- Interno -----

  private angulos(vista: Vista) {
    const { giro, altura } = VISTAS[vista];
    return new THREE.Spherical(
      this.distancia,
      THREE.MathUtils.degToRad(altura),
      THREE.MathUtils.degToRad(giro),
    );
  }

  private ponerCamara(s: THREE.Spherical) {
    this.camera.position.setFromSpherical(s);
    this.camera.lookAt(0, 0, 0);
  }

  private ajustarTamano() {
    const w = this.contenedor.clientWidth;
    const h = this.contenedor.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // Distancia para que el equipo entre entero (con aire arriba y abajo).
    const tan = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    const porAlto = (this.medidas.alto * 1.34) / 2 / tan;
    const porAncho = (this.medidas.ancho * 1.5) / 2 / (tan * this.camera.aspect);
    this.distancia = Math.max(porAlto, porAncho);
    this.controls.minDistance = this.controls.maxDistance = this.distancia;
    this.camera.position.setLength(this.distancia);
    this.camera.lookAt(0, 0, 0);
  }

  private cuadro(ahora: number) {
    if (!this.visible) return;

    if (this.vuelo) {
      const t = Math.min((ahora - this.vuelo.inicio) / 750, 1);
      const k = suavizar(Math.max(t, 0));
      const { desde, hasta } = this.vuelo;
      this.ponerCamara(
        new THREE.Spherical(
          this.distancia,
          THREE.MathUtils.lerp(desde.phi, hasta.phi, k),
          THREE.MathUtils.lerp(desde.theta, hasta.theta, k),
        ),
      );
      if (t >= 1) this.vuelo = null;
    }

    if (this.vuelta) {
      const t = Math.min(Math.max(ahora - this.vuelta.inicio, 0) / 900, 1);
      this.equipo.rotation.y = suavizar(t) * Math.PI * 2;
      if (t >= 0.5 && this.vuelta.cambiar) {
        this.vuelta.cambiar();
        this.vuelta.cambiar = null;
      }
      if (t >= 1) {
        this.equipo.rotation.y = 0;
        this.vuelta = null;
      }
    }

    // Flotación suave.
    this.equipo.position.y = this.reducido ? 0 : Math.sin(ahora / 900) * 0.16;
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  private vaciar(grupo: THREE.Group) {
    grupo.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      obj.geometry.dispose();
      const material = obj.material as THREE.Material;
      if (material !== this.materialFunda && material !== this.materialCuerpo) {
        (material as THREE.MeshBasicMaterial).map?.dispose();
        material.dispose();
      }
    });
    grupo.clear();
  }

  // Coordenadas de textura de la funda según la posición (x, y) de cada
  // vértice, como un "cover" de CSS: la estampa nunca se deforma.
  private proyectarEstampa(geo: THREE.BufferGeometry) {
    const W = this.medidas.ancho + PARED * 2;
    const H = this.medidas.alto + PARED * 2;
    const pos = geo.attributes.position;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) / W + 0.5;
      uv[i * 2 + 1] = pos.getY(i) / H + 0.5;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return geo;
  }

  private encuadrarEstampa() {
    const tex = this.estampaActual;
    if (!tex) return;
    const img = tex.image as HTMLImageElement;
    const aspectoImg = img.width / img.height;
    const aspectoFunda = (this.medidas.ancho + PARED * 2) / (this.medidas.alto + PARED * 2);
    const sx = Math.min(1, aspectoFunda / aspectoImg);
    const sy = Math.min(1, aspectoImg / aspectoFunda);
    tex.repeat.set(sx, sy);
    tex.offset.set((1 - sx) / 2, (1 - sy) / 2);
  }

  private construir() {
    this.vaciar(this.funda);
    this.vaciar(this.celular);
    const m = this.medidas;
    const camara = disenarCamara(m);
    const espalda = m.grosor / 2; // z de la espalda del celular
    const cuerpo: Rect = { cx: 0, cy: 0, w: m.ancho, h: m.alto, r: m.radio };

    const agregar = (
      grupo: THREE.Group,
      geo: THREE.BufferGeometry,
      material: THREE.Material,
      x = 0,
      y = 0,
      z = 0,
    ) => {
      const mesh = new THREE.Mesh(geo, material);
      mesh.position.set(x, y, z);
      grupo.add(mesh);
      return mesh;
    };

    // --- celular ---
    agregar(this.celular, losa(forma(cuerpo), -espalda, espalda, 0.14), this.materialCuerpo);

    // pantalla (mira hacia -z)
    const marco = 0.07;
    const vidrio = new THREE.ShapeGeometry(
      forma({ cx: 0, cy: 0, w: m.ancho - marco * 2, h: m.alto - marco * 2, r: m.radio - marco }),
      24,
    );
    const pantalla = texturaPantalla(m);
    pantalla.repeat.set(1 / (m.ancho - marco * 2), 1 / (m.alto - marco * 2));
    pantalla.offset.set(0.5, 0.5);
    const frente = agregar(
      this.celular,
      vidrio,
      new THREE.MeshBasicMaterial({ map: pantalla, toneMapped: false }),
      0,
      0,
      -espalda - 0.005,
    );
    frente.rotation.y = Math.PI;

    // botones laterales (debajo de la funda)
    const botones = [
      { lado: 1, y: m.alto * 0.18, largo: 1.9 },
      { lado: -1, y: m.alto * 0.24, largo: 1.15 },
      { lado: -1, y: m.alto * 0.13, largo: 1.15 },
    ];
    for (const b of botones) {
      agregar(
        this.celular,
        new THREE.BoxGeometry(0.14, b.largo, 0.34),
        this.materialCuerpo,
        b.lado * (m.ancho / 2 + 0.03),
        b.y,
        0,
      );
    }

    // módulo de cámara
    const vidrioModulo = new THREE.MeshPhysicalMaterial({
      color: "#55534f",
      metalness: 0.7,
      roughness: 0.32,
      envMapIntensity: 0.6,
    });
    const alturaModulo = espalda + 0.2;
    agregar(
      this.celular,
      losa(forma(camara.modulo), espalda - 0.05, alturaModulo, 0.09),
      this.materialCuerpo,
    );

    const disco = (r: number, alto: number) => {
      const geo = new THREE.CylinderGeometry(r, r, alto, 48);
      geo.rotateX(Math.PI / 2);
      return geo;
    };
    const oscuro = (color: string, rugosidad: number) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: rugosidad,
        clearcoat: 1,
        envMapIntensity: 0.3, // vidrio de lente: reflejo apenas
      });

    for (const l of camara.lentes) {
      agregar(this.celular, disco(l.r, 0.2), vidrioModulo.clone(), l.x, l.y, alturaModulo + 0.1);
      agregar(this.celular, disco(l.r * 0.8, 0.22), oscuro("#08080b", 0.05), l.x, l.y, alturaModulo + 0.11);
      agregar(this.celular, disco(l.r * 0.38, 0.23), oscuro("#1b2340", 0.04), l.x, l.y, alturaModulo + 0.115);
      agregar(this.celular, disco(l.r * 0.13, 0.24), oscuro("#05060a", 0.02), l.x, l.y, alturaModulo + 0.12);
    }
    vidrioModulo.dispose();
    agregar(
      this.celular,
      disco(camara.flash.r, 0.06),
      new THREE.MeshPhysicalMaterial({ color: "#f3e7b8", roughness: 0.25, clearcoat: 1 }),
      camara.flash.x,
      camara.flash.y,
      (camara.agujeroFlash ? espalda : alturaModulo) + 0.03,
    );
    if (camara.sensor) {
      agregar(
        this.celular,
        disco(camara.sensor.r, 0.06),
        oscuro("#101014", 0.1),
        camara.sensor.x,
        camara.sensor.y,
        alturaModulo + 0.03,
      );
    }

    // --- funda ---
    const exterior: Rect = {
      cx: 0,
      cy: 0,
      w: m.ancho + PARED * 2,
      h: m.alto + PARED * 2,
      r: m.radio + PARED,
    };
    const huecos = [camara.recorte];
    if (camara.agujeroFlash) {
      const f = camara.agujeroFlash;
      huecos.push({ cx: f.x, cy: f.y, w: f.r * 2, h: f.r * 2, r: f.r });
    }

    const piezas = [
      // tapa trasera con el recorte de cámara
      losa(forma(exterior, huecos), espalda, espalda + TAPA, 0.05),
      // costados: un aro que abraza al celular y sobresale de la pantalla
      losa(
        forma(exterior, [{ ...cuerpo, w: m.ancho + 0.02, h: m.alto + 0.02 }]),
        -espalda - LABIO,
        espalda + TAPA * 0.6,
        // el bisel tiene que ser menor que la mitad de la pared (si no, el
        // hueco se cruza con el borde y la pieza tapa la pantalla)
        PARED * 0.42,
      ),
      // aro elevado que protege la cámara
      losa(
        forma(
          {
            ...camara.recorte,
            w: camara.recorte.w + 0.34,
            h: camara.recorte.h + 0.34,
            r: camara.recorte.r + 0.17,
          },
          [camara.recorte],
        ),
        espalda + TAPA - 0.04,
        espalda + TAPA + 0.16,
        0.07,
      ),
    ];
    for (const geo of piezas) agregar(this.funda, this.proyectarEstampa(geo), this.materialFunda);

    for (const b of botones) {
      const geo = losa(
        forma({ cx: 0, cy: b.y, w: 0.13, h: b.largo, r: 0.06 }),
        -0.2,
        0.2,
        0.05,
      );
      geo.translate(b.lado * (exterior.w / 2 + 0.035), 0, 0);
      agregar(this.funda, this.proyectarEstampa(geo), this.materialFunda);
    }

    this.sombra.position.y = -m.alto / 2 - 1.1;
    this.encuadrarEstampa();
  }
}
