"use client";

import { useRef, useState } from "react";
import { FundaImage } from "@/components/fundas/funda-image";

// Galería de la ficha: foto grande + miniaturas. Los mockups y las
// ilustraciones de ejemplo se muestran enteros (contain); las fotos reales a
// sangre (cover).
//
// Animación (solo con mouse y sin "reducir movimiento"): la funda flota
// suave y se inclina en 3D siguiendo el cursor, con un reflejo que se mueve
// por encima — la lógica de la inclinación vive acá, el resto en fundas.css.
export function FundaGallery({
  images,
  alt,
  contain,
  interactive = true,
}: {
  images: string[];
  alt: string;
  contain: boolean;
  interactive?: boolean;
}) {
  const [selected, setSelected] = useState(0);
  const mainRef = useRef<HTMLDivElement>(null);
  // Solo los mockups reales se inclinan (no las fotos ni las funda de ejemplo).
  const tilt = interactive && contain;

  function handleMove(event: React.PointerEvent<HTMLDivElement>) {
    // Con el dedo no hay "hover": no se inclina.
    if (!tilt || event.pointerType !== "mouse") return;
    const el = mainRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    el.style.setProperty("--ry", `${(x * 16).toFixed(2)}deg`);
    el.style.setProperty("--rx", `${(-y * 12).toFixed(2)}deg`);
    el.style.setProperty("--sx", `${((x + 0.5) * 100).toFixed(1)}%`);
    el.style.setProperty("--sy", `${((y + 0.5) * 100).toFixed(1)}%`);
  }

  function handleLeave() {
    const el = mainRef.current;
    if (!el) return;
    for (const name of ["--rx", "--ry"]) el.style.removeProperty(name);
  }

  return (
    <div>
      <div
        ref={mainRef}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        className={`mood-gallery-main ${contain ? "mood-gallery-main--contain" : "mood-gallery-main--cover"} ${tilt ? "mood-tilt" : ""}`}
      >
        {/* key={selected}: remonta la foto para que el fade se repita en cada cambio */}
        <FundaImage
          key={selected}
          src={images[selected]}
          alt={alt}
          sizes="(min-width: 900px) 55vw, 100vw"
          priority
        />
      </div>

      {images.length > 1 && (
        <div className="mood-thumbs">
          {images.map((image, index) => (
            <button
              key={image}
              type="button"
              onClick={() => setSelected(index)}
              aria-label={`Ver foto ${index + 1} de ${images.length}`}
              aria-current={index === selected}
              className="mood-thumb"
            >
              <FundaImage src={image} alt="" sizes="72px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
