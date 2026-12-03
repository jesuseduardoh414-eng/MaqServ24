/**
 * CALCULADORAS INTERACTIVAS DEL SITIO (2026-12-03).
 *
 * Pedido de dirección: «vamos a crear una pestaña más que se llame
 * Calculadoras interactivas y que tenga acceso a varias calculadoras;
 * empezamos con la de conversión m³/ton – ton/m³». Mandaron la calculadora
 * hecha (un HTML suelto) y aquí vive con el encabezado y el pie del sitio.
 *
 * Esta lista es la fuente única: alimenta el menú (escritorio y celular), la
 * portada /calculadoras, el sitemap y llms.txt. Para sumar una calculadora se
 * agrega aquí su renglón y su página bajo app/calculadoras/.
 *
 * Las del enlace de los cotizadores (pavimento y m³ ↔ toneladas, 2026-11-09)
 * siguen allá y no cambian; comparten los factores (packages/ui calculos.ts).
 */

export interface CalculadoraDelSitio {
  ruta: string;
  nombre: string;
  /** Una línea: lo que hace. Sale en el submenú y en la tarjeta de la portada. */
  resumen: string;
}

/** El nombre de la pestaña, tal como lo pidieron. */
export const CALCULADORAS_MENU = 'Calculadoras interactivas';

export const CALCULADORAS_SITIO: readonly CalculadoraDelSitio[] = [
  {
    ruta: '/calculadoras/conversion-m3-toneladas',
    nombre: 'Conversión m³ / toneladas',
    resumen: 'Triturados y carpeta asfáltica: de metros cúbicos a toneladas y de toneladas a metros cúbicos.',
  },
];
