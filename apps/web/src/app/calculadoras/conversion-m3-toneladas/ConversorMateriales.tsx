'use client';

import { useId, useRef, useState, type FormEvent } from 'react';
// Ruta directa al archivo de las cuentas: el índice de @maqserv/ui arrastra
// el cotizador entero (PDF incluido) y aquí solo hacen falta dos funciones.
import { convertir, type MaterialConversion } from '@maqserv/ui/src/calculadoras/calculos';
import { Icon } from '@/components/Icon';
import { whatsappHref } from '@/lib/telefono';

/**
 * CALCULADORA DE CONVERSIÓN DE MATERIALES (2026-12-03).
 *
 * La que mandó dirección como HTML suelto, ya dentro del sitio: los mismos
 * textos, el mismo orden y las mismas cuentas, con los colores del sitio para
 * que se vea bien en modo claro y oscuro. Lo único nuevo: el mensaje de
 * WhatsApp lleva lo calculado, así quien atiende ya sabe cuánto material es.
 *
 * Los factores son los de las calculadoras del enlace (packages/ui
 * calculos.ts): triturados × 1.65; carpeta asfáltica × 1.3 × 1.80.
 * Son estimaciones por volumen, sin precio.
 */

const MATERIALES: Record<MaterialConversion, { nombre: string; enTexto: string; formula: string; aTon: string; aM3: string }> = {
  triturados: {
    nombre: 'Triturados',
    enTexto: 'triturado',
    formula: '1.65',
    aTon: 'cada m³ de triturado se multiplica por 1.65.',
    aM3: 'las toneladas se dividen entre 1.65.',
  },
  carpeta: {
    nombre: 'Carpeta asfáltica',
    enTexto: 'carpeta asfáltica',
    formula: '(1.3 × 1.80)',
    aTon: 'cada m³ se multiplica por 1.3 y después por 1.80.',
    aM3: 'las toneladas se dividen entre 1.3 y después entre 1.80.',
  },
};

const ORDEN: MaterialConversion[] = ['triturados', 'carpeta'];

/** 1,234.5678 — hasta `digitos` decimales, sin ceros de relleno. */
const cifra = (n: number, digitos = 4) => new Intl.NumberFormat('es-MX', { maximumFractionDigits: digitos }).format(n);

/** Solo dígitos y un punto decimal; la coma cuenta como punto. «41,25» → «41.25», «abc» → «». */
function soloCifra(valor: string): string {
  const limpio = valor.replace(/,/g, '.').replace(/[^\d.]/g, '');
  const punto = limpio.indexOf('.');
  return punto < 0 ? limpio : limpio.slice(0, punto + 1) + limpio.slice(punto + 1).replace(/\./g, '');
}

interface Resultado { material: MaterialConversion; aToneladas: boolean; entrada: number; valor: number }

export function ConversorMateriales({ whatsapp, marca }: { whatsapp: string | null; marca: string }) {
  const [material, setMaterial] = useState<MaterialConversion>('triturados');
  const [aToneladas, setAToneladas] = useState(true);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const id = useId();

  const m = MATERIALES[material];

  // Cambiar de material o de sentido empieza de cero, como en la original:
  // un resultado viejo junto a un título nuevo se lee como si fuera de este.
  function reiniciar() {
    setTexto('');
    setError('');
    setResultado(null);
  }

  function calcular(e: FormEvent) {
    e.preventDefault();
    const crudo = texto.trim().replace(',', '.');
    const n = Number(crudo);
    if (!crudo || !Number.isFinite(n) || n <= 0) {
      setError('Ingresa un número mayor que cero; puedes usar punto o coma decimal.');
      setResultado(null);
      campo.current?.focus();
      return;
    }
    setError('');
    setResultado({ material, aToneladas, entrada: n, valor: convertir(material, aToneladas, n) });
  }

  const ecuacion = resultado
    ? resultado.aToneladas
      ? `${cifra(resultado.entrada)} m³ × ${MATERIALES[resultado.material].formula} = ${cifra(resultado.valor)} ton`
      : `${cifra(resultado.entrada)} ton ÷ ${MATERIALES[resultado.material].formula} = ${cifra(resultado.valor)} m³`
    : '';

  // El mensaje lleva lo calculado; sin cálculo, el saludo de siempre.
  const mensaje = resultado
    ? `Hola, quiero cotizar material con ${marca}: ${MATERIALES[resultado.material].nombre}, ${
        resultado.aToneladas
          ? `${cifra(resultado.entrada, 2)} m³ (aprox. ${cifra(resultado.valor, 2)} ton)`
          : `${cifra(resultado.entrada, 2)} ton (aprox. ${cifra(resultado.valor, 2)} m³)`
      }.`
    : `Hola, quiero cotizar material con ${marca}`;

  return (
    <div className="cvm">
      <style>{CSS}</style>

      <header className="cvm-titulo">
        <p className="ms-kicker">Calculadora de conversión de materiales</p>
        <h1>
          <span>{aToneladas ? 'De metros cúbicos' : 'De toneladas'}</span>
          <br />a <span>{aToneladas ? 'toneladas.' : 'metros cúbicos.'}</span>
        </h1>
        <p>Convierte el volumen de tus materiales a toneladas y consulta el cálculo con el factor correspondiente.</p>
      </header>

      <section className="cvm-card" aria-label="Conversor de materiales">
        <div className="cvm-tabs" role="tablist" aria-label="Tipo de material">
          {ORDEN.map((clave) => (
            <button
              key={clave}
              type="button"
              role="tab"
              aria-selected={material === clave}
              className={material === clave ? 'activo' : undefined}
              onClick={() => { setMaterial(clave); reiniciar(); }}
            >
              {MATERIALES[clave].nombre}
            </button>
          ))}
        </div>

        <div className="cvm-fila">
          <div>
            <h2>{m.nombre}</h2>
            <p>{aToneladas ? 'Conversión de volumen a toneladas' : 'Conversión de toneladas a volumen'}</p>
          </div>
          <button type="button" className="cvm-invertir" onClick={() => { setAToneladas((v) => !v); reiniciar(); }}>
            <Icon name="swap" size={15} />
            <span>Invertir conversión</span>
          </button>
        </div>

        <form onSubmit={calcular} noValidate>
          <label className="cvm-label" htmlFor={`${id}-cantidad`}>{aToneladas ? '¿Cuántos m³?' : '¿Cuántas toneladas?'}</label>
          <div className="cvm-campo">
            <input
              ref={campo}
              id={`${id}-cantidad`}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder={aToneladas ? 'Ingresa el volumen' : 'Ingresa las toneladas'}
              aria-describedby={`${id}-ayuda ${id}-error`}
              aria-invalid={error ? true : undefined}
              // Filtro propio: el general del sitio (FiltroDeCampos) borra la
              // coma de los campos decimales y «41,25» se volvía 4125. Aquí la
              // coma es decimal, como dice el aviso: se cambia por punto al
              // teclear, así se ve qué número se va a calcular.
              data-campo="libre"
              value={texto}
              onChange={(e) => { setTexto(soloCifra(e.target.value)); if (error) setError(''); }}
            />
            <span className="cvm-unidad">{aToneladas ? 'm³' : 'ton'}</span>
          </div>
          <p className="cvm-ayuda" id={`${id}-ayuda`}>
            {aToneladas ? `Ingresa el volumen de ${m.enTexto} que necesitas.` : 'Ingresa las toneladas que necesitas convertir.'}
          </p>
          <p className="cvm-ayuda cvm-error" id={`${id}-error`} role="status" aria-live="polite" hidden={!error}>{error}</p>
          <button className="cvm-calcular" type="submit">{aToneladas ? 'Calcular toneladas' : 'Calcular metros cúbicos'}</button>
        </form>

        <div className="cvm-resultado" aria-live="polite" hidden={!resultado}>
          {resultado ? (
            <>
              <small>Resultado estimado</small>
              <strong>{cifra(resultado.valor, 2)} {resultado.aToneladas ? 'ton' : 'm³'}</strong>
              <small className="cvm-ecuacion">{ecuacion}</small>
            </>
          ) : null}
        </div>

        <p className="cvm-factor"><b>Factor de conversión:</b> {aToneladas ? m.aTon : m.aM3}</p>
      </section>

      <section className="cvm-contacto">
        <div>
          <strong>Conectamos la capacidad que mueve la construcción.</strong>
          <span>Solicita tu cotización de materiales con {marca}.</span>
        </div>
        {whatsapp ? (
          <a className="cvm-whatsapp" href={whatsappHref(whatsapp, mensaje)} target="_blank" rel="noopener noreferrer">
            Cotizar por WhatsApp ↗
          </a>
        ) : null}
      </section>

      <p className="cvm-pie">Estimación de conversión <b>{marca}</b> · Cálculo rápido</p>
    </div>
  );
}

/*
 * Mismo dibujo que la original (tarjeta con pestañas, campo grande, resultado
 * en verde, franja de contacto), pero con los colores del sitio en lugar de
 * los fijos: así funciona en modo claro y sigue al tema si se cambia el azul.
 */
const CSS = `
.cvm{ max-width:760px; margin:0 auto; }
.cvm-titulo{ text-align:center; margin:8px 0 26px; }
.cvm-titulo .ms-kicker{ margin-bottom:10px; font-size:12px; letter-spacing:.15em; }
.cvm-titulo h1{ margin:0 0 13px; font-family:var(--font-display); font-size:clamp(29px, 6vw, 46px); font-weight:700; letter-spacing:-.04em; line-height:1.08; }
.cvm-titulo h1 span{ color:var(--color-primary); }
.cvm-titulo p{ max-width:550px; margin:0 auto; color:var(--color-text-muted); font-size:16px; line-height:1.55; }

.cvm-card{ border:1px solid var(--color-border); border-radius:20px; padding:clamp(18px, 5vw, 32px);
  background:linear-gradient(160deg, color-mix(in srgb, var(--color-primary) 9%, var(--color-surface)), var(--color-surface) 70%);
  box-shadow:0 24px 70px -30px rgba(0,0,0,.55); }

.cvm-tabs{ display:grid; grid-template-columns:1fr 1fr; gap:8px; padding:5px; margin-bottom:20px; border-radius:14px;
  background:var(--color-bg); border:1px solid var(--color-border); }
.cvm-tabs button{ background:transparent; color:var(--color-text-muted); border:0; border-radius:10px; padding:12px 8px;
  font:inherit; font-weight:700; font-size:14px; cursor:pointer; transition:background .18s ease, color .18s ease; }
.cvm-tabs button:hover{ color:var(--color-text); }
.cvm-tabs button.activo{ background:color-mix(in srgb, var(--color-primary) 22%, var(--color-surface)); color:var(--color-text);
  box-shadow:inset 0 0 0 1px color-mix(in srgb, var(--color-primary) 55%, transparent); }

.cvm-fila{ display:flex; align-items:center; justify-content:space-between; gap:14px; margin:0 0 16px; }
.cvm-fila h2{ margin:0; font-family:var(--font-display); font-size:20px; font-weight:700; }
.cvm-fila p{ margin:3px 0 0; font-size:13px; color:var(--color-text-muted); }
.cvm-invertir{ display:inline-flex; align-items:center; gap:7px; white-space:nowrap; cursor:pointer;
  border:1px solid var(--color-border); background:color-mix(in srgb, var(--color-primary) 7%, var(--color-surface)); color:var(--color-text);
  border-radius:11px; padding:9px 12px; font:inherit; font-size:13px; font-weight:700; transition:border-color .18s ease; }
.cvm-invertir:hover{ border-color:color-mix(in srgb, var(--color-primary) 60%, var(--color-border)); }

.cvm-label{ display:block; margin:18px 0 8px; font-size:14px; font-weight:700; color:var(--color-text); }
.cvm-campo{ display:flex; align-items:center; gap:10px; padding:0 15px; border-radius:13px; background:var(--color-bg);
  border:1px solid color-mix(in srgb, var(--color-text) 18%, var(--color-border)); transition:border-color .18s ease, box-shadow .18s ease; }
.cvm-campo:focus-within{ border-color:var(--color-primary); box-shadow:0 0 0 3px color-mix(in srgb, var(--color-primary) 22%, transparent); }
.cvm-campo input{ width:100%; min-width:0; background:transparent; border:0; outline:0; color:var(--color-text); font:inherit; font-size:22px; padding:15px 0; }
.cvm-campo input::placeholder{ color:color-mix(in srgb, var(--color-text-muted) 75%, transparent); }
.cvm-unidad{ color:var(--color-text-muted); font-weight:700; white-space:nowrap; }
.cvm-ayuda{ margin:7px 2px 0; font-size:12px; color:var(--color-text-muted); }
.cvm-error{ color:var(--color-warning); }
.cvm-error[hidden]{ display:none; }

.cvm-calcular{ width:100%; margin-top:19px; padding:14px; border:0; border-radius:12px; cursor:pointer;
  background:linear-gradient(100deg, color-mix(in srgb, var(--color-primary) 82%, #000), var(--color-primary)); color:var(--color-primary-fg);
  font:inherit; font-weight:800; box-shadow:0 8px 24px -8px color-mix(in srgb, var(--color-primary) 60%, transparent); transition:filter .18s ease; }
.cvm-calcular:hover{ filter:brightness(1.08); }

.cvm-resultado{ margin-top:17px; padding:17px; border-radius:14px;
  border:1px solid color-mix(in srgb, var(--color-success) 45%, var(--color-border));
  background:color-mix(in srgb, var(--color-success) 11%, var(--color-surface)); }
.cvm-resultado[hidden]{ display:none; }
.cvm-resultado small{ display:block; margin-bottom:3px; color:var(--color-success); font-size:12px; font-weight:700; letter-spacing:.06em; text-transform:uppercase; }
.cvm-resultado strong{ display:block; font-size:30px; letter-spacing:-.02em; line-height:1.2; }
.cvm-resultado .cvm-ecuacion{ margin:7px 0 0; color:var(--color-text-muted); font-size:13px; font-weight:600; letter-spacing:0; text-transform:none; }

.cvm-factor{ margin:17px 0 0; padding:13px 15px; border:1px solid var(--color-border); border-radius:12px; font-size:13px; color:var(--color-text-muted); }
.cvm-factor b{ color:var(--color-text); }

.cvm-contacto{ display:flex; align-items:center; justify-content:space-between; gap:16px; margin-top:17px; padding:18px; border-radius:15px;
  background:linear-gradient(110deg, color-mix(in srgb, var(--color-primary) 16%, var(--color-surface)), var(--color-surface));
  border:1px solid color-mix(in srgb, var(--color-primary) 30%, var(--color-border)); }
.cvm-contacto strong{ display:block; }
.cvm-contacto span{ font-size:13px; color:var(--color-text-muted); }
.cvm-whatsapp{ flex-shrink:0; white-space:nowrap; padding:11px 15px; border-radius:10px; background:#167e5c; color:#fff; text-decoration:none;
  font-weight:800; font-size:14px; transition:filter .18s ease; }
.cvm-whatsapp:hover{ filter:brightness(1.1); }

.cvm-pie{ margin:22px 0 0; text-align:center; font-size:12px; color:var(--color-text-muted); }
.cvm-pie b{ color:var(--color-text); letter-spacing:.08em; }

.cvm button:focus-visible, .cvm a:focus-visible, .cvm-campo input:focus-visible{ outline:3px solid var(--color-primary); outline-offset:2px; }
.cvm-campo input:focus-visible{ outline:0; }

@media (max-width:500px){
  .cvm-contacto{ flex-direction:column; align-items:flex-start; }
  .cvm-whatsapp{ width:100%; text-align:center; }
  .cvm-fila{ align-items:flex-start; }
  .cvm-invertir{ font-size:12px; padding:8px; }
  .cvm-resultado strong{ font-size:27px; }
}
`;
