// URL pública: tolera la variable vacía o sin "https://" y, si falta, usa el dominio que asigna
// Vercel. Una URL inválida acá rompe el build (metadataBase).
function urlDelSitio() {
  const candidata =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL ||
    "localhost:3000";
  const conProtocolo = /^https?:\/\//.test(candidata)
    ? candidata
    : `${candidata.startsWith("localhost") ? "http" : "https"}://${candidata}`;
  try {
    return new URL(conProtocolo).origin;
  } catch {
    return "http://localhost:3000";
  }
}

// Datos editables de la landing. Lo que todavía no está definido queda en null
// y la interfaz lo oculta o muestra un aviso, en lugar de inventar información.

export const siteConfig = {
  nombre: "Misión Académica Brasil 2027",
  institucion: "UTN Facultad Regional Córdoba",
  carreras: "Todas las ingenierías",
  url: urlDelSitio(),

  // Correo de contacto del equipo organizador (configurable por variable de entorno).
  contactoEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL || null,

  // Área o persona responsable del tratamiento de los datos, tal como figurará en el aviso de privacidad.
  responsableDatos: process.env.NEXT_PUBLIC_RESPONSABLE_DATOS || null,

  // Fecha hasta la que se conservan los datos. Revisar con el área legal antes de publicar.
  conservacionHasta: process.env.NEXT_PUBLIC_CONSERVACION_HASTA || "el 31 de diciembre de 2027",

  // Logos oficiales (archivos provistos por UTN FRC en /public/logos). Si un logo es null,
  // se muestra un espacio reservado.
  logos: {
    utnFrcReducidoBlanco: "/logos/utn-frc-reducido-blanco.png",
    utnFrcReducidoAzul: "/logos/utn-frc-reducido-azul.png",
    utnFrcBlanco: "/logos/utn-frc-blanco.png",
    relacionesInternacionalesBlanco: "/logos/relaciones-internacionales-blanco.svg",
    relacionesInternacionalesAzul: "/logos/relaciones-internacionales-azul.svg",
    misiones: null as string | null, // p. ej. "/logos/misiones-academicas.png"
  },
};

export const CARRERAS = [
  { value: "civil", label: "Ingeniería Civil" },
  { value: "electrica", label: "Ingeniería Eléctrica" },
  { value: "electronica", label: "Ingeniería Electrónica" },
  { value: "industrial", label: "Ingeniería Industrial" },
  { value: "mecanica", label: "Ingeniería Mecánica" },
  { value: "metalurgica", label: "Ingeniería Metalúrgica" },
  { value: "quimica", label: "Ingeniería Química" },
  { value: "sistemas", label: "Ingeniería en Sistemas de Información" },
] as const;

export const ANIOS = [
  { value: "1", label: "1.º año" },
  { value: "2", label: "2.º año" },
  { value: "3", label: "3.º año" },
  { value: "4", label: "4.º año" },
  { value: "5", label: "5.º año" },
  { value: "completo", label: "Cursado completo / finalizando la carrera" },
] as const;

export const ESTADOS = [
  { value: "interesado", label: "Interesado" },
  { value: "contactado", label: "Contactado" },
  { value: "preinscripto", label: "Preinscripto" },
  { value: "confirmado", label: "Confirmado" },
  { value: "desistio", label: "Desistió" },
] as const;

export type Carrera = (typeof CARRERAS)[number]["value"];
export type Anio = (typeof ANIOS)[number]["value"];
export type Estado = (typeof ESTADOS)[number]["value"];

export function labelDe<T extends { value: string; label: string }>(lista: readonly T[], value: string) {
  return lista.find((o) => o.value === value)?.label ?? value;
}
