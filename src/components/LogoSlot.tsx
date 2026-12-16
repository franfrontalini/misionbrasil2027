import Image from "next/image";
import { siteConfig } from "@/lib/config";

const { logos } = siteConfig;

// Logo de Relaciones Internacionales UTN FRC (incluye el isologotipo) para el header. Se muestran
// las dos variantes de color y el CSS elige: blanco sobre la foto del hero, azul cuando el header
// se vuelve blanco.
export function LogoHeader() {
  return (
    <span className="logo-header">
      <Image
        src={logos.relacionesInternacionalesBlanco}
        alt="Relaciones Internacionales, UTN Facultad Regional Córdoba"
        width={400}
        height={88}
        className="logo-header__blanco"
        priority
        unoptimized
      />
      <Image src={logos.relacionesInternacionalesAzul} alt="" aria-hidden width={400} height={88} className="logo-header__azul" priority unoptimized />
    </span>
  );
}

// Logo del footer, en blanco sobre el azul oscuro.
export function LogoFooter() {
  return (
    <Image
      src={logos.relacionesInternacionalesBlanco}
      alt="Relaciones Internacionales, UTN Facultad Regional Córdoba"
      width={400}
      height={88}
      className="logo-footer"
      unoptimized
    />
  );
}
