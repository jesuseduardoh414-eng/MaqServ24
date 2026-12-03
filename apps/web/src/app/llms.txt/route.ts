import { NextResponse } from 'next/server';
import { COTIZADORES_SITIO } from '@maqserv/config';
import { getBlogs, getSectors } from '@/lib/api';
import { getTheme, t } from '@/lib/theme';
import { SITE_URL } from '@/lib/seo';
import { LANDINGS } from '@/lib/landings';
import { CALCULADORAS_MENU, CALCULADORAS_SITIO } from '@/lib/calculadoras';

/**
 * /llms.txt: resumen del sitio en Markdown para asistentes y buscadores con
 * IA (misma idea que robots.txt, pero para modelos de lenguaje). Solo enlaza
 * páginas públicas; lo dinámico (artículos, sectores) sale de la API y, si no
 * responde, se publica igual con las rutas fijas.
 */
export const revalidate = 3600;

export async function GET() {
  const theme = await getTheme();
  const sitio = t(theme, 'site.name');
  const [blogs, sectores] = await Promise.all([getBlogs(60).catch(() => []), getSectors().catch(() => [])]);

  const lineas = [
    `# ${sitio}`,
    '',
    `> ${t(theme, 'seo.home.description')}`,
    '',
    `${sitio} es una plataforma en línea para coordinar obra en México: renta de maquinaria pesada con operador, triturados (arena, grava, base hidráulica y CNC), transporte y servicios de obra (agua en pipas y acarreos en volteo), materiales para construcción (block de 6") y soluciones asfálticas (riego de impregnación y carpeta asfáltica). Cada servicio lo presta un proveedor de la red; la plataforma cotiza, coordina y da seguimiento. Idioma: español (es-MX).`,
    '',
    '## Servicios',
    '',
    ...LANDINGS.map((l) => `- [${l.nombre}](${SITE_URL}${l.ruta}): ${t(theme, `seo.landing.${l.clave}.description`)}`),
    '',
    '## Páginas principales',
    '',
    `- [Inicio](${SITE_URL}/): ${t(theme, 'seo.home.description')}`,
    `- [Catálogo de servicios](${SITE_URL}/servicios): ${t(theme, 'seo.services.description')}`,
    `- [Categorías](${SITE_URL}/categorias): ${t(theme, 'seo.categories.description')}`,
    `- [Cotizador en línea](${SITE_URL}/cotizador): ${t(theme, 'seo.quoter.description')}`,
    // Un cotizador por categoría (2026-11-02).
    ...COTIZADORES_SITIO.map((c) => `- [Cotizador de ${c.titulo.toLowerCase()}](${SITE_URL}/cotizador/${c.clave}): ${c.resumen}.`),
    // Calculadoras interactivas (2026-12-03).
    `- [${CALCULADORAS_MENU}](${SITE_URL}/calculadoras): calculadoras gratuitas para estimar los materiales de una obra.`,
    ...CALCULADORAS_SITIO.map((c) => `- [${c.nombre}](${SITE_URL}${c.ruta}): ${c.resumen}`),
    `- [Quiénes somos](${SITE_URL}/quienes-somos): ${t(theme, 'seo.about.description')}`,
    `- [Contacto](${SITE_URL}/contacto): ${t(theme, 'seo.contact.description')}`,
    `- [Blog](${SITE_URL}/blog): ${t(theme, 'seo.blog.description')}`,
    '',
    '## Legales',
    '',
    `- [Aviso de privacidad](${SITE_URL}/privacidad)`,
    `- [Términos y condiciones](${SITE_URL}/terminos)`,
  ];

  if (sectores.length > 0) {
    lineas.push('', '## Sectores que atendemos', '');
    for (const s of sectores) lineas.push(`- [${s.title}](${SITE_URL}/sectores/${s.slug})`);
  }
  if (blogs.length > 0) {
    lineas.push('', '## Artículos del blog', '');
    for (const b of blogs) lineas.push(`- [${b.title}](${SITE_URL}/blog/${b.slug})${b.excerpt ? `: ${b.excerpt.replace(/\s+/g, ' ').trim().slice(0, 160)}` : ''}`);
  }
  lineas.push('', '## Otros recursos', '', `- [Sitemap](${SITE_URL}/sitemap.xml)`, `- [robots.txt](${SITE_URL}/robots.txt)`, '');

  return new NextResponse(lineas.join('\n'), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
