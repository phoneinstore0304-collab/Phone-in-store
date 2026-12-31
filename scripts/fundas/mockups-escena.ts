// Parte que corre dentro del navegador para render-mockups.mjs: usa la misma
// escena 3D del probador, así las fotos del catálogo muestran la misma funda.
import { EscenaProbador, type Acabado } from "@/lib/fundas/probador/escena";

declare global {
  interface Window {
    preparar(modelo: string, color: string): void;
    sacar(estampa: string, acabado: Acabado, vista: "frente" | "3-4" | "detalle"): Promise<string>;
  }
}

const escena = new EscenaProbador(document.getElementById("escena")!, true);

window.preparar = (modelo, color) => {
  escena.setModelo(modelo);
  escena.setColorCelular(color);
};

window.sacar = async (estampa, acabado, vista) => {
  escena.setAcabado(acabado);
  await escena.setEstampa(estampa);
  const foto = new Image();
  foto.src = escena.captura(vista);
  await foto.decode();

  // La brillosa refleja la luz de una ventana: una franja en diagonal, solo
  // sobre la funda ("source-atop"). La mate queda sin reflejo.
  if (acabado === "BRILLOSA") {
    const capa = document.createElement("canvas");
    capa.width = foto.width;
    capa.height = foto.height;
    const c = capa.getContext("2d")!;
    c.drawImage(foto, 0, 0);
    c.globalCompositeOperation = "source-atop";
    const luz = c.createLinearGradient(0, 0, capa.width, capa.height * 0.55);
    for (const [en, opacidad] of [[0.27, 0], [0.37, 0.3], [0.45, 0.04], [0.52, 0], [0.56, 0.12], [0.61, 0]]) {
      luz.addColorStop(en, `rgba(255,255,255,${opacidad})`);
    }
    c.fillStyle = luz;
    c.fillRect(0, 0, capa.width, capa.height);
    foto.src = capa.toDataURL("image/png");
    await foto.decode();
  }

  // sombra suave, como en una foto de producto
  const lienzo = document.createElement("canvas");
  lienzo.width = foto.width;
  lienzo.height = foto.height;
  const ctx = lienzo.getContext("2d")!;
  const k = foto.width / 800;
  ctx.filter = `drop-shadow(0 ${26 * k}px ${22 * k}px rgba(70,44,30,.3)) drop-shadow(0 ${5 * k}px ${5 * k}px rgba(70,44,30,.2))`;
  ctx.drawImage(foto, 0, 0);
  return lienzo.toDataURL("image/png");
};
