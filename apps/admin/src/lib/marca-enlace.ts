import type { EmpresaCotizador, Tabuladores } from '@maqserv/config';

/**
 * EL ENLACE DE LOS COTIZADORES ES DE GRUPO PUCSA (2026-12-08).
 *
 * Pedido de dirección: «el cotizador de maqser24, convertir a Grupo PUCSA.
 * Todo igual, solo cambiar logotipo y donde diga MAQSER poner Grupo PUCSA.
 * Así no habemos 2: PUCSA Triturados y PUCSA Maquinaria».
 *
 * Aplica SOLO al enlace (/cotizar/<llave>/…): su encabezado, el documento que
 * se manda por WhatsApp o se descarga, las calculadoras y el ícono para
 * instalarlo. El sitio y el panel siguen siendo MAQSER24, y Tarifas ›
 * Documento no cambia: aquí se sustituye la marca al abrir el enlace, que no
 * guarda nada (todo se queda en el PDF).
 *
 * Los datos de contacto que llevan «maqser» (el correo y la página) no se
 * imprimen en el documento de PUCSA; el teléfono y los datos para el pago
 * (ya son de PUCSA Maquinaria) siguen igual.
 */
export const MARCA_ENLACE = {
  nombre: 'Grupo PUCSA',
  /** Sobre fondo blanco, para el documento y el PDF. La plata va un poco más oscura que en el original para que se lea. */
  logo: '/marca/grupo-pucsa.png',
  /**
   * El encabezado, sin fondo blanco: va directo sobre el fondo oscuro, con el
   * azul aclarado para que se lea sobre negro (el azul original casi no se ve).
   */
  logoEncabezado: '/marca/grupo-pucsa-fondo-oscuro.png',
  /** El mismo sin fondo para el modo claro: azul original y plata un poco más oscura. */
  logoEncabezadoClaro: '/marca/grupo-pucsa-fondo-claro.png',
} as const;

/** «MAQSER24» como nombre en un texto, no dentro de un correo o una dirección web. */
const NOMBRE_MAQSER = /(?<![\w@./-])MAQSER ?24(?![\w@-]|\.\w)/g;
const DICE_MAQSER = /maqser/i;

/** Un texto con «MAQSER24» → «Grupo PUCSA». */
export function conNombrePucsa(texto: string): string {
  return texto.replace(NOMBRE_MAQSER, MARCA_ENLACE.nombre);
}

/** Recorre lo que haya (objetos, listas) y cambia el nombre en cada texto. */
function cambiarTextos<T>(valor: T): T {
  if (typeof valor === 'string') return conNombrePucsa(valor) as T;
  if (Array.isArray(valor)) return valor.map(cambiarTextos) as T;
  if (valor && typeof valor === 'object') {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, cambiarTextos(v)])) as T;
  }
  return valor;
}

/** Los datos de la empresa del documento con la marca del enlace. */
function empresaPucsa(e: EmpresaCotizador): EmpresaCotizador {
  const sinMaqser = (v: string) => (DICE_MAQSER.test(v) ? '' : v);
  return {
    ...e,
    nombre: MARCA_ENLACE.nombre,
    rfc: sinMaqser(e.rfc),
    direccion: sinMaqser(e.direccion),
    telefono: sinMaqser(e.telefono),
    correo: sinMaqser(e.correo),
    web: sinMaqser(e.web),
  };
}

/**
 * Los tabuladores como los ve el enlace: la empresa del documento es Grupo
 * PUCSA y los textos (condiciones, notas) dicen Grupo PUCSA donde decían
 * MAQSER24. Las fotos y direcciones web no se tocan: el cambio solo toma el
 * nombre suelto, nunca un «…maqser24.com».
 */
export function tabuladoresDelEnlace(t: Tabuladores): Tabuladores {
  const maquinaria = t.maquinaria ? cambiarTextos({ ...t.maquinaria, empresa: empresaPucsa(t.maquinaria.empresa) }) : null;
  const triturados = t.triturados ? cambiarTextos({ ...t.triturados, empresa: empresaPucsa(t.triturados.empresa) }) : null;
  return { maquinaria, triturados };
}
