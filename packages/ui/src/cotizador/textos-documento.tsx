'use client';

import type { BloqueCondiciones } from '@maqserv/config';
import { useState } from 'react';
import { Pencil } from 'lucide-react';
import { TextoEditable, type TextoDeLinea } from './piezas';

/**
 * LOS TEXTOS DEL DOCUMENTO, A MANO (2026-12-10, el dueño: «todo lo que está
 * fijo escrito se pueda editar»). En el enlace, antes de mandar la cotización,
 * se puede cambiar lo que el documento trae escrito de fábrica: el título, el
 * párrafo de entrada, el texto de cada renglón y las condiciones. Es solo para
 * esa cotización: lo de siempre se sigue cambiando en Tarifas.
 *
 * Lo que se escribe aquí no son las partidas: el título, la entrada y las
 * condiciones viven en el cotizador (`TextosDoc`) y se aplican al armar el
 * documento. El texto de cada renglón sí va en su partida (`concepto`), igual
 * que cuando se cambia desde su tarjeta.
 */
export interface TextosDoc {
  titulo?: string;
  saludo?: string;
  /** Por el título ORIGINAL del bloque: su título nuevo y sus puntos, uno por renglón. */
  condiciones?: Record<string, { titulo?: string; texto?: string }>;
}

/** Un renglón del documento con su texto editable; `clave` lo distingue en la lista. */
export type TextoDeRenglon = TextoDeLinea & { clave: string };

/**
 * Las condiciones con lo escrito a mano. Un bloque sin puntos se quita del
 * documento (borrar todo es la forma de quitarlo); un título vacío vuelve al
 * de siempre.
 */
export function condicionesConTextos(base: BloqueCondiciones[], textos: TextosDoc): BloqueCondiciones[] {
  return base.flatMap((b) => {
    const o = textos.condiciones?.[b.titulo];
    if (!o) return [b];
    const puntos = o.texto === undefined ? b.puntos : o.texto.split('\n').map((p) => p.trim()).filter(Boolean);
    return puntos.length ? [{ titulo: o.titulo?.trim() || b.titulo, puntos }] : [];
  });
}

export function TextosDelDocumento({
  titulo,
  saludo,
  renglones,
  condiciones,
  textos,
  poner,
}: {
  /** El título y la entrada de siempre (sin lo escrito a mano). */
  titulo: string;
  saludo: string;
  renglones: TextoDeRenglon[];
  /** Las condiciones de siempre, antes de lo escrito a mano. */
  condiciones: BloqueCondiciones[];
  textos: TextosDoc;
  poner: (t: TextosDoc) => void;
}) {
  const [abierto, setAbierto] = useState(false);
  const sin = (k: 'titulo' | 'saludo') => {
    const { [k]: _fuera, ...resto } = textos;
    return resto;
  };
  const bloque = (clave: string, cambio: { titulo?: string; texto?: string } | null) => {
    const { [clave]: _antes, ...otros } = textos.condiciones ?? {};
    poner({ ...textos, condiciones: cambio ? { ...otros, [clave]: { ...textos.condiciones?.[clave], ...cambio } } : otros });
  };

  return (
    <div className="cz-doc-textos">
      <button type="button" className="cz-agregar" aria-expanded={abierto} onClick={() => setAbierto((a) => !a)}>
        <Pencil className="size-4" aria-hidden />
        {abierto ? 'Listo, cerrar los textos' : 'Editar textos del documento'}
      </button>
      {abierto ? (
        <div className="cz-textos cz-textos-doc">
          <p className="cz-help">
            Cambia lo que dice el documento: lo que escribas es solo para esta cotización y se ve abajo al momento.
            «Volver al texto original» deja el de siempre.
          </p>

          <h3 className="cz-textos-h">Encabezado</h3>
          <TextoEditable
            label="Título del documento"
            filas={1}
            maximo={120}
            valor={textos.titulo ?? titulo}
            editado={textos.titulo !== undefined}
            poner={(v) => poner({ ...textos, titulo: v })}
            original={() => poner(sin('titulo'))}
            vacioEsOriginal
          />
          <TextoEditable
            label="Párrafo de entrada"
            filas={3}
            maximo={800}
            valor={textos.saludo ?? saludo}
            editado={textos.saludo !== undefined}
            poner={(v) => poner({ ...textos, saludo: v })}
            original={() => poner(sin('saludo'))}
            help="Borrado, el documento va sin párrafo de entrada."
          />

          {renglones.length ? <h3 className="cz-textos-h">Conceptos</h3> : null}
          {renglones.map((r) => (
            <TextoEditable
              key={r.clave}
              label={r.etiqueta}
              mayusculas
              vacioEsOriginal
              valor={r.escrito ?? r.deSiempre}
              editado={r.escrito !== undefined}
              poner={(v) => r.poner(v)}
              original={() => r.poner(undefined)}
            />
          ))}

          {condiciones.length ? <h3 className="cz-textos-h">Condiciones</h3> : null}
          {condiciones.map((b) => {
            const o = textos.condiciones?.[b.titulo];
            return (
              <div key={b.titulo} className="cz-textos-bloque">
                <TextoEditable
                  label="Título de las condiciones"
                  filas={1}
                  maximo={120}
                  valor={o?.titulo ?? b.titulo}
                  editado={false}
                  poner={(v) => bloque(b.titulo, { titulo: v })}
                  original={() => bloque(b.titulo, null)}
                />
                <TextoEditable
                  label="Puntos (uno por renglón)"
                  filas={2}
                  maximo={6000}
                  valor={o?.texto ?? b.puntos.join('\n')}
                  editado={!!o}
                  poner={(v) => bloque(b.titulo, { texto: v })}
                  original={() => bloque(b.titulo, null)}
                  help="Borra todos los puntos para quitar estas condiciones del documento."
                />
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
