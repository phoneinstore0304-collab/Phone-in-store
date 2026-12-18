import Image from "next/image";
import Link from "next/link";
import { fundasConfig } from "@/config/fundas";
import { siteConfig } from "@/config/site";

const base = fundasConfig.basePath;

// Footer de Mood Case. Los links legales apuntan a las mismas páginas del
// sitio principal (términos, privacidad, botón de arrepentimiento): son del
// mismo vendedor, así que no se duplican.
export function FundaFooter() {
  return (
    <footer className="mood-footer">
      <div className="mood-wrap">
        <div className="mood-footer-cols">
          <div>
            <Image src="/fundas/logo.png" alt={fundasConfig.brand} width={590} height={211} />
            <p className="mood-footer-slogan">{fundasConfig.slogan}.</p>
          </div>
          <div>
            <h2>Tienda</h2>
            <ul>
              <li><Link href={`${base}/catalogo`}>Todas las fundas</Link></li>
              <li><Link href={`${base}#modelos`}>Por modelo</Link></li>
              <li><Link href="/carrito">Mi carrito</Link></li>
            </ul>
          </div>
          <div>
            <h2>Ayuda</h2>
            <ul>
              <li><Link href="/terminos">Términos y condiciones</Link></li>
              <li><Link href="/privacidad">Política de privacidad</Link></li>
              <li><Link href="/arrepentimiento">Botón de arrepentimiento</Link></li>
            </ul>
          </div>
          <div>
            <h2>Retiro en el local</h2>
            <ul>
              <li>{siteConfig.storeAddress}</li>
              <li>{siteConfig.storeHours}</li>
              <li><Link href="/">Volver a {siteConfig.name}</Link></li>
            </ul>
          </div>
        </div>
        <p className="mood-footer-legal">
          © {new Date().getFullYear()} {fundasConfig.brand} · parte de {siteConfig.name}.
          Vende {siteConfig.seller.legalName} · CUIT {siteConfig.seller.cuit}.
        </p>
      </div>
    </footer>
  );
}
