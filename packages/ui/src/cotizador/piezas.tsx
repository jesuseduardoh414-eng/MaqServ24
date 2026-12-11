'use client';

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Pencil, Plus, RotateCcw, X } from 'lucide-react';
import { IconoCotizador } from './iconos';
import { ShInput, ShLabel, ShTextarea } from '../shadcn/input';

/**
 * Etiqueta + control.
 *
 * La etiqueta es la de Radix (`ShLabel`) y va enlazada por `id`, no envolviendo
 * al campo: envolver rompía el combobox de municipio, porque un clic en la
 * etiqueta llegaba también al disparador y el desplegable se abría y se cerraba
 * en el mismo gesto.
 */
export function Campo({
  label,
  req,
  help,
  error,
  ancho,
  children,
}: {
  label: string;
  req?: boolean;
  help?: string;
  error?: string | null;
  ancho?: 'full';
  /** Recibe el `id` que hay que poner en el control. */
  children: ReactNode | ((id: string) => ReactNode);
}) {
  const id = useId();
  const idAyuda = `${id}-ayuda`;
  // `htmlFor` solo cuando de verdad hay un control con ese id: apuntar a un id
  // inexistente es peor que no poner nada, porque el lector de pantalla anuncia
  // la etiqueta y luego no encuentra a qué pertenece.
  const enlazada = typeof children === 'function';
  return (
    // `data-req`: «ir a lo que falta» (Cotizador) busca aquí el primer obligatorio vacío.
    <div className={`cz-field${ancho === 'full' ? ' full' : ''}`} data-req={req ? '1' : undefined}>
      <ShLabel htmlFor={enlazada ? id : undefined}>
        {label}
        {req ? <span className="text-[var(--ui-accent)]"> *</span> : null}
      </ShLabel>
      {enlazada ? (children as (id: string) => ReactNode)(id) : (children as ReactNode)}
      {error ? (
        <span id={idAyuda} className="cz-err">{error}</span>
      ) : help ? (
        <span id={idAyuda} className="cz-help">{help}</span>
      ) : null}
    </div>
  );
}

/**
 * Cantidad entera que se escribe (viajes, días, horas, equipos, piezas…).
 *
 * SIN − NI + (2026-11-12, el dueño: "quitar lo de + −, solo anotar el total,
 * en todos los campos; mejor que el usuario lo escriba"). Es un campo como el
 * de las toneladas: se escribe el número y ya. Conserva el nombre y las props
 * de cuando tenía botones para no tocar a quien lo usa.
 */
export function Contador({
  valor,
  onChange,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  ariaLabel,
  id,
}: {
  valor: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  /** Sin uso desde 2026-11-12 (era el salto de los botones − y +). */
  paso?: number;
  ariaLabel: string;
  id?: string;
}) {
  const acotar = (v: number) => Math.min(max, Math.max(min, v));
  /**
   * SE ESCRIBE (2026-11-10, el dueño: "la cantidad no se puede escribir"):
   * antes, al borrar el número volvía en el acto el mínimo (borrar el 1 dejaba
   * 1, y escribir 25 daba 125). Mientras se escribe se guarda el texto tal cual
   * (puede quedar vacío) y cada número válido ya cuenta; al salir del campo
   * vuelve a mostrar la cantidad real. Al tocarlo se selecciona todo, para
   * escribir encima.
   */
  const [texto, setTexto] = useState<string | null>(null);
  return (
    <ShInput
      id={id}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      aria-label={ariaLabel}
      value={texto ?? String(valor)}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const t = e.target.value.replace(/\D/g, '').slice(0, 9);
        setTexto(t);
        const v = parseInt(t, 10);
        if (!Number.isNaN(v)) onChange(acotar(v));
      }}
      onBlur={() => setTexto(null)}
    />
  );
}

/**
 * Campo numérico de texto libre (toneladas, m³, precios).
 *
 * Guarda una CADENA, no un número: un campo de decimales que se valida en cada
 * tecla no deja escribir "0.5" (al teclear el punto, `Number('0.')` no es
 * finito y el valor se borraba). El motor ya sabe leer cadenas vacías como 0.
 */
export function NumeroTexto({
  valor,
  onChange,
  placeholder,
  ariaLabel,
  decimal,
  id,
}: {
  valor: string;
  onChange: (v: string) => void;
  placeholder?: string;
  ariaLabel: string;
  decimal?: boolean;
  id?: string;
}) {
  return (
    <ShInput
      id={id}
      type="number"
      inputMode={decimal ? 'decimal' : 'numeric'}
      step={decimal ? '0.01' : '1'}
      min="0"
      aria-label={ariaLabel}
      placeholder={placeholder}
      value={valor}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="cz-chip" data-on={on ? '1' : '0'} aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}

/**
 * Tarjeta del catálogo: ALTERNA (elegir / quitar).
 *
 * Antes solo sumaba, y el badge iba subiendo sin manera de bajar: para quitar
 * algo había que avanzar al paso siguiente y buscar su ✕. Tocar de nuevo lo que
 * ya elegiste es el gesto que todo el mundo intenta primero, y no hacía nada.
 *
 * Añadir DOS partidas del mismo equipo sigue teniendo sentido —la misma
 * excavadora dos semanas y otra tres días son dos renglones—, así que eso
 * queda en el "+" de la esquina, que es explícito. Para varias unidades con la
 * misma duración está el contador de "Equipos" del paso siguiente, que es lo
 * que la gente quiere el 90 % de las veces.
 */
export function Tarjeta({
  icono,
  titulo,
  nota,
  n = 0,
  modo = 'alternar',
  deshabilitada = false,
  onClick,
  onAgregarOtra,
  punteada = false,
}: {
  icono: string;
  titulo: string;
  nota?: string;
  /** Borde punteado (2026-12-10): la tarjeta que agrega algo escrito a mano, como «Otro equipo». */
  punteada?: boolean;
  /** No se puede elegir (el agua fuera de zona, 2026-10-29); la nota dice por qué. */
  deshabilitada?: boolean;
  /** Cuántas partidas hay de esto. 0 = sin elegir. */
  n?: number;
  /**
   * `alternar`: el clic elige y vuelve a quitar (equipos, servicios, materiales).
   * `agregar`: el clic siempre añade una partida nueva. Es lo correcto para las
   * tarjetas que no representan UNA cosa sino un tipo de renglón —"entrega por
   * zona" puede ir a tres zonas distintas—, donde quitarlo todo de un clic
   * borraría trabajo ajeno a lo que se tocó. Esas se quitan con su ✕.
   * `opcion`: una entre varias (planta u obra, la zona del flete, 2026-10-29):
   * la elegida lleva una palomita y se cambia tocando otra.
   */
  modo?: 'alternar' | 'agregar' | 'opcion';
  onClick: () => void;
  /** Si se pasa, la tarjeta elegida ofrece añadir otra partida igual. */
  onAgregarOtra?: () => void;
}) {
  const activa = n > 0;
  return (
    <div className="cz-pick-wrap">
      <button
        type="button"
        className="cz-pick"
        data-on={activa ? '1' : '0'}
        data-otro={punteada ? '1' : undefined}
        aria-pressed={modo === 'alternar' || modo === 'opcion' ? activa : undefined}
        disabled={deshabilitada}
        onClick={onClick}
      >
        <span className="ico">
          <IconoCotizador nombre={icono} size={30} />
        </span>
        <b>{titulo}</b>
        {nota ? <span className="pu">{nota}</span> : null}
        {activa && modo === 'alternar' ? (
          <span className="cz-pick-quitar">
            <X className="size-3" aria-hidden /> Toca para quitar
          </span>
        ) : null}
      </button>

      {activa ? (
        <span className="cz-pick-badges">
          {onAgregarOtra ? (
            <button
              type="button"
              className="cz-pick-mas"
              title="Agregar otra partida igual (para cotizarla con otra duración)"
              aria-label={`Agregar otra partida de ${titulo}`}
              onClick={onAgregarOtra}
            >
              <Plus className="size-3.5" />
            </button>
          ) : null}
          {modo === 'opcion' ? (
            <span className="cz-pick-n" aria-label={`${titulo}: elegida`}><Check className="size-3" aria-hidden /></span>
          ) : (
            <span className="cz-pick-n" aria-label={`${n} partidas de ${titulo}`}>{n}</span>
          )}
        </span>
      ) : null}
    </div>
  );
}

/**
 * Un renglón del documento cuyo texto se puede cambiar en esta cotización
 * (2026-12-10, el dueño: «todo lo que está fijo escrito se pueda editar»).
 */
export interface TextoDeLinea {
  /** Qué renglón es: «Renta», «Flete»… */
  etiqueta: string;
  /** Lo escrito a mano. `undefined` = el de siempre. */
  escrito: string | undefined;
  /** El texto de siempre, el que sale si no se escribe nada. */
  deSiempre: string;
  /** `undefined` vuelve al de siempre. */
  poner: (v: string | undefined) => void;
}

/** Lo que sale en el documento: lo escrito (en mayúsculas, como los demás conceptos) o el de siempre. */
const textoQueSale = (t: TextoDeLinea) => (t.escrito?.trim() ? t.escrito.trim().toLocaleUpperCase('es-MX') : t.deSiempre);

/**
 * El campo de un texto del documento. Enseña lo que va a salir y se escribe
 * encima. Borrado, el documento vuelve al de siempre; «Volver al texto
 * original» quita lo escrito.
 */
export function TextoEditable({
  label,
  valor,
  editado,
  poner,
  original,
  filas = 2,
  mayusculas = false,
  maximo = 200,
  help,
  vacioEsOriginal = false,
}: {
  label: string;
  valor: string;
  editado: boolean;
  poner: (v: string) => void;
  original: () => void;
  /** 1 = campo de una línea. */
  filas?: number;
  /** Los conceptos de la tabla van en mayúsculas: el campo ya los enseña así. */
  mayusculas?: boolean;
  maximo?: number;
  help?: string;
  /** Al salir del campo vacío, vuelve el texto de siempre (el documento ya lo usa). */
  vacioEsOriginal?: boolean;
}) {
  const alSalir = () => { if (vacioEsOriginal && editado && !valor.trim()) original(); };
  // Crece con su texto (2026-12-10): en el teléfono, la entrada y las condiciones se cortaban a media frase.
  const area = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const t = area.current;
    if (!t) return;
    t.style.height = 'auto';
    t.style.height = `${t.scrollHeight + 2}px`;
  }, [valor]);
  return (
    <Campo label={label} ancho="full" help={help}>
      {(id) => (
        <div className="cz-texto" data-mayus={mayusculas ? '1' : undefined}>
          {filas === 1 ? (
            <ShInput id={id} value={valor} maxLength={maximo} onChange={(e) => poner(e.target.value)} onBlur={alSalir} />
          ) : (
            <ShTextarea ref={area} id={id} rows={filas} value={valor} maxLength={maximo} onChange={(e) => poner(e.target.value)} onBlur={alSalir} />
          )}
          {editado ? (
            <button type="button" className="cz-original" onClick={original}>
              <RotateCcw className="size-3.5" aria-hidden /> Volver al texto original
            </button>
          ) : null}
        </div>
      )}
    </Campo>
  );
}

/** Contenedor de una partida del carrito, con su desglose de dinero abajo. */
export function Linea({
  icono,
  titulo,
  nota,
  insignia,
  onQuitar,
  children,
  dinero,
  textos,
}: {
  icono: string;
  titulo: ReactNode;
  nota?: string;
  insignia?: string | null;
  onQuitar: () => void;
  children: ReactNode;
  dinero?: ReactNode;
  /**
   * Los renglones que esta partida pone en el documento, con su texto
   * editable (2026-12-10). Con ellos la nota gris se toca (✎) y abre los campos.
   */
  textos?: TextoDeLinea[];
}) {
  const [abierto, setAbierto] = useState(false);
  // Con un texto propio, la nota enseña ese: lo que dice la tarjeta es lo que sale en el documento.
  const propio = textos?.find((t) => t.escrito?.trim());
  const notaVista = propio ? textoQueSale(propio) : nota;
  return (
    <div className="cz-line">
      <div className="cz-line-h">
        <span className="ico">
          <IconoCotizador nombre={icono} size={26} />
        </span>
        <span className="nm">
          <b>{titulo}</b>
          {textos?.length ? (
            <button
              type="button"
              className="cz-nota-ed"
              aria-expanded={abierto}
              title="Cambiar cómo sale en la cotización"
              onClick={() => setAbierto((a) => !a)}
            >
              <span>{notaVista || 'Texto en la cotización'}</span>
              <Pencil className="size-3.5" aria-hidden />
            </button>
          ) : nota ? <span>{nota}</span> : null}
        </span>
        {insignia ? <span className="cz-tier">{insignia}</span> : null}
        <button type="button" className="cz-rm" aria-label="Quitar partida" onClick={onQuitar}>
          <X className="size-4" />
        </button>
      </div>
      {abierto && textos?.length ? (
        <div className="cz-textos">
          <p className="cz-help">Así sale en la cotización. Escribe encima lo que quieras que diga; si lo borras, sale el texto de siempre.</p>
          {textos.map((t) => (
            <TextoEditable
              key={t.etiqueta}
              label={t.etiqueta}
              valor={t.escrito ?? t.deSiempre}
              editado={t.escrito !== undefined}
              poner={(v) => t.poner(v)}
              original={() => t.poner(undefined)}
              mayusculas
              vacioEsOriginal
            />
          ))}
        </div>
      ) : null}
      <div className="cz-ctrl">{children}</div>
      {dinero ? <div className="cz-money">{dinero}</div> : null}
    </div>
  );
}

/** Un renglón del desglose de dinero de una partida. */
export function Renglon({ texto, valor, fuerte }: { texto: string; valor: string; fuerte?: boolean }) {
  return (
    <div className={`mr${fuerte ? ' sub' : ''}`}>
      <span>{texto}</span>
      <span>{valor}</span>
    </div>
  );
}

/** Caja de aviso. `tono="bad"` para errores del servidor. */
export function Aviso({ tono, children }: { tono?: 'bad'; children: ReactNode }) {
  return <div className={`cz-note${tono === 'bad' ? ' bad' : ''}`}>{children}</div>;
}
