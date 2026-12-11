import {
  EQUIPO_A_MANO,
  porZona,
  SERVICIO_A_MANO,
  type CatalogoMaquinaria,
  type CatalogoTriturados,
  type PartidaCotizador,
} from '@maqserv/config';

/**
 * LO QUE EL USUARIO ESTÁ EDITANDO, que no es lo mismo que una partida.
 *
 * Los campos donde se teclea guardan CADENAS aunque representen números. No es
 * descuido: mientras alguien escribe "0.5" pasa por "0." , y `Number('0.')` no
 * es finito — guardarlo como número borraba el campo a media escritura. Se
 * convierte a partida (números de verdad) al calcular y al enviar, en un solo
 * sitio: `aPartidas`.
 *
 * Las que sí son números (días, cantidades, viajes) se manejan con contadores
 * +/− acotados, así que nunca pasan por un estado intermedio inválido.
 */

export interface LineaEquipo {
  uid: number;
  tipo: 'equipo';
  id: string;
  dias: number;
  horas: number;
  cantidad: number;
  /** Costo/hora negociado. Vacío = el del tabulador. */
  precioHora: string;
  /** Flete por equipo negociado desde el desglose de Solicitudes (2026-10-23). Se conserva al volver a cotizar. */
  flete?: number | null;
  /** «Otro equipo» (id `custom`, 2026-12-10): el nombre que se escribió. */
  nombre?: string;
  /** El texto de la renta y el del flete en el documento, escritos a mano (2026-12-10). Vacío = el de siempre. */
  concepto?: string;
  conceptoFlete?: string;
}

export interface LineaServicio {
  uid: number;
  tipo: 'servicio';
  id: string;
  precio: string;
  cantidad: number;
  /** Zona del agua elegida a mano en el panel (2026-10-29). Vacía = la del municipio de la obra. */
  zona: string;
  /** Escrito a mano (id `custom`, 2026-10-30): su nombre y su unidad. Vacíos en los del tabulador. */
  nombre: string;
  unidad: string;
  /** Escrito a mano desde una categoría sin precio de lista (carpeta, block, venta; 2026-11-03): su clave del sitio. */
  categoria?: string;
  /** Escrito a mano (2026-11-10): cómo se entrega (planta, torton, tráiler, a granel u otra). Vacío = no se dice. */
  entrega?: string;
  /** Su texto en el documento, escrito a mano (2026-12-10). Vacío = el de siempre. */
  concepto?: string;
}

export interface LineaMaterial {
  uid: number;
  tipo: 'material';
  /** `custom` = material que el usuario nombra a mano. */
  id: string;
  nombre: string;
  precio: string;
  toneladas: string;
  fleteTon: number;
  fleteZona: string;
  /** Pedido grande (2026-11-03): 'tolva' o 'full'. Vacío en planta. */
  camion: string;
  /** El texto del material y el de su flete en el documento, escritos a mano (2026-12-10). */
  concepto?: string;
  conceptoFlete?: string;
}

export interface LineaBanco {
  uid: number;
  tipo: 'banco';
  precioM3: string;
  m3: string;
  concepto?: string;
}

export interface LineaZona {
  uid: number;
  tipo: 'zona';
  zonaId: string;
  productoId: string;
  viajes: number;
  /** Precio por viaje negociado desde el desglose de Solicitudes (2026-10-23). Se conserva al volver a cotizar. */
  precio?: number | null;
  concepto?: string;
}

export type LineaMaquinaria = LineaEquipo | LineaServicio;
export type LineaTriturados = LineaMaterial | LineaBanco | LineaZona;
export type LineaCotizador = LineaMaquinaria | LineaTriturados;

/**
 * Las tres formas de pedir triturados (2026-11-03, pedido del dueño): lo
 * recoge en planta (precio de lista por tonelada), por viaje a su obra
 * (volteo de 14 m³, material y zona) o pedido grande en tolva o full (desde
 * 100 ton). Una cotización va de una sola forma.
 */
export type FormaTriturados = 'planta' | 'viaje' | 'grande';

/**
 * La forma que ya traen las partidas (al volver a una cotización); null si no
 * hay nada. Lo que va puesto en obra (la cal de patio, 2026-11-06) solo va en
 * tolva (2026-11-12): sola, se abre en «Pedido grande». (Una cotización vieja
 * con cal y material en planta o por viaje se abre en esa forma, con la cal a
 * la vista para poder quitarla.)
 */
export function formaDe(lineas: LineaCotizador[], enObra: (id: string) => boolean = () => false): FormaTriturados | null {
  if (lineas.some((l) => l.tipo === 'zona')) return 'viaje';
  if (lineas.some((l) => l.tipo === 'material' && !enObra(l.id) && l.camion)) return 'grande';
  if (lineas.some((l) => l.tipo === 'material' && !enObra(l.id))) return 'planta';
  if (lineas.some((l) => l.tipo === 'material')) return 'grande';
  return null;
}

/** Cadena → número, tolerando vacío y basura. */
export const num = (v: string | number | null | undefined): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

let siguiente = 1;
export const nuevoUid = (): number => siguiente++;

// ---- altas ----

export const lineaDeEquipo = (id: string): LineaEquipo => ({
  uid: nuevoUid(), tipo: 'equipo', id, dias: 1, horas: 0, cantidad: 1, precioHora: '',
});

/** «Otro equipo» (2026-12-10): el que no está en la lista; nombre, costo por hora y flete a mano. */
export const lineaDeEquipoAMano = (): LineaEquipo => ({ ...lineaDeEquipo(EQUIPO_A_MANO), nombre: '' });

export const lineaDeServicio = (cat: CatalogoMaquinaria, id: string): LineaServicio => {
  const sv = cat.servicios.find((s) => s.id === id);
  return {
    uid: nuevoUid(),
    tipo: 'servicio',
    id,
    // Por zona (el agua) nace sin precio escrito: vale el de su zona, que sale de la obra.
    precio: sv && porZona(sv) ? '' : String(sv?.precio ?? 0),
    // Con mínimo (la cal, 28 ton) nace en el mínimo.
    cantidad: Math.max(1, sv?.minimo ?? 1),
    zona: '',
    nombre: '',
    unidad: '',
  };
};

/**
 * Un servicio que no está en el tabulador: nombre, unidad y precio a mano
 * (solo el panel, 2026-10-30). Desde una categoría sin precio (2026-11-03)
 * nace con el nombre y la unidad del producto que se tocó.
 */
export const lineaDeServicioAMano = (base: Partial<Pick<LineaServicio, 'nombre' | 'unidad' | 'categoria'>> = {}): LineaServicio => ({
  uid: nuevoUid(), tipo: 'servicio', id: SERVICIO_A_MANO, precio: '', cantidad: 1, zona: '', nombre: '', unidad: 'servicio', ...base,
});

export const lineaDeMaterial = (cat: CatalogoTriturados, id: string): LineaMaterial => {
  const prod = cat.productos.find((p) => p.id === id);
  return {
    uid: nuevoUid(),
    tipo: 'material',
    id: prod ? id : 'custom',
    nombre: prod?.nombre ?? '',
    precio: prod ? String(prod.precio_ton) : '',
    toneladas: '',
    fleteTon: 0,
    fleteZona: '',
    camion: '',
  };
};

export const lineaDeBanco = (cat: CatalogoTriturados): LineaBanco => ({
  uid: nuevoUid(), tipo: 'banco', precioM3: String(cat.material_banco.precio_m3_default || ''), m3: '',
});

export const lineaDeZona = (cat: CatalogoTriturados): LineaZona => ({
  uid: nuevoUid(),
  tipo: 'zona',
  zonaId: cat.zonas[0]?.id ?? '',
  productoId: cat.productos[0]?.id ?? '',
  viajes: 1,
});

/**
 * Con qué partida abre el cotizador cuando se llega desde una ficha del
 * catálogo ("Cotizar" en un tipo, 2026-10-22, Fase 4): el primer renglón
 * visible ligado a esa ficha. Vacío si el tabulador no la tiene; entonces
 * abre como siempre.
 */
export function lineasDeFicha(cat: CatalogoMaquinaria | CatalogoTriturados, fichaId: number): LineaCotizador[] {
  const liga = (r: { productos?: number[]; oculto?: boolean }) => !r.oculto && (r.productos ?? []).includes(fichaId);
  if (cat.tipo === 'maquinaria') {
    const e = cat.equipos.find(liga);
    if (e) return [lineaDeEquipo(e.id)];
    const s = cat.servicios.find(liga);
    return s ? [lineaDeServicio(cat, s.id)] : [];
  }
  const m = cat.productos.find(liga);
  return m ? [lineaDeMaterial(cat, m.id)] : [];
}

/** Desde cuántas toneladas lo calculado entra como «Pedido grande» (2026-11-27, igual que su mínimo). */
export const TONELADAS_PEDIDO_GRANDE = 100;
/** El servicio del tabulador de maquinaria con el que entra la carpeta calculada. */
export const SERVICIO_CARPETA = 'carpeta_asfaltica_normal';

/**
 * LO CALCULADO, COMO RENGLONES (2026-11-27). «Cotizar» en las calculadoras del
 * enlace abre el cotizador con lo que salió, según decidió el dueño: los
 * triturados, con menos de 100 t en total, «Por viaje a mi obra» (viajes de
 * `ton_por_viaje`, redondeados hacia arriba); con 100 t o más, «Pedido grande»
 * en tolva, con las toneladas redondeadas hacia arriba. La carpeta, como su
 * servicio por tonelada. Un material que el tabulador no tiene (o el del
 * conversor, que no dice cuál) entra sin material: se elige ahí. La zona del
 * viaje se toma del municipio en cuanto se escribe.
 */
export function lineasDePrellenado(
  cats: { maquinaria?: CatalogoMaquinaria | null; triturados?: CatalogoTriturados | null },
  pre: Array<{ id: string; t: number }>,
): LineaCotizador[] {
  const out: LineaCotizador[] = [];
  const carpeta = pre.filter((p) => p.id === 'carpeta' && p.t > 0);
  const maq = cats.maquinaria;
  if (carpeta.length && maq?.servicios.some((s) => s.id === SERVICIO_CARPETA && !s.oculto)) {
    const t = carpeta.reduce((a, p) => a + p.t, 0);
    const l = lineaDeServicio(maq, SERVICIO_CARPETA);
    out.push({ ...l, cantidad: Math.max(l.cantidad, Math.ceil(t)) });
  }
  const trit = pre.filter((p) => p.id !== 'carpeta' && p.t > 0);
  const cat = cats.triturados;
  if (trit.length && cat) {
    const existe = (id: string) => cat.productos.some((p) => p.id === id && !p.oculto && !p.en_obra);
    const total = trit.reduce((a, p) => a + p.t, 0);
    for (const p of trit) {
      const id = existe(p.id) ? p.id : '';
      if (total >= TONELADAS_PEDIDO_GRANDE) {
        out.push({ ...lineaDeMaterial(cat, id || 'custom'), toneladas: String(Math.ceil(p.t)), fleteTon: 0, fleteZona: '', camion: 'tolva' });
      } else {
        out.push({ ...lineaDeZona(cat), zonaId: '', productoId: id, viajes: Math.max(1, Math.ceil(p.t / (cat.ton_por_viaje || 20))) });
      }
    }
  }
  return out;
}

// ---- conversión ----

/**
 * De lo que se edita a lo que entiende el motor.
 *
 * Fuente ÚNICA: la usa el cálculo en vivo de la pantalla y el envío al
 * servidor. Si fueran dos conversiones, la vista previa y lo que se guarda
 * podrían diferir en un decimal — y ese decimal es una queja del cliente.
 */
export function aPartidas(lineas: LineaCotizador[]): PartidaCotizador[] {
  return lineas.map((l): PartidaCotizador => ({ ...aPartida(l), ...textosDe(l) }) as PartidaCotizador);
}

/** Los textos escritos a mano de la línea (2026-12-10): solo los que tienen algo. */
function textosDe(l: LineaCotizador): { concepto?: string; concepto_flete?: string } {
  const c = l.concepto?.trim();
  const f = 'conceptoFlete' in l ? l.conceptoFlete?.trim() : undefined;
  return { ...(c ? { concepto: c } : {}), ...(f ? { concepto_flete: f } : {}) };
}

function aPartida(l: LineaCotizador): PartidaCotizador {
  switch (l.tipo) {
    case 'equipo':
      return {
        tipo: 'equipo',
        id: l.id,
        dias: l.dias,
        horas: l.horas,
        cantidad: l.cantidad,
        precio_hora: num(l.precioHora) || null,
        ...(l.flete ? { flete: l.flete } : {}),
        ...(l.id === EQUIPO_A_MANO ? { nombre: (l.nombre ?? '').trim() } : {}),
      };
    case 'servicio':
      return {
        tipo: 'servicio', id: l.id, precio: num(l.precio), cantidad: l.cantidad,
        ...(l.zona ? { zona: l.zona } : {}),
        ...(l.id === SERVICIO_A_MANO ? { nombre: l.nombre.trim(), unidad: l.unidad || 'servicio', ...(l.categoria ? { categoria: l.categoria } : {}), ...(l.entrega?.trim() ? { entrega: l.entrega.trim() } : {}) } : {}),
      };
    case 'material':
      return {
        tipo: 'material',
        id: l.id,
        nombre: l.nombre.trim(),
        precio: num(l.precio),
        toneladas: num(l.toneladas),
        flete_ton: l.fleteTon,
        flete_zona: l.fleteZona.trim(),
        ...(l.camion ? { camion: l.camion } : {}),
      };
    case 'banco':
      return { tipo: 'banco', precio_m3: num(l.precioM3), m3: num(l.m3) };
    case 'zona':
    default:
      return { tipo: 'zona', zona_id: l.zonaId, producto_id: l.productoId, viajes: l.viajes, ...(l.precio ? { precio: l.precio } : {}) };
  }
}

/** Rehidrata una cotización guardada para volver a editarla. */
export function aLineas(partidas: PartidaCotizador[]): LineaCotizador[] {
  return partidas.map((p): LineaCotizador => {
    const t = p as { concepto?: string; concepto_flete?: string };
    const textos = { ...(t.concepto ? { concepto: t.concepto } : {}), ...(t.concepto_flete && (p.tipo === 'equipo' || p.tipo === 'material') ? { conceptoFlete: t.concepto_flete } : {}) };
    return { ...aLinea(p), ...textos } as LineaCotizador;
  });
}

function aLinea(p: PartidaCotizador): LineaCotizador {
  switch (p.tipo) {
    case 'equipo':
      return {
        uid: nuevoUid(), tipo: 'equipo', id: p.id,
        dias: p.dias ?? 0, horas: p.horas ?? 0, cantidad: p.cantidad ?? 1,
        precioHora: p.precio_hora ? String(p.precio_hora) : '',
        flete: p.flete ?? null,
        ...(p.id === EQUIPO_A_MANO ? { nombre: p.nombre ?? '' } : {}),
      };
    case 'servicio':
      return { uid: nuevoUid(), tipo: 'servicio', id: p.id, precio: p.precio ? String(p.precio) : '', cantidad: p.cantidad ?? 1, zona: p.zona ?? '', nombre: p.nombre ?? '', unidad: p.unidad ?? '', ...(p.categoria ? { categoria: p.categoria } : {}), ...(p.entrega ? { entrega: p.entrega } : {}) };
    case 'material':
      return {
        uid: nuevoUid(), tipo: 'material', id: p.id, nombre: p.nombre ?? '',
        precio: String(p.precio ?? ''), toneladas: String(p.toneladas ?? ''),
        fleteTon: p.flete_ton ?? 0, fleteZona: p.flete_zona ?? '', camion: p.camion ?? '',
      };
    case 'banco':
      return { uid: nuevoUid(), tipo: 'banco', precioM3: String(p.precio_m3 ?? ''), m3: String(p.m3 ?? '') };
    case 'zona':
    default:
      return { uid: nuevoUid(), tipo: 'zona', zonaId: p.zona_id, productoId: p.producto_id, viajes: p.viajes ?? 1, precio: p.precio ?? null };
  }
}

/** Los datos de contacto y obra que acompañan a la cotización. */
export interface ContextoCotizador {
  cliente: string;
  obra: string;
  atencion: string;
  municipio: string;
  correo: string;
  telefono: string;
  notas: string;
  /**
   * En el sitio (2026-10-23): la empresa y la obra elegidas de las de su
   * cuenta (null = otra empresa / obra nueva) y la dirección de la obra nueva.
   * El panel no las usa.
   */
  clienteId: number | null;
  obraId: number | null;
  direccion: string;
  /** Sitio (2026-10-23): fecha de inicio del servicio o de entrega, AAAA-MM-DD. */
  fecha: string;
  /** Triturados con flete (2026-10-29): la ubicación de la obra en Google Maps, para medir el flete. */
  ubicacion: string;
  /**
   * Sitio (2026-11-27): el punto exacto de la obra que marcó el cliente con
   * «Usar mi ubicación» o en el mapa. Opcional; no sale impreso. La API lo
   * guarda en la obra, y de ahí lo toman el operador y los mapas del panel.
   */
  punto: PuntoObra | null;
}

/** Un punto en el mapa, en grados. */
export interface PuntoObra { lat: number; lng: number }

/** El enlace de Google Maps de un punto: llena solo la ubicación que piden los triturados con flete. */
export const enlaceDePunto = (p: PuntoObra) => `https://www.google.com/maps?q=${p.lat.toFixed(6)},${p.lng.toFixed(6)}`;

export const CONTEXTO_VACIO: ContextoCotizador = {
  cliente: '', obra: '', atencion: '', municipio: '', correo: '', telefono: '', notas: '',
  clienteId: null, obraId: null, direccion: '', fecha: '', ubicacion: '', punto: null,
};

/** Un cliente registrado, para el cotizador del panel (GET admin/quoter/clientes). */
export interface ClientePanel {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
}

/** Una empresa de la cuenta con sus obras (GET /quotes/mis-obras). */
export interface EmpresaCliente {
  id: number;
  name: string;
  sites: Array<{ id: number; name: string; address: string | null; municipality: string | null }>;
}
