import Image from "next/image";

// Imagen de una funda (llena el contenedor, que debe tener position:
// relative y un tamaño). Las ilustraciones de ejemplo son SVG locales: el
// optimizador de next/image no procesa SVG, por eso `unoptimized` en ese caso.
export function FundaImage({
  src,
  alt,
  className,
  sizes = "(min-width: 1100px) 25vw, (min-width: 700px) 33vw, 50vw",
  priority = false,
}: {
  src: string | undefined;
  alt: string;
  className?: string;
  sizes?: string;
  priority?: boolean;
}) {
  if (!src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="absolute inset-0 grid place-items-center text-4xl"
      >
        ☺
      </div>
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      priority={priority}
      unoptimized={src.endsWith(".svg")}
      className={className}
    />
  );
}
