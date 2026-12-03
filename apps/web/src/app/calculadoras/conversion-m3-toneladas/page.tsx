import type { Metadata } from 'next';
import { defaultTheme } from '@maqserv/config';
import { migas, paginaSeo } from '@/lib/seo';
import { getTheme, t } from '@/lib/theme';
import { CALCULADORAS_MENU } from '@/lib/calculadoras';
import { SiteHeader, SiteFooter } from '@/components/SiteHeader';
import { JsonLd } from '@/components/JsonLd';
import { ConversorMateriales } from './ConversorMateriales';

const RUTA = '/calculadoras/conversion-m3-toneladas';

export async function generateMetadata(): Promise<Metadata> {
  const theme = await getTheme();
  return paginaSeo(theme, {
    ruta: RUTA,
    titulo: 'Calculadora de m³ a toneladas',
    descripcion: `Convierte metros cúbicos a toneladas, y toneladas a metros cúbicos, de triturados y carpeta asfáltica con los factores de ${t(theme, 'site.name')}.`,
  });
}

/** Calculadora de conversión m³ ↔ toneladas, la primera de «Calculadoras interactivas» (2026-12-03). */
export default async function ConversionM3Toneladas() {
  const theme = await getTheme();
  // El WhatsApp de Diseño → Contacto (el mismo del resto del sitio); sin él, el teléfono.
  const contacto = theme.tokens.contact ?? defaultTheme.tokens.contact;
  const whatsapp = contacto.whatsapp || contacto.phone || null;

  return (
    <>
      <SiteHeader theme={theme} />
      <main className="ms-page">
        <div className="ms-wrap">
          <ConversorMateriales whatsapp={whatsapp} marca={t(theme, 'site.name')} />
        </div>
      </main>
      <SiteFooter theme={theme} />
      <JsonLd
        data={migas([
          { nombre: t(theme, 'nav.home'), ruta: '/' },
          { nombre: CALCULADORAS_MENU, ruta: '/calculadoras' },
          { nombre: 'Conversión m³ / toneladas' },
        ])}
      />
    </>
  );
}
