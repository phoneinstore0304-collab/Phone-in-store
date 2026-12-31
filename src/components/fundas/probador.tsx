"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Check, RotateCw, Share2 } from "lucide-react";
import type { EscenaProbador, Vista } from "@/lib/fundas/probador/escena";
import { medidasDe } from "@/lib/fundas/probador/modelos";
import { finishLabel, type Finish, type FundaOption } from "@/lib/fundas/types";
import { formatPrice } from "@/lib/format";
import "./probador.css";

// Probador 3D de fundas: se elige modelo, color del celular, diseño y tipo, y
// la funda se puede girar con el dedo o el mouse. No depende de Next ni del
// carrito (eso lo pone quien lo usa), así el mismo componente sirve para la
// tienda y para la vista previa en un archivo HTML suelto.

export type ProbadorDiseno = {
  id: string;
  slug: string;
  name: string;
  price: number;
  estampa: string; // URL de la estampa plana (lo que se envuelve en la funda)
  imagen: Record<Finish, string>; // foto que va al carrito
  options: FundaOption[];
  isDemo: boolean; // no está cargado en la base: no se puede comprar
};

export type ProbadorModelo = { id: string; slug: string; label: string };

export type ProbadorSeleccion = {
  diseno: ProbadorDiseno;
  modelo: ProbadorModelo;
  finish: Finish;
  disponible: number;
};

export type ProbadorParams = {
  diseno?: string;
  modelo?: string;
  tipo?: string;
  celular?: string;
};

const VISTAS: { id: Vista; nombre: string }[] = [
  { id: "atras", nombre: "Atrás" },
  { id: "tres-cuartos", nombre: "3/4" },
  { id: "perfil", nombre: "Perfil" },
  { id: "frente", nombre: "Frente" },
];

export function Probador({
  disenos,
  modelos,
  inicial = {},
  soloVista = false,
  onAgregar,
  onCambio,
}: {
  disenos: ProbadorDiseno[];
  modelos: ProbadorModelo[];
  inicial?: ProbadorParams;
  // true = vista previa sin tienda: sin stock y sin link para compartir.
  soloVista?: boolean;
  onAgregar?: (seleccion: ProbadorSeleccion) => void;
  onCambio?: (params: Required<ProbadorParams>) => void;
}) {
  const [disenoSlug, setDisenoSlug] = useState(
    () => (disenos.find((d) => d.slug === inicial.diseno) ?? disenos[0])?.slug,
  );
  const [modeloSlug, setModeloSlug] = useState(
    () => (modelos.find((m) => m.slug === inicial.modelo) ?? modelos[0])?.slug,
  );
  const [finish, setFinish] = useState<Finish>(inicial.tipo === "mate" ? "MATE" : "BRILLOSA");
  const [colorElegido, setColorElegido] = useState(inicial.celular);
  const [vista, setVista] = useState<Vista>("tres-cuartos");
  const [girando, setGirando] = useState(false);
  const [conFunda, setConFunda] = useState(true);
  const [aviso, setAviso] = useState("");
  const [agregada, setAgregada] = useState(false);
  const [escena, setEscena] = useState<EscenaProbador | null>(null);
  const [sinWebgl, setSinWebgl] = useState(false);
  const lienzoRef = useRef<HTMLDivElement>(null);
  const primeraEstampa = useRef(true);

  const diseno = disenos.find((d) => d.slug === disenoSlug) ?? disenos[0];
  const modelo = modelos.find((m) => m.slug === modeloSlug) ?? modelos[0];
  // Cada iPhone tiene sus colores: si el elegido no existe en este, va el primero.
  const colores = medidasDe(modelo?.slug ?? "16").colores;
  const color = colores.find((c) => c.id === colorElegido) ?? colores[0];

  const disponible =
    diseno?.options.find((o) => o.finish === finish && o.modelId === modelo?.id)?.available ?? 0;

  // Crear la escena 3D una sola vez (three.js se descarga recién acá).
  useEffect(() => {
    let cancelado = false;
    let creada: EscenaProbador | null = null;
    import("@/lib/fundas/probador/escena")
      .then(({ EscenaProbador }) => {
        if (cancelado || !lienzoRef.current) return;
        creada = new EscenaProbador(lienzoRef.current);
        primeraEstampa.current = true;
        setEscena(creada);
      })
      .catch(() => setSinWebgl(true));
    return () => {
      cancelado = true;
      creada?.destruir();
      setEscena(null);
    };
  }, []);

  useEffect(() => {
    if (modelo) escena?.setModelo(modelo.slug);
  }, [escena, modelo]);

  useEffect(() => {
    escena?.setColorCelular(color.hex);
  }, [escena, color]);

  useEffect(() => {
    escena?.setAcabado(finish);
  }, [escena, finish]);

  useEffect(() => {
    if (!escena || !diseno) return;
    escena.setEstampa(diseno.estampa, !primeraEstampa.current).catch(() => {
      setAviso("No pudimos cargar ese diseño. Probá de nuevo.");
    });
    primeraEstampa.current = false;
  }, [escena, diseno]);

  useEffect(() => {
    escena?.setConFunda(conFunda);
  }, [escena, conFunda]);

  // Avisar la combinación elegida (la tienda la guarda en la URL).
  useEffect(() => {
    if (!disenoSlug || !modeloSlug) return;
    onCambio?.({
      diseno: disenoSlug,
      modelo: modeloSlug,
      tipo: finish.toLowerCase(),
      celular: color.id,
    });
  }, [disenoSlug, modeloSlug, finish, color.id, onCambio]);

  if (!diseno || !modelo) {
    return <p className="mood-notice">Todavía no hay diseños para probar.</p>;
  }

  function elegirVista(nueva: Vista) {
    setVista(nueva);
    setGirando(false);
    escena?.setVista(nueva);
  }

  function alternarGiro() {
    setGirando(!girando);
    escena?.setGirar(!girando);
  }

  function sacarFoto() {
    if (!escena) return;
    const link = document.createElement("a");
    link.href = escena.foto();
    link.download = `mood-case-${diseno.slug}-${modelo.slug}.png`;
    link.click();
  }

  async function compartir() {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title: diseno.name, url });
      else {
        await navigator.clipboard.writeText(url);
        setAviso("¡Link copiado!");
      }
    } catch {
      // El usuario cerró el menú de compartir: no hay nada que avisar.
    }
  }

  function agregar() {
    if (soloVista) {
      setAviso("En la tienda, este botón agrega la funda al carrito.");
      return;
    }
    onAgregar?.({ diseno, modelo, finish, disponible });
    setAgregada(true);
    setTimeout(() => setAgregada(false), 1500);
  }

  const noSeCompra = !soloVista && (diseno.isDemo || disponible <= 0);
  let textoBoton = "Agregar al carrito";
  if (!soloVista && diseno.isDemo) textoBoton = "Próximamente";
  else if (!soloVista && disponible <= 0) textoBoton = "Sin stock";
  else if (agregada) textoBoton = "¡Agregada!";

  return (
    <div className="mood-prob">
      <div className="mood-prob-escena">
        <div
          ref={lienzoRef}
          className="mood-prob-lienzo"
          role="img"
          aria-label={`${diseno.name} ${finishLabel[finish].toLowerCase()} en ${modelo.label}. Arrastrá para girar.`}
        />
        {!escena && !sinWebgl && <p className="mood-prob-cargando">Armando tu funda…</p>}
        {sinWebgl && (
          <div className="mood-prob-cargando">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={diseno.imagen[finish] || diseno.estampa} alt={diseno.name} />
            <p>Tu navegador no puede mostrar el 3D.</p>
          </div>
        )}
        <p className="mood-prob-ayuda">Arrastrá para girar</p>

        <div className="mood-prob-barra">
          <div role="group" aria-label="Vista" className="mood-prob-vistas">
            {VISTAS.map((v) => (
              <button
                key={v.id}
                type="button"
                aria-pressed={!girando && vista === v.id}
                onClick={() => elegirVista(v.id)}
              >
                {v.nombre}
              </button>
            ))}
            <button type="button" aria-pressed={girando} onClick={alternarGiro}>
              <RotateCw size={14} aria-hidden /> Girar
            </button>
          </div>
          <div className="mood-prob-vistas">
            <button type="button" aria-pressed={!conFunda} onClick={() => setConFunda(!conFunda)}>
              {conFunda ? "Sin funda" : "Poner funda"}
            </button>
            <button type="button" onClick={sacarFoto} disabled={!escena}>
              <Camera size={14} aria-hidden /> Foto
            </button>
            {!soloVista && (
              <button type="button" onClick={compartir}>
                <Share2 size={14} aria-hidden /> Compartir
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mood-prob-panel">
        <div className="mood-prob-disenos-bloque">
          <p className="mood-opt-title">
            Diseño: <span>{diseno.name.replace(/^Funda /, "")}</span>
          </p>
          <div role="group" aria-label="Diseño" className="mood-prob-disenos">
            {disenos.map((d) => (
              <button
                key={d.slug}
                type="button"
                className="mood-prob-muestra"
                style={{ backgroundImage: `url("${d.estampa}")` }}
                aria-label={d.name}
                title={d.name}
                aria-pressed={d.slug === diseno.slug}
                onClick={() => setDisenoSlug(d.slug)}
              />
            ))}
          </div>
        </div>

        <div role="group" aria-label="Tipo de funda">
          <p className="mood-opt-title">Tipo</p>
          <div className="mood-opts">
            {(["BRILLOSA", "MATE"] as const).map((f) => (
              <button
                key={f}
                type="button"
                className="mood-opt"
                aria-pressed={finish === f}
                onClick={() => setFinish(f)}
              >
                {finishLabel[f]}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Modelo de iPhone">
          <p className="mood-opt-title">Tu iPhone</p>
          <div className="mood-opts">
            {modelos.map((m) => (
              <button
                key={m.slug}
                type="button"
                className="mood-opt"
                aria-pressed={m.slug === modelo.slug}
                onClick={() => setModeloSlug(m.slug)}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Color del celular">
          <p className="mood-opt-title">
            Color del celular: <span>{color.nombre}</span>
          </p>
          <div className="mood-prob-colores">
            {colores.map((c) => (
              <button
                key={c.id}
                type="button"
                style={{ background: c.hex }}
                aria-label={c.nombre}
                title={c.nombre}
                aria-pressed={c.id === color.id}
                onClick={() => setColorElegido(c.id)}
              />
            ))}
          </div>
        </div>

        <div className="mood-prob-compra">
          <p className="mood-pdp-price">
            {formatPrice(diseno.price)}
            <small>3 cuotas de {formatPrice(diseno.price / 3)} sin interés</small>
          </p>
          {!soloVista && !diseno.isDemo && (
            <span
              className={`mood-stock mood-stock--${disponible <= 0 ? "out" : disponible <= 3 ? "low" : "ok"}`}
              aria-live="polite"
            >
              {disponible <= 0 ? "Sin stock en esta combinación" : `Quedan ${disponible}`}
            </span>
          )}
          <button
            type="button"
            className={`mood-btn mood-btn--full ${agregada ? "mood-btn--amarillo" : ""}`}
            onClick={agregar}
            disabled={noSeCompra}
          >
            {agregada && <Check className="size-4" aria-hidden />}
            {textoBoton}
          </button>
          <p className="mood-prob-aviso" aria-live="polite">
            {aviso}
          </p>
          <p className="mood-prob-nota">
            Vista ilustrativa: los colores en tu pantalla pueden variar un poco de los reales.
          </p>
        </div>
      </div>
    </div>
  );
}
