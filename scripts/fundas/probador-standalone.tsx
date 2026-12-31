// Punto de entrada de la vista previa del probador en un HTML suelto (sin
// servidor ni cuenta). Los datos los deja armar-probador-html.mjs en
// window.__PROBADOR__. Reusa el mismo componente que la tienda.
import { createRoot } from "react-dom/client";
import {
  Probador,
  type ProbadorDiseno,
  type ProbadorModelo,
} from "@/components/fundas/probador";

declare global {
  interface Window {
    __PROBADOR__: { disenos: ProbadorDiseno[]; modelos: ProbadorModelo[]; logo: string };
  }
}

const { disenos, modelos, logo } = window.__PROBADOR__;

createRoot(document.getElementById("app")!).render(
  <div className="mood-wrap vista-previa">
    <header>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logo} alt="Mood Case" />
      <h1 className="mood-prob-titulo">Probá tu funda en 3D</h1>
      <p>Vista previa: elegí un diseño y girá el celular con el dedo o el mouse.</p>
    </header>
    <Probador
      disenos={disenos}
      modelos={modelos}
      inicial={{ diseno: "tartan-cafe-celeste", modelo: "17-pro" }}
      soloVista
    />
  </div>,
);
