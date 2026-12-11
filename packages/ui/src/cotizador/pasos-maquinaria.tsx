'use client';

import {
  calcularEquipo,
  cobraFlete,
  conceptoFleteEquipo,
  conceptoRenta,
  conceptoServicio,
  conUnidad,
  ENTREGAS_A_MANO,
  EQUIPO_A_MANO,
  gruposDeEquipos,
  minimoHorasDe,
  porZona,
  precioDeServicio,
  precioHoraDe,
  rangoDeCapacidades,
  SERVICIO_A_MANO,
  zonaDeMunicipio,
  zonaPrecioDe,
  zonasDelServicio,
  type CatalogoMaquinaria,
} from '@maqserv/config';
import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { money, money2, precioEnPantalla as dinero } from './formato';
import { Campo, Chip, Contador, Linea, NumeroTexto, Renglon, Tarjeta, type TextoDeLinea } from './piezas';
import { ShInput } from '../shadcn/input';
import { num, type LineaEquipo, type LineaMaquinaria, type LineaServicio } from './estado';

/**
 * Las horas en total (2026-10-30, pedido del dueño: "ventana para cantidad de
 * horas"). Se cobra por hora: se escribe cuántas y los días y las horas extra
 * se acomodan solos (20 h con jornada de 8 = 2 días y 4 h). Los botones de
 * días y horas extra siguen ahí.
 *
 * Mientras se escribe, el campo guarda su propio texto: si mostrara el total
 * calculado, borrar para teclear otro número lo regresaría a "0" a media
 * captura.
 */
function HorasEnTotal({ total, jornada, poner }: { total: number; jornada: number; poner: (dias: number, horas: number) => void }) {
  const [texto, setTexto] = useState(String(total));
  const [escribiendo, setEscribiendo] = useState(false);
  useEffect(() => {
    if (!escribiendo) setTexto(String(total));
  }, [total, escribiendo]);
  return (
    <Campo label="Horas en total" help={`Jornada de ${jornada} h: se reparte en días y horas extra`}>
      {(id) => (
        <ShInput
          id={id}
          inputMode="numeric"
          value={texto}
          onFocus={() => setEscribiendo(true)}
          onBlur={() => setEscribiendo(false)}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, '').slice(0, 5);
            setTexto(v);
            const h = Number(v) || 0;
            poner(Math.floor(h / jornada), h % jornada);
          }}
        />
      )}
    </Campo>
  );
}

/** PASO 2 · qué equipo. Solo elegir; el tiempo se pide en el siguiente. */
export function PasoEquipos({
  cat,
  lineas,
  alternar,
  agregarOtra,
  agregarAMano,
  mostrarPrecios,
}: {
  cat: CatalogoMaquinaria;
  lineas: LineaMaquinaria[];
  /**
   * «Otro equipo» (2026-12-10): agrega uno que no está en la lista, con nombre,
   * costo por hora y flete a mano. Solo donde se pueden cambiar precios.
   */
  agregarAMano?: () => void;
  /**
   * Elige el equipo o, si ya estaba elegido, lo quita. Con capacidades
   * (2026-11-18) llegan todas las del grupo: la primera es la que se elige.
   */
  alternar: (ids: string[]) => void;
  /** Añade OTRA partida del mismo equipo (para cotizarla con otra duración). */
  agregarOtra: (id: string) => void;
  mostrarPrecios: boolean;
}) {
  const cuenta = (ids: string[]) => lineas.filter((l) => l.tipo === 'equipo' && ids.includes(l.id)).length;
  const conFlete = cobraFlete(cat);
  // Las capacidades de un mismo equipo van en una sola tarjeta (2026-11-18).
  const grupos = gruposDeEquipos(cat.equipos);
  return (
    <div className="cz-card">
      <h2 className="cz-card-h">Equipos disponibles</h2>
      <p className="cz-card-s">
        Toca un equipo para elegirlo y tócalo otra vez para quitarlo. Todos incluyen operador con DC3,
        diésel, IMSS y seguro{conFlete ? '; el flete a obra se suma solo' : ''}.
      </p>
      <div className="cz-cards">
        {grupos.map((g) => {
          const ids = g.miembros.map((m) => m.eq.id);
          const e = g.miembros[0].eq;
          const varias = g.miembros.length > 1;
          const desde = Math.min(...g.miembros.map((m) => precioHoraDe(cat, m.eq)));
          const nota = mostrarPrecios
            ? `${varias ? 'desde ' : ''}${money(desde)} / hora`
            : conFlete ? `flete ${e.flete_tipo}` : varias ? 'por hora de trabajo' : 'Por hora de trabajo';
          const rango = varias ? `${rangoDeCapacidades(g)} · ` : '';
          return (
            <Tarjeta
              key={e.id}
              icono={e.icono}
              titulo={g.nombre}
              nota={rango + nota}
              n={cuenta(ids)}
              onClick={() => alternar(ids)}
              onAgregarOtra={() => agregarOtra(ids[0])}
            />
          );
        })}
        {agregarAMano ? (
          <Tarjeta
            icono="personalizado"
            titulo="Otro equipo"
            nota="Escribe nombre, costo por hora y flete"
            n={lineas.filter((l) => l.tipo === 'equipo' && l.id === EQUIPO_A_MANO).length}
            modo="agregar"
            punteada
            onClick={agregarAMano}
          />
        ) : null}
      </div>
    </div>
  );
}

/** Duraciones sugeridas, en días. Con precio por hora ya no hay tramos que marquen bordes (2026-10-29). */
const SUGERENCIAS = [1, 2, 3, 5, 15, 30];

/**
 * PASO 3 · cuánto tiempo. Se cobra por hora (2026-10-29): días × jornada +
 * horas extra, con un mínimo por equipo.
 *
 * Las horas que se cobran se enseñan SIEMPRE, también cuando los importes no
 * acompañan la captura: si pidió 3 horas y el mínimo es 8, tiene que verlo
 * aquí y no en la cotización.
 */
export function PasoDuracion({
  cat,
  lineas,
  actualizar,
  quitar,
  mostrarPrecios,
  editarPrecios = false,
  editarTextos = false,
}: {
  cat: CatalogoMaquinaria;
  lineas: LineaMaquinaria[];
  actualizar: (uid: number, patch: Partial<LineaEquipo>) => void;
  quitar: (uid: number) => void;
  mostrarPrecios: boolean;
  /** Solo el panel cambia el costo/hora de una cotización (2026-10-29); el sitio lo ve. */
  editarPrecios?: boolean;
  /** El enlace (2026-12-10): el texto de la renta y del flete en el documento se escribe a mano. */
  editarTextos?: boolean;
}) {
  const equipos = lineas.filter((l): l is LineaEquipo => l.tipo === 'equipo');
  const minimo = minimoHorasDe(cat);
  const conFlete = cobraFlete(cat);
  // Las capacidades que se pueden elegir en cada renglón (2026-11-18): las visibles de su grupo.
  const grupos = gruposDeEquipos(cat.equipos.filter((e) => !e.oculto)).filter((g) => g.miembros.length > 1);
  const grupoDe = (id: string) => grupos.find((g) => g.miembros.some((m) => m.eq.id === id)) ?? null;

  return (
    <div className="cz-card">
      <h2 className="cz-card-h">Tiempo de renta</h2>
      <p className="cz-card-s">
        Se cobra por hora de trabajo. Cada día es una jornada de {cat.jornada_horas} horas
        {minimo > 0 ? ` y el mínimo es de ${minimo} horas por equipo` : ''}.
      </p>

      {equipos.map((l) => {
        const c = calcularEquipo(cat, {
          tipo: 'equipo', id: l.id, dias: l.dias, horas: l.horas,
          cantidad: l.cantidad, precio_hora: num(l.precioHora) || null,
          // El flete negociado (2026-11-20): sin esto la pantalla enseñaba el del tabulador.
          flete: l.flete ?? null,
          // «Otro equipo» todavía sin nombre: se calcula igual mientras se escribe.
          ...(l.id === EQUIPO_A_MANO ? { nombre: l.nombre?.trim() || 'Otro equipo' } : {}),
        });
        if (!c.eq) return null;
        const aMano = c.aMano;
        // El escrito a mano lleva flete solo si se le escribió.
        const conFleteAqui = aMano ? c.fleteUnit > 0 : conFlete;
        // Cómo salen la renta y el flete en el documento (2026-12-10): se tocan en la nota gris.
        const textos: TextoDeLinea[] | undefined = editarTextos
          ? [
              { etiqueta: 'Renta', escrito: l.concepto, deSiempre: conceptoRenta(c.eq), poner: (v) => actualizar(l.uid, { concepto: v }) },
              ...(conFleteAqui
                ? [{ etiqueta: 'Flete', escrito: l.conceptoFlete, deSiempre: conceptoFleteEquipo(c.eq, aMano), poner: (v: string | undefined) => actualizar(l.uid, { conceptoFlete: v }) }]
                : []),
            ]
          : undefined;
        return (
          <Linea
            key={l.uid}
            icono={c.eq.icono}
            titulo={c.eq.nombre}
            nota={aMano
              ? 'No está en la lista · operador y diésel incluidos'
              : conFlete ? `Flete ${c.eq.flete_tipo} · operador y diésel incluidos` : 'Operador y diésel incluidos'}
            textos={textos}
            insignia={c.activo ? `${c.horasTotales} h` : null}
            onQuitar={() => quitar(l.uid)}
            dinero={
              mostrarPrecios ? (
                <>
                  <Renglon
                    texto={`Renta · ${c.horasTotales} h${l.cantidad > 1 ? ` (${l.cantidad} equipos)` : ''} a ${money2(c.tarifaHora)}/h`}
                    valor={money(c.tiempo)}
                  />
                  {c.notaMinimo ? <Renglon texto={c.notaMinimo} valor="" /> : null}
                  {conFleteAqui ? (
                    <Renglon
                      texto={`Flete ida y vuelta${l.cantidad > 1 ? ` × ${l.cantidad}` : ''}`}
                      valor={money(c.flete)}
                    />
                  ) : null}
                  <Renglon texto="Subtotal" valor={money(c.tiempo + c.flete)} fuerte />
                </>
              ) : (
                <>
                  {c.notaMinimo ? <Renglon texto={c.notaMinimo} valor="" /> : null}
                  <Renglon texto="Tiempo que se cobra" valor={`${c.horasTotales} h`} fuerte />
                </>
              )
            }
          >
            {aMano ? (
              <Campo label="Nombre del equipo" req ancho="full">
                {(id) => (
                  <ShInput
                    id={id}
                    placeholder="Ej. Grúa 20 ton"
                    maxLength={120}
                    autoFocus={!l.nombre}
                    value={l.nombre ?? ''}
                    onChange={(e) => actualizar(l.uid, { nombre: e.target.value })}
                  />
                )}
              </Campo>
            ) : null}
            {(() => {
              const g = grupoDe(l.id);
              if (!g) return null;
              return (
                <div className="cz-qty wide">
                  <span className="cz-lbl">Capacidad</span>
                  <div className="cz-chips">
                    {g.miembros.map((m) => (
                      <Chip
                        key={m.eq.id}
                        on={m.eq.id === l.id}
                        // El costo negociado era de la otra capacidad: al cambiarla vuelve al tabulador.
                        onClick={() => { if (m.eq.id !== l.id) actualizar(l.uid, { id: m.eq.id, precioHora: '' }); }}
                      >
                        {m.etiqueta}{mostrarPrecios ? ` · ${money(precioHoraDe(cat, m.eq))}/h` : ''}
                      </Chip>
                    ))}
                  </div>
                </div>
              );
            })()}
            <HorasEnTotal
              total={l.dias * cat.jornada_horas + l.horas}
              jornada={cat.jornada_horas}
              poner={(dias, horas) => actualizar(l.uid, { dias, horas })}
            />
            <div className="cz-qty">
              <span className="cz-lbl">Días</span>
              <Contador valor={l.dias} min={0} ariaLabel="días" onChange={(v) => actualizar(l.uid, { dias: v })} />
            </div>
            <div className="cz-qty">
              <span className="cz-lbl">Horas extra</span>
              <Contador
                valor={l.horas}
                min={0}
                max={cat.jornada_horas - 1}
                ariaLabel="horas extra"
                onChange={(v) => actualizar(l.uid, { horas: v })}
              />
            </div>
            <div className="cz-qty">
              <span className="cz-lbl">Equipos</span>
              <Contador valor={l.cantidad} min={1} ariaLabel="equipos" onChange={(v) => actualizar(l.uid, { cantidad: v })} />
            </div>
            {editarPrecios || aMano ? (
              <Campo
                label="Costo / hora"
                req={aMano}
                help={aMano ? 'Con operador y diésel' : c.negociado ? 'Precio negociado' : 'Del tabulador vigente'}
              >
                <NumeroTexto
                  decimal
                  ariaLabel="costo por hora"
                  placeholder={aMano ? 'Ej. 1500' : String(Math.round(c.tarifaHora * 100) / 100)}
                  valor={l.precioHora}
                  onChange={(v) => actualizar(l.uid, { precioHora: v })}
                />
              </Campo>
            ) : null}
            {/* Flete de esta cotización (2026-11-20, el dueño: «costo de flete que sea
                editable para los bull; igual para las excavadoras»): cambia con la
                distancia y con la cama baja que pide cada capacidad. Vacío = el de Tarifas. */}
            {(editarPrecios && conFlete) || aMano ? (
              <Campo
                label={`Flete ida y vuelta${l.cantidad > 1 ? ' (por equipo)' : ''}`}
                help={aMano ? 'Opcional: vacío, no lleva flete' : l.flete ? 'Flete negociado' : 'Del tabulador vigente'}
              >
                <NumeroTexto
                  ariaLabel="flete ida y vuelta"
                  placeholder={aMano ? 'Ej. 3500' : String(Math.round(Number(cat.fletes[c.eq.flete_tipo] ?? 0)))}
                  valor={l.flete ? String(l.flete) : ''}
                  onChange={(v) => actualizar(l.uid, { flete: num(v) || null })}
                />
              </Campo>
            ) : null}
            <div className="cz-qty wide">
              <span className="cz-lbl">Duraciones frecuentes</span>
              <div className="cz-chips">
                {SUGERENCIAS.map((d) => (
                  <Chip
                    key={d}
                    on={l.dias === d && l.horas === 0}
                    onClick={() => actualizar(l.uid, { dias: d, horas: 0 })}
                  >
                    {d} {d === 1 ? 'día' : 'días'}
                  </Chip>
                ))}
              </div>
            </div>
          </Linea>
        );
      })}
    </div>
  );
}

/** Cómo se llama la cantidad según la unidad del servicio (2026-11-02: el block va por pieza, la carpeta por m²). */
const CANTIDAD_EN: Record<string, string> = {
  viaje: 'Viajes', pieza: 'Piezas', millar: 'Millares', equipo: 'Equipos', tonelada: 'Toneladas',
  hora: 'Horas', día: 'Días', 'm²': 'Metros cuadrados (m²)', 'm³': 'Metros cúbicos (m³)', litro: 'Litros',
  tarima: 'Tarimas', 'viaje Torton': 'Viajes en Torton', 'viaje tráiler': 'Viajes en tráiler',
};
const cantidadEn = (unidad: string) => CANTIDAD_EN[unidad || 'viaje'] ?? 'Cantidad';

/** PASO 4 · servicios sueltos (pipas, retiro). Opcional a propósito; en un cotizador de solo servicios, el paso principal. */
export function PasoServicios({
  cat,
  lineas,
  alternar,
  actualizar,
  quitar,
  mostrarPrecios,
  editarPrecios = false,
  editarTextos = false,
  municipio,
  elegirZona,
  agregarOtro,
  titulo,
}: {
  cat: CatalogoMaquinaria;
  lineas: LineaMaquinaria[];
  alternar: (id: string) => void;
  actualizar: (uid: number, patch: Partial<LineaServicio>) => void;
  quitar: (uid: number) => void;
  mostrarPrecios: boolean;
  /** Solo el panel cambia el precio de un servicio en la cotización (2026-10-29). */
  editarPrecios?: boolean;
  /** El enlace (2026-12-10): el texto del servicio en el documento se escribe a mano. */
  editarTextos?: boolean;
  /** El municipio de la obra: el agua se cobra según su zona (2026-10-29). */
  municipio: string;
  /** Panel: la zona se puede cambiar a mano. En el sitio sale sola del municipio. */
  elegirZona: boolean;
  /** Panel: «Otro servicio (nombre y precio a mano)», para lo que no está en el tabulador (2026-10-30). */
  agregarOtro?: () => void;
  /** El nombre de la categoría (2026-11-03): cada una va en su propia tarjeta. */
  titulo?: string;
}) {
  const servicios = lineas.filter((l): l is LineaServicio => l.tipo === 'servicio');
  const zonaObra = zonaDeMunicipio(cat, municipio);
  // Un cotizador del sitio de una sola categoría (agua, acarreos, block…, 2026-11-02): aquí se elige todo.
  const soloServicios = cat.equipos.length === 0;
  const conZona = cat.servicios.some(porZona);

  return (
    <div className="cz-card">
      <h2 className="cz-card-h">{titulo ?? (soloServicios ? 'Elige qué necesitas' : 'Servicios adicionales')}</h2>
      <p className="cz-card-s">
        {soloServicios ? 'Toca una opción para elegirla y pon la cantidad.' : 'Lo que se cotiza aparte de la maquinaria.'}
        {conZona ? ` ${soloServicios ? 'Se cobra' : 'El agua y los acarreos se cobran'} según la zona de la obra${zonaObra ? ` (${municipio}: ${zonaObra.nombre})` : ''}.` : ''}
        {lineas.some((l) => l.tipo === 'equipo') ? ' Son opcionales: si no hace falta ninguno, sigue adelante.' : ''}
      </p>
      <TarjetasServicios cat={cat} lineas={lineas} alternar={alternar} mostrarPrecios={mostrarPrecios} municipio={municipio} elegirZona={elegirZona} />

      {servicios.length > 0 ? (
        <div style={{ marginTop: 16 }}>
          {servicios.map((l) => {
            const sv = cat.servicios.find((s) => s.id === l.id);
            if (!sv) return l.id === SERVICIO_A_MANO && !l.categoria ? <ServicioAMano key={l.uid} l={l} actualizar={actualizar} quitar={quitar} mostrarPrecios={mostrarPrecios} /> : null;
            // Por zona (el agua): la elegida a mano o la del municipio de la obra.
            const zonas = porZona(sv) ? zonasDelServicio(cat, sv) : [];
            const zona = porZona(sv) ? zonaPrecioDe(cat, l.zona) ?? zonaObra : null;
            const deZona = porZona(sv) ? precioDeServicio(cat, sv, zona?.id) : null;
            const unitario = num(l.precio) || deZona || 0;
            const total = unitario * l.cantidad;
            const nota = !porZona(sv)
              ? `Precio por ${sv.unidad}${sv.minimo ? ` · mínimo ${conUnidad(sv.minimo, sv.unidad)}` : ''}`
              : zona && deZona
                ? `${zona.nombre}${l.zona ? '' : ' · por el municipio de la obra'}`
                : municipio.trim() ? `No se ofrece en ${municipio}` : 'Elige el municipio de la obra para saber su zona';
            return (
              <Linea
                key={l.uid}
                icono={sv.icono}
                titulo={sv.nombre}
                nota={nota}
                textos={editarTextos
                  ? [{ etiqueta: 'Concepto', escrito: l.concepto, deSiempre: conceptoServicio(sv, deZona ? zona : null), poner: (v) => actualizar(l.uid, { concepto: v }) }]
                  : undefined}
                onQuitar={() => quitar(l.uid)}
                dinero={
                  mostrarPrecios ? (
                    <Renglon texto={`${l.cantidad} × ${dinero(unitario)}`} valor={dinero(total)} fuerte />
                  ) : (
                    <Renglon texto="Cantidad solicitada" valor={conUnidad(l.cantidad, sv.unidad)} fuerte />
                  )
                }
              >
                {elegirZona && zonas.length > 0 ? (
                  <div className="cz-qty wide">
                    <span className="cz-lbl">Zona de la obra</span>
                    <div className="cz-chips">
                      {zonas.map((z) => (
                        <Chip key={z.id} on={zona?.id === z.id} onClick={() => actualizar(l.uid, { zona: z.id === zonaObra?.id ? '' : z.id })}>
                          {z.nombre}{mostrarPrecios ? ` · ${dinero(sv.precios_zona?.[z.id] ?? 0)}` : ''}
                        </Chip>
                      ))}
                    </div>
                  </div>
                ) : null}
                {editarPrecios ? (
                  <Campo label="Precio unitario" help={porZona(sv) ? 'Vacío = el de la zona' : undefined}>
                    <NumeroTexto
                      decimal
                      ariaLabel="precio unitario"
                      placeholder={deZona ? String(deZona) : undefined}
                      valor={l.precio}
                      onChange={(v) => actualizar(l.uid, { precio: v })}
                    />
                  </Campo>
                ) : null}
                <div className="cz-qty">
                  <span className="cz-lbl">{cantidadEn(sv.unidad)}</span>
                  <Contador
                    valor={l.cantidad}
                    min={Math.max(1, sv.minimo ?? 1)}
                    max={100_000}
                    ariaLabel={cantidadEn(sv.unidad).toLowerCase()}
                    onChange={(v) => actualizar(l.uid, { cantidad: v })}
                  />
                </div>
                {editarPrecios && sv.presets.length > 1 ? (
                  <div className="cz-qty wide">
                    <span className="cz-lbl">Precios sugeridos</span>
                    <div className="cz-chips">
                      {sv.presets.map((p) => (
                        <Chip key={p} on={num(l.precio) === p} onClick={() => actualizar(l.uid, { precio: String(p) })}>
                          {dinero(p)}
                        </Chip>
                      ))}
                    </div>
                  </div>
                ) : null}
              </Linea>
            );
          })}
        </div>
      ) : null}

      {agregarOtro ? (
        <button type="button" className="cz-agregar" onClick={agregarOtro} style={{ marginTop: 14 }}>
          <Plus className="size-4" aria-hidden />
          Otro servicio (nombre y precio a mano)
        </button>
      ) : null}
    </div>
  );
}

/** Las tarjetas de los servicios (agua, retiro…): las usan el paso de Servicios y la primera pantalla. */
function TarjetasServicios({ cat, lineas, alternar, mostrarPrecios, municipio, elegirZona }: {
  cat: CatalogoMaquinaria;
  lineas: LineaMaquinaria[];
  alternar: (id: string) => void;
  mostrarPrecios: boolean;
  municipio: string;
  elegirZona: boolean;
}) {
  const cuenta = (id: string) => lineas.filter((l) => l.tipo === 'servicio' && l.id === id).length;
  const zonaObra = zonaDeMunicipio(cat, municipio);
  /** El servicio no se ofrece en ese municipio: en el sitio no se puede elegir. */
  const fueraDeZona = (s: CatalogoMaquinaria['servicios'][number]) =>
    porZona(s) && !!municipio.trim() && !zonasDelServicio(cat, s).some((z) => z.id === zonaObra?.id);
  return (
    <div className="cz-cards">
      {cat.servicios.map((s) => {
        const fuera = fueraDeZona(s);
        const precio = porZona(s) ? precioDeServicio(cat, s, zonaObra?.id) : s.precio;
        const nota = fuera
          ? `No se ofrece en ${municipio}`
          : mostrarPrecios && precio
            ? `${dinero(precio)} / ${s.unidad}${porZona(s) && zonaObra ? ` · ${zonaObra.nombre}` : ''}`
            : porZona(s) && zonaObra ? `por ${s.unidad} · ${zonaObra.nombre}` : `por ${s.unidad}${s.minimo ? ` · mínimo ${s.minimo}` : ''}`;
        return (
          <Tarjeta
            key={s.id}
            icono={s.icono}
            titulo={s.nombre}
            nota={nota}
            n={cuenta(s.id)}
            deshabilitada={fuera && !elegirZona && cuenta(s.id) === 0}
            onClick={() => alternar(s.id)}
          />
        );
      })}
    </div>
  );
}

const UNIDADES_A_MANO = ['servicio', 'viaje', 'hora', 'día', 'pieza'];

/**
 * El servicio escrito a mano: nombre, unidad, cantidad y precio (solo el panel).
 * También lo que se cotiza de una categoría sin precio de lista (2026-11-03):
 * nace con el nombre y la unidad del producto, y el precio se captura aquí.
 */
export function ServicioAMano({ l, actualizar, quitar, mostrarPrecios }: {
  l: LineaServicio;
  actualizar: (uid: number, patch: Partial<LineaServicio>) => void;
  quitar: (uid: number) => void;
  mostrarPrecios: boolean;
}) {
  const unitario = num(l.precio);
  const unidad = l.unidad || 'servicio';
  /**
   * LA UNIDAD SE ESCRIBE (2026-11-10, el dueño: "que la unidad también te la
   * deje editar"): además de las de siempre, «otra» abre un campo para
   * escribirla (tonelada, m², litro…). La del producto (m², ton…) nace ahí,
   * ya escrita y editable. Vacío, se cobra por servicio.
   */
  const [escribir, setEscribir] = useState(!UNIDADES_A_MANO.includes(unidad));
  const [propia, setPropia] = useState(UNIDADES_A_MANO.includes(unidad) ? '' : unidad);
  const unidadPropia = (texto: string) => {
    setPropia(texto);
    actualizar(l.uid, { unidad: texto.trim() || 'servicio' });
  };
  /**
   * CÓMO SE ENTREGA (2026-11-10, el dueño: "cómo se va a mandar, si por
   * camión, tolva, etc."): opcional; sale en el concepto del documento.
   * Tocar la elegida la quita. «otra» abre un campo para escribirla.
   */
  const entrega = l.entrega ?? '';
  const esDeLista = (ENTREGAS_A_MANO as readonly string[]).includes(entrega);
  const [entregaOtra, setEntregaOtra] = useState(!!entrega && !esDeLista);
  const [entregaTexto, setEntregaTexto] = useState(entrega && !esDeLista ? entrega : '');
  return (
    <Linea
      icono="personalizado"
      titulo={l.nombre.trim() || 'Servicio escrito a mano'}
      nota={l.categoria ? 'Sin precio de lista: captura el precio' : 'No está en el tabulador: nombre y precio a mano'}
      onQuitar={() => quitar(l.uid)}
      dinero={mostrarPrecios ? <Renglon texto={`${l.cantidad} × ${dinero(unitario)}`} valor={dinero(unitario * l.cantidad)} fuerte /> : null}
    >
      <Campo label="Nombre del servicio" req>
        {(id) => (
          <ShInput id={id} placeholder="Ej. Arena 8" maxLength={120} value={l.nombre} onChange={(e) => actualizar(l.uid, { nombre: e.target.value })} />
        )}
      </Campo>
      <div className="cz-qty wide">
        <span className="cz-lbl">Se cobra por</span>
        <div className="cz-chips">
          {UNIDADES_A_MANO.map((u) => (
            <Chip key={u} on={!escribir && unidad === u} onClick={() => { setEscribir(false); actualizar(l.uid, { unidad: u }); }}>{u}</Chip>
          ))}
          <Chip on={escribir} onClick={() => { setEscribir(true); if (propia.trim()) actualizar(l.uid, { unidad: propia.trim() }); }}>otra</Chip>
        </div>
      </div>
      {escribir ? (
        <Campo label="¿Por qué se cobra?">
          {(id) => (
            <ShInput id={id} placeholder="Ej. tonelada, m², litro" maxLength={20} autoFocus={!propia} value={propia} onChange={(e) => unidadPropia(e.target.value)} />
          )}
        </Campo>
      ) : null}
      <div className="cz-qty">
        <span className="cz-lbl">Cantidad</span>
        <Contador valor={l.cantidad} min={1} max={100_000} ariaLabel="cantidad" onChange={(v) => actualizar(l.uid, { cantidad: v })} />
      </div>
      <Campo label={`Precio por ${unidad}`} req>
        <NumeroTexto decimal ariaLabel="precio unitario" placeholder="Ej. 3500" valor={l.precio} onChange={(v) => actualizar(l.uid, { precio: v })} />
      </Campo>
      <div className="cz-qty wide">
        <span className="cz-lbl">¿Cómo se entrega? <span style={{ fontWeight: 400, textTransform: 'none' }}>(opcional)</span></span>
        <div className="cz-chips">
          {ENTREGAS_A_MANO.map((e) => (
            <Chip
              key={e}
              on={!entregaOtra && entrega === e}
              onClick={() => { setEntregaOtra(false); actualizar(l.uid, { entrega: !entregaOtra && entrega === e ? '' : e }); }}
            >
              {e}
            </Chip>
          ))}
          <Chip
            on={entregaOtra}
            onClick={() => {
              if (entregaOtra) { setEntregaOtra(false); actualizar(l.uid, { entrega: '' }); return; }
              setEntregaOtra(true);
              actualizar(l.uid, { entrega: entregaTexto.trim() });
            }}
          >
            otra
          </Chip>
        </div>
      </div>
      {entregaOtra ? (
        <Campo label="¿Cómo se entrega?" ancho="full">
          {(id) => (
            <ShInput
              id={id}
              placeholder="Ej. plataforma, camión con grúa"
              maxLength={60}
              autoFocus={!entregaTexto}
              value={entregaTexto}
              onChange={(ev) => { setEntregaTexto(ev.target.value); actualizar(l.uid, { entrega: ev.target.value }); }}
            />
          )}
        </Campo>
      ) : null}
    </Linea>
  );
}
