import type { Metadata } from 'next';
import Link from '@/components/Enlace';
import { migas, paginaSeo } from '@/lib/seo';
import { getTheme, t } from '@/lib/theme';
import { CALCULADORAS_MENU, CALCULADORAS_SITIO } from '@/lib/calculadoras';
import { SiteHeader, SiteFooter } from '@/components/SiteHeader';
import { JsonLd } from '@/components/JsonLd';
import { Icon } from '@/components/Icon';

export async function generateMetadata(): Promise<Metadata> {
  const theme = await getTheme();
  return paginaSeo(theme, {
    ruta: '/calculadoras',
    titulo: CALCULADORAS_MENU,
    descripcion: `Calculadoras gratuitas de ${t(theme, 'site.name')} para estimar los materiales de tu obra: conversión de metros cúbicos a toneladas de triturados y carpeta asfáltica.`,
  });
}

/**
 * Portada de «Calculadoras interactivas» (2026-12-03). Es a donde lleva el
 * clic en la pestaña del menú; enlista las calculadoras de lib/calculadoras.ts
 * con el mismo dibujo que la portada del cotizador.
 */
export default async function Calculadoras() {
  const theme = await getTheme();

  return (
    <>
      <SiteHeader theme={theme} />
      <main className="ms-page">
        <style>{`
          .clc-wrap{ padding-top:0; }
          .clc-wrap .ms-hero + .ms-section{ margin-top:0; }
          .clc-cards{ display:grid; grid-template-columns:repeat(auto-fit, minmax(min(300px, 100%), 1fr)); gap:16px; margin-top:20px; }
          .clc-card{ display:grid; align-content:start; }
          .clc-card .ms-ico{ margin-bottom:18px; }
          .clc-card-t{ font-size:19px; }
          .clc-card p{ margin:8px 0 0; font-size:14.5px; line-height:1.6; color:var(--color-text-muted); }
          .clc-card .ms-link{ margin-top:18px; }
        `}</style>
        <div className="ms-wrap clc-wrap">
          <header className="ms-hero">
            <p className="ms-kicker">{CALCULADORAS_MENU}</p>
            <h1 className="ms-hero-title">Calcula el material de tu obra</h1>
            <p className="ms-hero-desc">
              Herramientas rápidas para saber cuánto material necesitas antes de pedirlo. Son estimaciones;
              el precio exacto te lo damos al cotizar.
            </p>
          </header>

          <section className="ms-section">
            <h2 className="ms-h2">Elige una calculadora</h2>
            <div className="clc-cards">
              {CALCULADORAS_SITIO.map((c) => (
                <Link key={c.ruta} href={c.ruta} className="ms-panel clc-card">
                  <span className="ms-ico ms-ico-lg" aria-hidden><Icon name="weight" size={24} /></span>
                  <h3 className="ms-h2 clc-card-t">{c.nombre}</h3>
                  <p>{c.resumen}</p>
                  <span className="ms-link">Abrir calculadora<Icon name="arrowRight" size={16} /></span>
                </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter theme={theme} />
      <JsonLd data={migas([{ nombre: t(theme, 'nav.home'), ruta: '/' }, { nombre: CALCULADORAS_MENU }])} />
    </>
  );
}
