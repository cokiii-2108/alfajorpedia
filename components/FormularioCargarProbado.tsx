'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlfajorCardData,
  CartaAlfajor,
  CONFIG_RAREZA,
  formatearTituloCarta,
  normalizarRareza,
  RarezaAlfajor,
} from '@/components/CartaAlfajor';

export const JURISDICCIONES_ARGENTINA: string[] = [
  'Buenos Aires',
  'Catamarca',
  'Chaco',
  'Chubut',
  'Ciudad Autónoma de Buenos Aires',
  'Córdoba',
  'Corrientes',
  'Entre Ríos',
  'Formosa',
  'Jujuy',
  'La Pampa',
  'La Rioja',
  'Mendoza',
  'Misiones',
  'Neuquén',
  'Río Negro',
  'Salta',
  'San Juan',
  'San Luis',
  'Santa Cruz',
  'Santa Fe',
  'Santiago del Estero',
  'Tierra del Fuego',
  'Tucumán',
];

type FormularioCargarProbadoProps = {
  alfajores: AlfajorCardData[];
  idsDesbloqueados: Set<string>;
  onGuardarProbado: (alfajorId: string, fechaProbado: string) => void;
};

const ESTILOS_ANIMACION_RAREZA: Record<
  RarezaAlfajor,
  {
    halo: string;
    burstColor: string;
    anillo: string;
    textoRareza: string;
    subtituloAnimacion: string;
    particulas: string[];
    conShimmer: boolean;
  }
> = {
  comun: {
    halo: 'from-stone-400/25 via-stone-700/10 to-transparent',
    burstColor: 'bg-stone-300/30',
    anillo: 'border-stone-400/70 shadow-[0_0_35px_rgba(168,162,158,0.25)]',
    textoRareza: 'text-stone-200',
    subtituloAnimacion: 'Nuevo alfajor sumado a tu colección.',
    particulas: ['✦', '🍪', '✦'],
    conShimmer: false,
  },
  poco_comun: {
    halo: 'from-emerald-400/30 via-teal-500/15 to-transparent',
    burstColor: 'bg-emerald-400/35',
    anillo: 'border-emerald-400/85 shadow-[0_0_45px_rgba(52,211,153,0.35)]',
    textoRareza: 'text-emerald-300',
    subtituloAnimacion: 'Carta Poco Común revelada.',
    particulas: ['✦', '✨', '✦', '✨'],
    conShimmer: false,
  },
  raro: {
    halo: 'from-sky-400/35 via-cyan-500/15 to-transparent',
    burstColor: 'bg-sky-400/40',
    anillo: 'border-sky-400 shadow-[0_0_55px_rgba(56,189,248,0.45)]',
    textoRareza: 'text-sky-300',
    subtituloAnimacion: '¡Destello azul! Desbloqueaste una carta Rara.',
    particulas: ['✦', '💎', '✨', '✦'],
    conShimmer: true,
  },
  mitico: {
    halo: 'from-purple-500/40 via-fuchsia-500/20 to-transparent',
    burstColor: 'bg-fuchsia-400/45',
    anillo: 'border-purple-400 shadow-[0_0_65px_rgba(192,132,252,0.55)]',
    textoRareza: 'text-purple-300',
    subtituloAnimacion: '¡Energía mística! Carta Mítica desbloqueada.',
    particulas: ['✦', '🔮', '✨', '💫', '✦'],
    conShimmer: true,
  },
  legendario: {
    halo: 'from-amber-400/50 via-orange-500/25 to-transparent',
    burstColor: 'bg-amber-300/55',
    anillo: 'border-amber-300 shadow-[0_0_80px_rgba(251,191,36,0.65)]',
    textoRareza: 'text-amber-300',
    subtituloAnimacion: '¡¡RESPLANDOR LEGENDARIO!! Joya máxima desbloqueada.',
    particulas: ['👑', '✨', '🌟', '💫', '✨', '⭐'],
    conShimmer: true,
  },
};

export function FormularioCargarProbado({
  alfajores,
  idsDesbloqueados,
  onGuardarProbado,
}: FormularioCargarProbadoProps) {
  const hoy = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [marcaSeleccionada, setMarcaSeleccionada] = useState<string>('todas');
  const [textoNombre, setTextoNombre] = useState<string>('');
  const [alfajorElegido, setAlfajorElegido] = useState<AlfajorCardData | null>(null);
  const [provinciaElegida, setProvinciaElegida] = useState<string>('');
  const [fechaProbado, setFechaProbado] = useState<string>(hoy);
  const [mostrarSugerencias, setMostrarSugerencias] = useState<boolean>(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  // Estado de animación en 2 fases: 'misterio' (espera toque) -> 'revelada'
  const [cartaAnimando, setCartaAnimando] = useState<{
    alfajor: AlfajorCardData;
    fecha: string;
    yaEstaba: boolean;
  } | null>(null);
  const [faseRevelacion, setFaseRevelacion] = useState<'misterio' | 'revelada'>('misterio');

  function revelarCartaManual() {
    setFaseRevelacion('revelada');
  }

  const marcasDisponibles = useMemo(() => {
    const setMarcas = new Set(alfajores.map((a) => a.marca).filter(Boolean));
    return Array.from(setMarcas).sort((a, b) => a.localeCompare(b, 'es'));
  }, [alfajores]);

  const provinciasDisponibles = useMemo(() => {
    const setProv = new Set<string>([...JURISDICCIONES_ARGENTINA]);
    for (const a of alfajores) {
      if (a.provincia && a.provincia.trim()) {
        setProv.add(a.provincia.trim());
      }
    }
    return Array.from(setProv).sort((a, b) => a.localeCompare(b, 'es'));
  }, [alfajores]);

  const sugerencias = useMemo(() => {
    const q = textoNombre.trim().toLowerCase();
    return alfajores
      .filter((item) => {
        const coincideMarca =
          marcaSeleccionada === 'todas' ||
          item.marca.toLowerCase() === marcaSeleccionada.toLowerCase();
        if (!coincideMarca) return false;
        if (!q) return marcaSeleccionada !== 'todas';
        const tituloLimpio = formatearTituloCarta(item.nombre).toLowerCase();
        return (
          item.nombre.toLowerCase().includes(q) ||
          tituloLimpio.includes(q) ||
          item.marca.toLowerCase().includes(q) ||
          item.relleno.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [alfajores, marcaSeleccionada, textoNombre]);

  useEffect(() => {
    if (alfajorElegido && !provinciaElegida) {
      setProvinciaElegida(alfajorElegido.provincia);
    }
  }, [alfajorElegido, provinciaElegida]);

  function seleccionarSugerencia(item: AlfajorCardData) {
    setAlfajorElegido(item);
    setTextoNombre(formatearTituloCarta(item.nombre));
    setMarcaSeleccionada(item.marca);
    setProvinciaElegida(item.provincia);
    setMostrarSugerencias(false);
    setErrorForm(null);
  }

  function handleCambioTexto(valor: string) {
    setTextoNombre(valor);
    setMostrarSugerencias(true);
    setErrorForm(null);

    if (
      alfajorElegido &&
      formatearTituloCarta(alfajorElegido.nombre).toLowerCase() !== valor.trim().toLowerCase() &&
      alfajorElegido.nombre.toLowerCase() !== valor.trim().toLowerCase()
    ) {
      setAlfajorElegido(null);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorForm(null);

    const candidato =
      alfajorElegido ??
      alfajores.find((a) => {
        const coincideMarca =
          marcaSeleccionada === 'todas' ||
          a.marca.toLowerCase() === marcaSeleccionada.toLowerCase();
        const q = textoNombre.trim().toLowerCase();
        if (!q) return false;
        return (
          coincideMarca &&
          (a.nombre.toLowerCase() === q || formatearTituloCarta(a.nombre).toLowerCase() === q)
        );
      }) ??
      null;

    if (!candidato) {
      setErrorForm('Seleccioná una variedad de la lista de sugerencias para registrar.');
      return;
    }

    if (!fechaProbado) {
      setErrorForm('Indicá la fecha en que probaste el alfajor.');
      return;
    }

    const alfajorFinal: AlfajorCardData = {
      ...candidato,
      provincia: provinciaElegida || candidato.provincia,
    };

    const yaEstaba = idsDesbloqueados.has(candidato.id);
    onGuardarProbado(candidato.id, fechaProbado);
    setFaseRevelacion('misterio');
    setCartaAnimando({
      alfajor: alfajorFinal,
      fecha: fechaProbado,
      yaEstaba,
    });
  }

  const rarezaAnim: RarezaAlfajor = cartaAnimando
    ? normalizarRareza(cartaAnimando.alfajor.rareza)
    : 'comun';
  const cfgAnim = CONFIG_RAREZA[rarezaAnim];
  const estiloAnim = ESTILOS_ANIMACION_RAREZA[rarezaAnim];

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-neutral-800 bg-neutral-900/75 p-5 sm:p-6 space-y-5"
      >
        <div className="border-b border-neutral-800 pb-3">
          <h2 className="text-xl font-extrabold text-white">Cargar Alfajor Probado</h2>
          <p className="text-xs sm:text-sm text-neutral-400 mt-1">
            Seleccioná la marca, escribí el nombre o variedad para ver sugerencias, elegí la
            provincia y la fecha en que lo probaste.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* 1. Marca */}
          <div className="space-y-1.5">
            <label
              htmlFor="marca-select"
              className="block text-xs font-bold uppercase tracking-wider text-neutral-300"
            >
              1. Marca
            </label>
            <select
              id="marca-select"
              value={marcaSeleccionada}
              onChange={(e) => {
                setMarcaSeleccionada(e.target.value);
                setAlfajorElegido(null);
                setMostrarSugerencias(true);
              }}
              className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            >
              <option value="todas">Todas las marcas</option>
              {marcasDisponibles.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Nombre / variedad con sugerencias sin rareza */}
          <div className="relative space-y-1.5">
            <label
              htmlFor="alfajor-buscar"
              className="block text-xs font-bold uppercase tracking-wider text-neutral-300"
            >
              2. Nombre o variedad
            </label>
            <input
              id="alfajor-buscar"
              type="text"
              autoComplete="off"
              value={textoNombre}
              onFocus={() => setMostrarSugerencias(true)}
              onChange={(e) => handleCambioTexto(e.target.value)}
              placeholder='Escribí para buscar (ej: "triple", "nuez", "frambuesa")...'
              className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-400"
            />

            {mostrarSugerencias && sugerencias.length > 0 && (
              <div className="absolute z-20 mt-1 w-full rounded-xl border border-neutral-700 bg-neutral-900 shadow-2xl overflow-hidden">
                <div className="px-3 py-1.5 text-[10px] uppercase tracking-wider text-neutral-400 bg-neutral-950/80 border-b border-neutral-800 flex justify-between">
                  <span>Sugerencias</span>
                  <span>Seleccionar</span>
                </div>
                <ul className="max-h-60 overflow-y-auto divide-y divide-neutral-800/80">
                  {sugerencias.map((item) => {
                    const yaDesb = idsDesbloqueados.has(item.id);
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => seleccionarSugerencia(item)}
                          className="w-full px-3.5 py-2.5 text-left hover:bg-amber-400/10 flex items-center justify-between gap-2 transition"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">
                              {formatearTituloCarta(item.nombre)}
                            </p>
                            <p className="text-xs text-neutral-400 truncate">
                              {item.marca} · {item.provincia}
                            </p>
                          </div>
                          {yaDesb && (
                            <span className="shrink-0 text-[10px] px-2 py-0.5 rounded-full bg-emerald-900/70 text-emerald-200 border border-emerald-500/40">
                              En álbum
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          {/* 3. Provincia (23 provincias + CABA) */}
          <div className="space-y-1.5">
            <label
              htmlFor="provincia-select"
              className="block text-xs font-bold uppercase tracking-wider text-neutral-300"
            >
              3. Provincia o jurisdicción
            </label>
            <select
              id="provincia-select"
              value={provinciaElegida}
              onChange={(e) => setProvinciaElegida(e.target.value)}
              className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            >
              <option value="">Seleccioná una provincia o CABA...</option>
              {provinciasDisponibles.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          {/* 4. Fecha en que se probó */}
          <div className="space-y-1.5">
            <label
              htmlFor="fecha-probado"
              className="block text-xs font-bold uppercase tracking-wider text-neutral-300"
            >
              4. Fecha en que se probó
            </label>
            <input
              id="fecha-probado"
              type="date"
              value={fechaProbado}
              max={hoy}
              onChange={(e) => setFechaProbado(e.target.value)}
              className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* Vista previa seleccionada sin revelar rareza */}
        {alfajorElegido && (
          <div className="rounded-xl border border-amber-400/35 bg-amber-400/5 p-3.5 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] uppercase tracking-wider text-amber-300 font-semibold">
                Listo para desbloquear
              </p>
              <p className="text-sm font-extrabold text-white mt-0.5">
                {formatearTituloCarta(alfajorElegido.nombre)}{' '}
                <span className="text-xs font-medium text-neutral-300">
                  ({alfajorElegido.marca} · {provinciaElegida || alfajorElegido.provincia})
                </span>
              </p>
            </div>
            <span className="text-xs font-semibold text-neutral-300">
              Rareza por revelar ✨
            </span>
          </div>
        )}

        {errorForm && (
          <div className="rounded-xl border border-red-700 bg-red-950/60 px-4 py-2.5 text-xs sm:text-sm text-red-200">
            {errorForm}
          </div>
        )}

        <div className="flex justify-end pt-1">
          <button
            type="submit"
            className="rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-sm px-5 py-2.5 transition shadow-md shadow-amber-500/15 cursor-pointer"
          >
            ✨ Guardar y Desbloquear Carta
          </button>
        </div>
      </form>

      {/* OVERLAY ANIMADO EN 2 FASES */}
      {cartaAnimando && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4 overflow-hidden"
          onClick={() => {
            if (faseRevelacion === 'revelada') setCartaAnimando(null);
          }}
        >
          {/* FASE 1: SOBRE / CARTA SELLADA — SE ABRE ÚNICAMENTE AL TOCAR */}
          {faseRevelacion === 'misterio' && (
            <div
              role="button"
              tabIndex={0}
              onClick={(e) => {
                e.stopPropagation();
                revelarCartaManual();
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  revelarCartaManual();
                }
              }}
              className="flex flex-col items-center justify-center space-y-5 cursor-pointer select-none focus:outline-none"
            >
              <div className="relative">
                <div className="absolute -inset-4 rounded-3xl bg-amber-400/20 blur-xl animate-pulse" />
                <div className="anim-carta-misterio relative w-64 h-96 rounded-2xl border-2 border-amber-300/80 bg-gradient-to-br from-neutral-900 via-amber-950/40 to-neutral-950 shadow-2xl flex flex-col items-center justify-between p-6 hover:border-amber-200 transition-colors">
                  <span className="text-[11px] font-extrabold uppercase tracking-[0.25em] text-amber-300">
                    AlfajorPedia
                  </span>

                  <div className="flex flex-col items-center space-y-3">
                    <div className="w-20 h-20 rounded-full border-2 border-amber-300/60 bg-amber-400/10 flex items-center justify-center text-4xl font-black text-amber-200 shadow-inner">
                      ?
                    </div>
                    <p className="text-xs font-extrabold uppercase tracking-widest text-amber-200">
                      Tocá para desbloquear
                    </p>
                  </div>

                  <span className="text-[10px] uppercase tracking-wider text-neutral-400">
                    Esperando tu toque
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* FASE 2: EXPLOSIÓN DE LUZ + GIRO 3D + BRILLO SEGÚN RAREZA */}
          {faseRevelacion === 'revelada' && (
            <div
              className={`relative max-w-sm w-full rounded-3xl border-2 bg-neutral-950/95 p-5 text-center space-y-4 ${estiloAnim.anillo}`}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Onda expansiva inicial */}
              <div
                className={`pointer-events-none absolute inset-0 rounded-3xl anim-burst ${estiloAnim.burstColor}`}
              />

              {/* Halo radial según rareza */}
              <div
                className={`pointer-events-none absolute inset-0 rounded-3xl bg-gradient-to-b ${estiloAnim.halo}`}
              />

              {/* Partículas flotantes alrededor */}
              <div className="pointer-events-none absolute inset-x-4 top-3 flex justify-between text-lg">
                {estiloAnim.particulas.map((p, idx) => (
                  <span
                    key={idx}
                    style={{ animationDelay: `${idx * 0.18}s` }}
                    className="anim-float select-none"
                  >
                    {p}
                  </span>
                ))}
              </div>

              <div className="relative z-10 space-y-1 pt-2">
                <p
                  className={`text-xs font-black uppercase tracking-widest ${estiloAnim.textoRareza}`}
                >
                  {cfgAnim.estrellas} {cfgAnim.etiqueta} {cfgAnim.estrellas}
                </p>
                <h3 className="text-xl font-black text-white">
                  {cartaAnimando.yaEstaba ? 'Registro actualizado' : '¡Carta Desbloqueada!'}
                </h3>
                <p className="text-xs text-neutral-300">{estiloAnim.subtituloAnimacion}</p>
              </div>

              {/* Carta revelándose con giro 3D + haz de brillo diagonal */}
              <div className="relative z-10 mx-auto w-full max-w-[290px] anim-carta-revelada">
                <div className="relative overflow-hidden rounded-2xl">
                  <CartaAlfajor
                    alfajor={cartaAnimando.alfajor}
                    fechaProbado={cartaAnimando.fecha}
                  />
                  {estiloAnim.conShimmer && (
                    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                      <div className="anim-shimmer h-full w-1/3 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
                    </div>
                  )}
                </div>
              </div>

              <div className="relative z-10 pt-1">
                <button
                  type="button"
                  onClick={() => setCartaAnimando(null)}
                  className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-sm py-2.5 transition cursor-pointer shadow-lg shadow-amber-500/20"
                >
                  Guardar en mi Álbum
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}