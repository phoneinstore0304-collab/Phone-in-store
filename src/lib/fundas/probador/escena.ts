// Escena 3D del probador (three.js). No sabe nada de React: el componente
// solo la crea, le pasa qué mostrar y la destruye al salir.
//
// El celular y la funda se construyen por código (no hay archivos 3D). La funda
// tiene las dos piezas de una funda real: la carcasa rígida impresa (la estampa
// envuelve los costados, como al sublimar) y el borde de goma negro, con los
// botones y el aro de la cámara.
//
// Ejes: la espalda (la funda) mira a +z, la pantalla a -z. Unidades: cm.

import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { medidasDe, type Circulo, type MedidasModelo, type Zona } from "./modelos";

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
const TAPA = 0.15; // grosor de la tapa trasera
const LABIO = 0.12; // cuánto sobresale la funda por delante de la pantalla
const CANTO = 0.26; // radio del borde redondeado entre la tapa y los costados
const GOMA = 0.2; // ancho del borde negro que se ve al costado
const ARO = 0.22; // ancho del aro negro que protege la cámara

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

// Contorno del agujero de la cámara. En los modelos de cámara doble vertical
// tiene además una "panza" redonda donde queda el flash.
function contornoCamara<T extends THREE.Path>(path: T, rect: Rect, panza?: Punto, mas = 0): T {
  const w = rect.w + mas * 2;
  const h = rect.h + mas * 2;
  if (!panza) return contorno(path, rect.cx, rect.cy, w, h, rect.r + mas);

  const radio = w / 2;
  const derecha = rect.cx + w / 2;
  const recto = h / 2 - radio; // medio largo del tramo recto de la píldora
  const r = panza.r + mas;
  const d = panza.x - derecha; // del borde de la píldora al centro de la panza
  const giro = Math.acos(THREE.MathUtils.clamp(-d / r, -1, 1)) * 0.78;
  const cuello = Math.sin(giro) * r + 0.22;

  path.moveTo(rect.cx - radio, rect.cy - recto);
  path.absarc(rect.cx, rect.cy - recto, radio, Math.PI, Math.PI * 2, false);
  path.lineTo(derecha, panza.y - cuello);
  path.quadraticCurveTo(
    derecha,
    panza.y - cuello + 0.16,
    panza.x + Math.cos(-giro) * r,
    panza.y + Math.sin(-giro) * r,
  );
  path.absarc(panza.x, panza.y, r, -giro, giro, false);
  path.quadraticCurveTo(derecha, panza.y + cuello - 0.16, derecha, panza.y + cuello);
  path.lineTo(derecha, rect.cy + recto);
  path.absarc(rect.cx, rect.cy + recto, radio, 0, Math.PI, false);
  path.lineTo(rect.cx - radio, rect.cy - recto);
  return path;
}

type Punto = { x: number; y: number; r: number };
type Camara = {
  base: Rect; // arranque del relieve del celular
  modulo: Rect; // parte plana de arriba
  alto: number;
  vidrio: number;
  lentes: Punto[];
  flash: Punto;
  flashEnModulo: boolean;
  mic: Punto;
  lidar?: Punto;
  recorte: Rect; // agujero de la funda
  panza?: Punto; // parte redonda del agujero para el flash
};

// Pasa las medidas del plano (mm desde arriba a la izquierda, mirando de atrás)
// a la escena (cm desde el centro; izquierda = -x).
function disenarCamara(m: MedidasModelo): Camara {
  const { camaras } = m;
  const punto = (c: Circulo): Punto => ({
    x: (c.x - m.ancho / 2) / 10,
    y: (m.alto / 2 - c.y) / 10,
    r: c.d / 20,
  });
  const rect = (z: Zona, mas = 0): Rect => ({
    cx: ((z.x1 + z.x2) / 2 - m.ancho / 2) / 10,
    cy: (m.alto / 2 - (z.y1 + z.y2) / 2) / 10,
    w: (z.x2 - z.x1) / 10 + mas * 2,
    h: (z.y2 - z.y1) / 10 + mas * 2,
    r: z.r / 10 + mas,
  });
  const conPanza = camaras.tipo === "doble-vertical";
  // aire entre la meseta del celular y el aro de la funda
  const holgura = conPanza ? 0.05 : 0.08;
  const flash = punto(camaras.flash);

  return {
    base: rect(camaras.base),
    modulo: rect(camaras.plano),
    alto: camaras.alto / 10,
    vidrio: camaras.vidrio / 10,
    lentes: camaras.lentes.map(punto),
    flash,
    flashEnModulo: !conPanza,
    mic: punto(camaras.mic),
    lidar: camaras.lidar && punto(camaras.lidar),
    recorte: rect(camaras.plano, holgura),
    panza: conPanza ? { x: flash.x, y: flash.y, r: 0.52 } : undefined,
  };
}

// ---------- Carcasa de la funda ----------

// Puntos de un rectángulo redondeado con su dirección "hacia afuera". Todos los
// anillos tienen la misma cantidad de puntos, así se pueden unir entre sí.
function anillo(w: number, h: number, r: number) {
  const puntos: { x: number; y: number; nx: number; ny: number }[] = [];
  const esquinas = [
    [w / 2 - r, h / 2 - r, 0],
    [-w / 2 + r, h / 2 - r, Math.PI / 2],
    [-w / 2 + r, -h / 2 + r, Math.PI],
    [w / 2 - r, -h / 2 + r, Math.PI * 1.5],
  ];
  for (const [cx, cy, inicio] of esquinas) {
    for (let i = 0; i <= 20; i++) {
      const a = inicio + (i / 20) * (Math.PI / 2);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      puntos.push({ x: cx + nx * r, y: cy + ny * r, nx, ny });
    }
  }
  return puntos;
}

// Un paso del perfil: cuánto se mete hacia adentro (entra), a qué altura (z) y
// qué distancia se recorrió desde la tapa (para que la estampa no se estire).
type Paso = { entra: number; z: number; recorrido: number };

// "Barre" un perfil alrededor del contorno: así salen los bordes redondeados.
function barrido(exterior: Rect, perfil: Paso[]) {
  const posiciones: number[] = [];
  const planas: number[] = []; // posición "desenrollada", para la estampa
  const indices: number[] = [];
  let n = 0;
  for (const paso of perfil) {
    const puntos = anillo(
      exterior.w - paso.entra * 2,
      exterior.h - paso.entra * 2,
      Math.max(exterior.r - paso.entra, 0.02),
    );
    const borde = anillo(exterior.w - CANTO * 2, exterior.h - CANTO * 2, exterior.r - CANTO);
    n = puntos.length;
    puntos.forEach((p, i) => {
      posiciones.push(p.x, p.y, paso.z);
      planas.push(borde[i].x + borde[i].nx * paso.recorrido, borde[i].y + borde[i].ny * paso.recorrido);
    });
  }
  for (let k = 0; k < perfil.length - 1; k++) {
    for (let i = 0; i < n; i++) {
      const a = k * n + i;
      const b = k * n + ((i + 1) % n);
      indices.push(a, b, a + n, b, b + n, a + n);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(posiciones, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.userData.planas = planas;
  return geo;
}

// ---------- Texturas dibujadas en canvas ----------

function lienzo(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d")! };
}

// Pantalla: fondo con los colores de Mood Case, isla dinámica y hora.
function texturaPantalla(m: { ancho: number; alto: number; isla?: number }) {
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
  const isla = m.isla ? (m.isla / m.ancho) * W : 150;
  ctx.roundRect(W / 2 - isla / 2, 44, isla, 42, 21);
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

  private materialFunda = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    side: THREE.DoubleSide,
  });
  // Celular: la espalda y el marco no brillan igual (ver ponerMaterial).
  private materialEspalda = new THREE.MeshPhysicalMaterial();
  private materialMarco = new THREE.MeshPhysicalMaterial();
  private materialVentana = new THREE.MeshPhysicalMaterial(); // vidrio del 17 Pro
  // Goma negra del borde y los botones de la funda (TPU, apenas satinada).
  private materialGoma = new THREE.MeshPhysicalMaterial({
    color: "#121214",
    roughness: 0.5,
    envMapIntensity: 0.45,
    side: THREE.DoubleSide,
  });
  // Negro brillante: aro de la cámara y control de cámara.
  private materialAro = new THREE.MeshPhysicalMaterial({
    color: "#0b0b0d",
    roughness: 0.16,
    clearcoat: 1,
    envMapIntensity: 0.55,
  });
  private grano = texturaGrano();
  private estampas = new Map<string, Promise<THREE.Texture>>();
  private estampaActual: THREE.Texture | null = null;
  private pedido = 0;

  private relieveEntero: THREE.Mesh | null = null;
  private relieveRecortado: THREE.Mesh | null = null;
  private medidas: MedidasModelo = medidasDe("16");
  private distancia = 40;
  private reducido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private visible = true;
  private vuelo: { inicio: number; desde: THREE.Spherical; hasta: THREE.Spherical } | null = null;
  private vuelta: { inicio: number; cambiar: (() => void) | null } | null = null;
  private observadores: { disconnect(): void }[] = [];

  // `estatico` es para sacar las fotos del catálogo: sin animación ni sombra.
  constructor(
    private contenedor: HTMLElement,
    private estatico = false,
  ) {
    if (estatico) this.camera.fov = 18; // menos perspectiva, como una foto de producto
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
    this.sombra.visible = !estatico;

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
    if (!estatico) this.renderer.setAnimationLoop((t) => this.cuadro(t));
  }

  // ----- API -----

  setModelo(slug: string) {
    this.medidas = medidasDe(slug);
    this.construir();
    this.ajustarTamano();
  }

  setColorCelular(hex: string) {
    const base = new THREE.Color(hex);
    // La luz del estudio aclara los colores: se compensa para que en pantalla
    // se parezcan a la muestra real. El plata es aluminio, no blanco.
    const hsl = base.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
    const metal = this.medidas.material === "aluminio";
    base.multiplyScalar(hsl.l > 0.85 ? (metal ? 0.66 : 0.82) : 0.68);
    this.materialEspalda.color.copy(base);
    this.materialMarco.color.copy(base).multiplyScalar(0.9);
    this.materialVentana.color.copy(base).lerp(new THREE.Color("#ffffff"), 0.02);
  }

  setAcabado(acabado: Acabado) {
    const m = this.materialFunda;
    const brillosa = acabado === "BRILLOSA";
    // Brillosa: laca lisa que refleja. Mate: tacto suave, con grano fino.
    m.roughness = brillosa ? 0.2 : 0.74;
    m.clearcoat = brillosa ? 1 : 0;
    m.clearcoatRoughness = 0.05;
    m.envMapIntensity = brillosa ? 0.95 : 0.55;
    m.specularIntensity = brillosa ? 0.8 : 0.35;
    m.bumpMap = brillosa ? null : this.grano;
    m.bumpScale = 0.45;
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
    this.mostrarRelieve();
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

  // Medidas del equipo en cm (la unidad de la escena).
  private tamano() {
    const m = this.medidas;
    return { ancho: m.ancho / 10, alto: m.alto / 10, grosor: m.grosor / 10, radio: m.radio / 10 };
  }

  // Foto de producto con fondo transparente, para el catálogo.
  captura(vista: "frente" | "3-4" | "detalle"): string {
    const m = this.tamano();
    const objetivo = new THREE.Vector3();
    let distancia = this.distancia;
    let giro = 0;
    let altura = 90;
    this.equipo.rotation.z = 0;
    if (vista === "3-4") {
      giro = -30;
      altura = 81;
      this.equipo.rotation.z = -0.05;
    }
    if (vista === "detalle") {
      giro = -20;
      altura = 76;
      distancia *= 0.58;
      objetivo.set(-m.ancho * 0.02, m.alto * 0.29, 0);
    }
    this.camera.position
      .setFromSphericalCoords(
        distancia,
        THREE.MathUtils.degToRad(altura),
        THREE.MathUtils.degToRad(giro),
      )
      .add(objetivo);
    this.camera.lookAt(objetivo);
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL("image/png");
  }

  destruir() {
    this.renderer.setAnimationLoop(null);
    this.observadores.forEach((o) => o.disconnect());
    this.controls.dispose();
    this.vaciar(this.funda);
    this.vaciar(this.celular);
    this.estampas.forEach((p) => p.then((t) => t.dispose()).catch(() => {}));
    this.grano.dispose();
    this.propios().forEach((m) => m.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  // ----- Interno -----

  // Materiales que viven toda la escena (los demás se crean con cada modelo).
  private propios(): THREE.Material[] {
    return [
      this.materialFunda,
      this.materialEspalda,
      this.materialMarco,
      this.materialVentana,
      this.materialGoma,
      this.materialAro,
    ];
  }

  private mostrarRelieve() {
    if (this.relieveEntero) this.relieveEntero.visible = !this.funda.visible;
    if (this.relieveRecortado) this.relieveRecortado.visible = this.funda.visible;
  }

  private ponerMaterial() {
    const tipo = this.medidas.material;
    const poner = (m: THREE.MeshPhysicalMaterial, metal: number, rugoso: number, laca = 0) => {
      m.metalness = metal;
      m.roughness = rugoso;
      m.clearcoat = laca;
      m.clearcoatRoughness = 0.06;
      m.envMapIntensity = 0.85;
      m.needsUpdate = true;
    };
    if (tipo === "aluminio") {
      poner(this.materialEspalda, 0.45, 0.42);
      poner(this.materialMarco, 0.55, 0.38);
    } else if (tipo === "titanio") {
      poner(this.materialEspalda, 0.15, 0.5);
      poner(this.materialMarco, 0.75, 0.34);
    } else {
      const brillante = tipo === "vidrio-brillante";
      poner(this.materialEspalda, 0.05, brillante ? 0.07 : 0.46, brillante ? 1 : 0);
      poner(this.materialMarco, 0.65, 0.32);
    }
    poner(this.materialVentana, 0.35, 0.42);
    this.materialVentana.envMapIntensity = 0.45;
  }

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
    const { ancho, alto } = this.tamano();
    const porAlto = (alto * (this.estatico ? 1.2 : 1.34)) / 2 / tan;
    const porAncho = (ancho * 1.5) / 2 / (tan * this.camera.aspect);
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
      if (!Array.isArray(obj.material) && !this.propios().includes(material)) {
        (material as THREE.MeshBasicMaterial).map?.dispose();
        material.dispose();
      }
    });
    grupo.clear();
  }

  // Coordenadas de textura de la funda según la posición "desenrollada" (x, y)
  // de cada vértice, como un "cover" de CSS: la estampa nunca se deforma.
  private proyectarEstampa(geo: THREE.BufferGeometry) {
    const { ancho, alto } = this.tamano();
    const W = ancho + PARED * 2;
    const H = alto + PARED * 2;
    const pos = geo.attributes.position;
    const planas = geo.userData.planas as number[] | undefined;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = (planas ? planas[i * 2] : pos.getX(i)) / W + 0.5;
      uv[i * 2 + 1] = (planas ? planas[i * 2 + 1] : pos.getY(i)) / H + 0.5;
    }
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    return geo;
  }

  private encuadrarEstampa() {
    const tex = this.estampaActual;
    if (!tex) return;
    const img = tex.image as HTMLImageElement;
    const aspectoImg = img.width / img.height;
    const { ancho, alto } = this.tamano();
    const aspectoFunda = (ancho + PARED * 2) / (alto + PARED * 2);
    const sx = Math.min(1, aspectoFunda / aspectoImg);
    const sy = Math.min(1, aspectoImg / aspectoFunda);
    tex.repeat.set(sx, sy);
    tex.offset.set((1 - sx) / 2, (1 - sy) / 2);
  }

  private construir() {
    this.vaciar(this.funda);
    this.vaciar(this.celular);
    this.ponerMaterial();
    const m = this.tamano();
    const camara = disenarCamara(this.medidas);
    const tipo = this.medidas.camaras.tipo;
    const espalda = m.grosor / 2; // z de la espalda del celular
    const cuerpo: Rect = { cx: 0, cy: 0, w: m.ancho, h: m.alto, r: m.radio };

    const agregar = (
      grupo: THREE.Group,
      geo: THREE.BufferGeometry,
      material: THREE.Material | THREE.Material[],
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
    // ExtrudeGeometry separa caras (grupo 0) y canto (grupo 1): vidrio y marco.
    agregar(this.celular, losa(forma(cuerpo), -espalda, espalda, 0.14), [
      this.materialEspalda,
      this.materialMarco,
    ]);

    // El 17 Pro tiene una ventana de vidrio abajo de la meseta de cámaras.
    if (tipo === "barra") {
      const techo = camara.base.cy - camara.base.h / 2 - 0.25;
      const piso = -m.alto / 2 + 0.5;
      const ventana = new THREE.ShapeGeometry(
        forma({ cx: 0, cy: (techo + piso) / 2, w: m.ancho - 0.9, h: techo - piso, r: 0.9 }),
        24,
      );
      agregar(this.celular, ventana, this.materialVentana, 0, 0, espalda + 0.004);
    }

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

    // Botones, mirando desde atrás: volumen y acción a la derecha (+x),
    // encendido y control de cámara a la izquierda (-x).
    const planos = this.medidas.botones;
    const botones = [
      { lado: 1, boton: planos.accion },
      { lado: 1, boton: planos.subir },
      { lado: 1, boton: planos.bajar },
      { lado: -1, boton: planos.encendido },
    ].map(({ lado, boton }) => ({ lado, y: m.alto / 2 - boton.y / 10, largo: boton.largo / 10 }));
    const control = planos.control && {
      y: m.alto / 2 - planos.control.y / 10,
      largo: planos.control.largo / 10,
    };
    for (const b of botones) {
      agregar(
        this.celular,
        new THREE.BoxGeometry(0.09, b.largo, 0.3),
        this.materialMarco,
        b.lado * (m.ancho / 2 + 0.022),
        b.y,
        0,
      );
    }
    if (control) {
      agregar(
        this.celular,
        new THREE.BoxGeometry(0.04, control.largo, 0.32),
        this.materialAro,
        -m.ancho / 2 - 0.005,
        control.y,
        0,
      );
    }

    // Relieve de la cámara: UN solo escalón. Sin funda se ve entero, con su
    // contorno real; con funda tiene justo el tamaño del recorte, para que no
    // quede un segundo borde adentro del aro.
    const alturaModulo = espalda + camara.alto;
    const relieve = (zona: Rect) =>
      agregar(this.celular, losa(forma(zona), espalda - 0.1, alturaModulo, 0.16), [
        this.materialEspalda,
        this.materialMarco,
      ]);
    const { recorte } = camara;
    this.relieveEntero = relieve(camara.base);
    this.relieveRecortado = relieve({
      ...recorte,
      w: recorte.w + 0.3,
      h: recorte.h + 0.3,
      r: recorte.r + 0.15,
    });
    this.mostrarRelieve();

    const disco = (r: number, alto: number) => {
      const geo = new THREE.CylinderGeometry(r, r, alto, 56);
      geo.rotateX(Math.PI / 2);
      return geo;
    };
    const cristal = (color: string, extra: THREE.MeshPhysicalMaterialParameters = {}) =>
      new THREE.MeshPhysicalMaterial({
        color,
        roughness: 0.04,
        clearcoat: 1,
        envMapIntensity: 0.35, // vidrio de lente: reflejo apenas
        ...extra,
      });
    const brillo = (color: string, opacity: number) =>
      new THREE.MeshBasicMaterial({ color, opacity, transparent: true });

    // cuánto sobresale cada lente por encima de la meseta
    const saliente = camara.vidrio - camara.alto;
    for (const l of camara.lentes) {
      const z = alturaModulo + saliente - 0.175;
      // aro de metal del color del equipo y, adentro, las capas del vidrio
      agregar(this.celular, losa(forma({ cx: l.x, cy: l.y, w: l.r * 2, h: l.r * 2, r: l.r }), alturaModulo - 0.02, z + 0.15, 0.05), this.materialMarco);
      agregar(this.celular, disco(l.r * 0.9, 0.02), cristal("#030305"), l.x, l.y, z + 0.155);
      agregar(this.celular, new THREE.TorusGeometry(l.r * 0.58, l.r * 0.04, 8, 56), cristal("#23232b"), l.x, l.y, z + 0.165);
      agregar(
        this.celular,
        disco(l.r * 0.4, 0.02),
        cristal("#10163a", { iridescence: 1, iridescenceIOR: 1.6 }),
        l.x,
        l.y,
        z + 0.17,
      );
      agregar(this.celular, disco(l.r * 0.15, 0.02), cristal("#020204"), l.x, l.y, z + 0.175);
      agregar(this.celular, new THREE.CircleGeometry(l.r * 0.085, 24), brillo("#ffffff", 0.8), l.x - l.r * 0.2, l.y + l.r * 0.22, z + 0.19);
      agregar(this.celular, new THREE.CircleGeometry(l.r * 0.05, 24), brillo("#7d8cff", 0.55), l.x + l.r * 0.18, l.y - l.r * 0.18, z + 0.19);
    }

    const baseFlash = camara.flashEnModulo ? alturaModulo : espalda;
    const f = camara.flash;
    agregar(this.celular, disco(f.r * 1.2, 0.05), cristal("#8d8e93", { roughness: 0.3 }), f.x, f.y, baseFlash + 0.015);
    agregar(this.celular, disco(f.r, 0.05), cristal("#f4ecd2", { roughness: 0.25 }), f.x, f.y, baseFlash + 0.03);
    agregar(this.celular, disco(f.r * 0.45, 0.05), cristal("#f2cf6b", { roughness: 0.3 }), f.x, f.y, baseFlash + 0.04);
    agregar(this.celular, disco(camara.mic.r, 0.03), cristal("#0b0b0d"), camara.mic.x, camara.mic.y, alturaModulo + 0.012);
    if (camara.lidar) {
      const l = camara.lidar;
      agregar(this.celular, disco(l.r, 0.05), cristal("#08080a", { roughness: 0.12 }), l.x, l.y, alturaModulo + 0.015);
    }

    // --- funda ---
    const exterior: Rect = {
      cx: 0,
      cy: 0,
      w: m.ancho + PARED * 2,
      h: m.alto + PARED * 2,
      r: m.radio + PARED,
    };
    const zTapa = espalda + TAPA;
    const zGoma = -espalda + GOMA - LABIO; // hasta dónde llega la goma del borde
    const curva = (CANTO * Math.PI) / 2; // largo del borde redondeado

    // tapa: cara trasera plana con el agujero de la cámara
    const cara = forma({
      cx: 0,
      cy: 0,
      w: exterior.w - CANTO * 2,
      h: exterior.h - CANTO * 2,
      r: exterior.r - CANTO,
    });
    cara.holes.push(contornoCamara(new THREE.Path(), camara.recorte, camara.panza));
    const tapa = new THREE.ShapeGeometry(cara, 32);
    tapa.translate(0, 0, zTapa);
    agregar(this.funda, this.proyectarEstampa(tapa), this.materialFunda);

    // borde redondeado + costados, impresos
    const perfil: Paso[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = (i / 10) * (Math.PI / 2);
      perfil.push({
        entra: CANTO * (1 - Math.sin(a)),
        z: zTapa - CANTO * (1 - Math.cos(a)),
        recorrido: CANTO * a,
      });
    }
    perfil.push({ entra: 0, z: zGoma, recorrido: curva + (zTapa - CANTO - zGoma) });
    agregar(this.funda, this.proyectarEstampa(barrido(exterior, perfil)), this.materialFunda);

    // goma negra: asoma apenas por el costado y rodea la pantalla
    const zFrente = -espalda - LABIO;
    const goma: Paso[] = [
      { entra: 0, z: zGoma + 0.03 },
      { entra: -0.028, z: zGoma },
      { entra: -0.028, z: zFrente + 0.07 },
      { entra: 0.01, z: zFrente + 0.015 },
      { entra: 0.07, z: zFrente },
      { entra: PARED * 0.8, z: zFrente + 0.015 },
      { entra: PARED - 0.005, z: zFrente + 0.08 },
      { entra: PARED - 0.005, z: espalda },
    ].map((p) => ({ ...p, recorrido: 0 }));
    agregar(this.funda, barrido(exterior, goma), this.materialGoma);

    // aro negro elevado que protege la cámara
    const aro = contornoCamara(new THREE.Shape(), camara.recorte, camara.panza, ARO);
    aro.holes.push(contornoCamara(new THREE.Path(), camara.recorte, camara.panza));
    // tiene que quedar más alto que las lentes, para que no apoyen
    const zAro = Math.max(espalda + camara.vidrio + 0.07, zTapa + 0.2);
    agregar(this.funda, losa(aro, espalda - 0.02, zAro, 0.1), this.materialAro);

    // botones de la funda (negros) y control de cámara al ras
    const boton = (lado: number, y: number, largo: number, sale: number, material: THREE.Material) => {
      const geo = losa(forma({ cx: 0, cy: 0, w: largo, h: 0.34, r: 0.17 }), -0.07, 0.07, 0.05);
      geo.rotateZ(Math.PI / 2);
      geo.rotateY(Math.PI / 2);
      agregar(this.funda, geo, material, lado * (exterior.w / 2 + sale), y, 0.02);
    };
    for (const b of botones) boton(b.lado, b.y, b.largo, 0.02, this.materialGoma);
    if (control) boton(-1, control.y, control.largo, -0.03, this.materialAro);

    this.sombra.position.y = -m.alto / 2 - 1.1;
    this.encuadrarEstampa();
  }
}
