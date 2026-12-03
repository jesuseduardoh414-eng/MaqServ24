import type { MetadataRoute } from 'next';
import { COTIZADORES_SITIO } from '@maqserv/config';
import { getBlogs, getProducts, getSectors } from '@/lib/api';
import { SITE_URL, esRutaPrivada } from '@/lib/seo';
import { LANDINGS } from '@/lib/landings';
import { CALCULADORAS_SITIO } from '@/lib/calculadoras';

type Entrada = MetadataRoute.Sitemap[number];
type Frecuencia = NonNullable<Entrada['changeFrequency']>;

/** Rutas fijas públicas. Lo privado NO va aquí (ver RUTAS_PRIVADAS en lib/seo.ts). */
const FIJAS: Array<[ruta: string, freq: Frecuencia, prio: number]> = [
  ['/', 'daily', 1],
  ['/servicios', 'daily', 0.9],
  ['/categorias', 'weekly', 0.7],
  ['/cotizador', 'monthly', 0.8],
  // Un cotizador por categoría (2026-11-02).
  ...COTIZADORES_SITIO.map((c): [string, Frecuencia, number] => [`/cotizador/${c.clave}`, 'monthly', 0.8]),
  // Páginas de aterrizaje por servicio (lib/landings.ts).
  ...LANDINGS.map((l): [string, Frecuencia, number] => [l.ruta, 'monthly', 0.9]),
  // Calculadoras interactivas (2026-12-03).
  ['/calculadoras', 'monthly', 0.7],
  ...CALCULADORAS_SITIO.map((c): [string, Frecuencia, number] => [c.ruta, 'monthly', 0.7]),
  ['/quienes-somos', 'monthly', 0.6],
  ['/contacto', 'monthly', 0.6],
  ['/preguntas-frecuentes', 'weekly', 0.6],
  ['/proveedores', 'monthly', 0.6],
  ['/blog', 'weekly', 0.7],
  ['/privacidad', 'yearly', 0.2],
  ['/terminos', 'yearly', 0.2],
];

/**
 * /sitemap.xml: rutas fijas + contenido de la base (artículos, sectores,
 * productos). Se regenera solo (ISR del layout) y coincide con robots.txt:
 * nada de lo que robots prohíbe entra aquí.
 *
 * Cada bloque dinámico va en su propio try: si la API no responde, sale lo
 * que se haya juntado y el build NO falla. Antes, una excepción aquí tumbaba
 * el despliegue completo cuando la API dormía durante la compilación.
 *
 * Las listas filtradas (`/servicios?categoria=…`) ya no van: son la misma
 * página con parámetros y su canonical apunta a /servicios.
 *
 * /productos ya no entra (2026-10-08): sin venta en línea solo redirige a
 * /servicios, y una URL que redirige no va en el sitemap.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = FIJAS.filter(([ruta]) => !esRutaPrivada(ruta)).map(([ruta, changeFrequency, priority]) => ({
    url: `${SITE_URL}${ruta === '/' ? '' : ruta}`,
    changeFrequency,
    priority,
  }));

  // Artículos del blog (la API da hasta 50; getBlogs recorta lo que se pida).
  try {
    for (const b of await getBlogs(60)) {
      entries.push({ url: `${SITE_URL}/blog/${b.slug}`, changeFrequency: 'monthly', priority: 0.6, ...(b.date ? { lastModified: b.date } : {}) });
    }
  } catch (err) {
    console.warn('[sitemap] sin artículos del blog:', err);
  }

  // Sectores estratégicos.
  try {
    for (const s of await getSectors()) {
      entries.push({ url: `${SITE_URL}/sectores/${s.slug}`, changeFrequency: 'monthly', priority: 0.5 });
    }
  } catch (err) {
    console.warn('[sitemap] sin sectores:', err);
  }

  // Todas las fichas (recorriendo la paginación de la API). Viven bajo
  // /servicios sea cual sea su tipo: /productos/<slug> solo redirige.
  try {
    let page = 1;
    let pages = 1;
    do {
      const res = await getProducts({ page });
      pages = res.pages;
      for (const p of res.items) {
        entries.push({ url: `${SITE_URL}/servicios/${p.slug}`, changeFrequency: 'weekly', priority: 0.8 });
      }
      page++;
    } while (page <= pages);
  } catch (err) {
    console.warn('[sitemap] sin productos:', err);
  }

  return entries;
}
