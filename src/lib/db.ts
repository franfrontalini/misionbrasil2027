import "server-only";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { Estado } from "./config";
import type { InteresadoInput } from "./validation";

export type Interesado = {
  id: string;
  nombre: string;
  apellido: string;
  email: string;
  legajo: string;
  telefono: string;
  carrera: string;
  anio_cursada: string;
  consentimiento_datos: boolean;
  fecha_consentimiento: string;
  fecha_registro: string;
  fecha_actualizacion: string;
  estado: Estado;
};

export type ResultadoRegistro = "creado" | "actualizado" | "conflicto";

export class DbNoConfigurada extends Error {}

// ── Google Sheets vía Apps Script (producción) ────────────────────────────────
// El script (apps-script/Code.gs) se publica como aplicación web. Solo este servidor lo llama,
// con una clave secreta que nunca llega al navegador. La hoja queda compartida únicamente con
// el equipo organizador.

function appsScript() {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_SECRET;
  if (!url || !secret) return null;
  return { url, secret };
}

async function llamar<T>(accion: string, extra: Record<string, unknown> = {}): Promise<T> {
  const cfg = appsScript()!;
  const res = await fetch(cfg.url, {
    method: "POST",
    // text/plain evita el preflight y Apps Script lo lee igual desde e.postData.contents.
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ secret: cfg.secret, accion, ...extra }),
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  const texto = await res.text();
  let json: { ok?: boolean; error?: string; campo?: string } & T;
  try {
    json = JSON.parse(texto);
  } catch {
    throw new Error(`Apps Script respondió algo que no es JSON (HTTP ${res.status}). ¿Está publicado con acceso "Cualquier persona"?`);
  }
  if (!json.ok) throw new Error(`Apps Script: ${json.error ?? "error desconocido"}${json.campo ? ` (campo: ${json.campo})` : ""}`);
  return json;
}

// Diagnóstico para el panel: dice por qué falla la conexión con la hoja, sin escribir filas.
// Envía un registro con el consentimiento en false: el script lo rechaza siempre, pero el campo
// que señala revela si la versión publicada es la actual (acepta las ocho carreras) o una anterior.
export async function diagnosticoHoja(): Promise<string | null> {
  if (!appsScript()) {
    return localPermitido()
      ? null
      : "Faltan APPS_SCRIPT_URL o APPS_SCRIPT_SECRET en Vercel (Settings → Environment Variables, entorno Production). Después de cargarlas hay que hacer Redeploy.";
  }
  const prueba = {
    nombre: "Diagnóstico",
    apellido: "Diagnóstico",
    email: "diagnostico@example.com",
    legajo: "DIAG",
    telefono: "0000000000",
    carrera: "sistemas",
    anio_cursada: "1",
    consentimiento_datos: false,
  };
  try {
    await llamar("registrar", { datos: prueba });
    return null;
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    if (m.includes("no_autorizado"))
      return "El script rechaza la clave: APPS_SCRIPT_SECRET en Vercel no coincide con la clave SECRET guardada en el script (Configuración del proyecto → Propiedades del script).";
    if (m.includes("falta_configurar")) return "La hoja \"Interesados\" no existe: ejecutá la función configurar() desde el editor de Apps Script.";
    if (m.includes("no es JSON")) return m;
    if (m.includes("invalido")) return null; // el script respondió con un error de validación: conexión y clave correctas
    return `Error al conectar con el script: ${m}`;
  }
}

async function versionDelScript(): Promise<"actual" | "anterior" | "desconocida"> {
  const cfg = appsScript();
  if (!cfg) return "desconocida";
  const res = await fetch(cfg.url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      secret: cfg.secret,
      accion: "registrar",
      datos: { nombre: "D", apellido: "D", email: "diagnostico@example.com", legajo: "DIAG", telefono: "0000000000", carrera: "sistemas", anio_cursada: "1", consentimiento_datos: false },
    }),
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  const json = await res?.json().catch(() => null);
  if (json?.campo === "consentimiento_datos") return "actual";
  if (json?.campo === "carrera" || json?.campo === "interes_beca") return "anterior";
  return "desconocida";
}

export async function estadoConexion(): Promise<string | null> {
  const problema = await diagnosticoHoja();
  if (problema) return problema;
  if ((await versionDelScript()) === "anterior")
    return "El script publicado es una versión anterior: no acepta las carreras nuevas ni el formulario sin becas. En Apps Script: Implementar → Gestionar implementaciones → ✏️ → Versión: Nueva versión → Implementar. Si en lugar de eso creaste una implementación nueva, la URL cambió: copiala en APPS_SCRIPT_URL de Vercel y hacé Redeploy.";
  return null;
}

// ── Archivo local (solo desarrollo) ────────────────────────────────────────────
// Permite probar la landing sin la hoja. En producción nunca se usa.

const ARCHIVO_LOCAL = path.join(process.cwd(), ".data", "interesados.json");

function localPermitido() {
  return process.env.NODE_ENV !== "production";
}

async function leerLocal(): Promise<Interesado[]> {
  try {
    return JSON.parse(await fs.readFile(ARCHIVO_LOCAL, "utf8"));
  } catch {
    return [];
  }
}

async function escribirLocal(filas: Interesado[]) {
  await fs.mkdir(path.dirname(ARCHIVO_LOCAL), { recursive: true });
  await fs.writeFile(ARCHIVO_LOCAL, JSON.stringify(filas, null, 2));
}

function backend() {
  if (appsScript()) return "sheets" as const;
  if (localPermitido()) return "local" as const;
  throw new DbNoConfigurada("Faltan APPS_SCRIPT_URL y APPS_SCRIPT_SECRET.");
}

export function modoBaseDeDatos() {
  return appsScript() ? "sheets" : localPermitido() ? "local" : "sin-configurar";
}

// ── Operaciones ────────────────────────────────────────────────────────────────

export async function registrarInteresado(d: InteresadoInput): Promise<ResultadoRegistro> {
  if (backend() === "sheets") {
    const r = await llamar<{ resultado: ResultadoRegistro }>("registrar", { datos: d });
    return r.resultado;
  }

  const filas = await leerLocal();
  const porEmail = filas.find((f) => f.email.toLowerCase() === d.email.toLowerCase());
  const porLegajo = filas.find((f) => f.legajo.toUpperCase() === d.legajo.toUpperCase());
  if (porEmail && porLegajo && porEmail.id !== porLegajo.id) return "conflicto";

  const ahora = new Date().toISOString();
  const existente = porEmail ?? porLegajo;
  if (existente) {
    Object.assign(existente, d, { fecha_consentimiento: ahora, fecha_actualizacion: ahora });
    await escribirLocal(filas);
    return "actualizado";
  }
  filas.push({
    id: randomUUID(),
    ...d,
    fecha_consentimiento: ahora,
    fecha_registro: ahora,
    fecha_actualizacion: ahora,
    estado: "interesado",
  });
  await escribirLocal(filas);
  return "creado";
}

export async function listarInteresados(): Promise<Interesado[]> {
  const filas =
    backend() === "sheets" ? (await llamar<{ filas: Interesado[] }>("listar")).filas : await leerLocal();
  return filas.sort((a, b) => b.fecha_registro.localeCompare(a.fecha_registro));
}

export async function actualizarEstado(id: string, estado: Estado) {
  if (backend() === "sheets") {
    try {
      await llamar("actualizarEstado", { id, estado });
      return true;
    } catch (e) {
      if (e instanceof Error && e.message.includes("no_encontrado")) return false;
      throw e;
    }
  }
  const filas = await leerLocal();
  const fila = filas.find((f) => f.id === id);
  if (!fila) return false;
  fila.estado = estado;
  fila.fecha_actualizacion = new Date().toISOString();
  await escribirLocal(filas);
  return true;
}
