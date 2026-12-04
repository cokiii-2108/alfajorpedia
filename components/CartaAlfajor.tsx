'use client';

import { useEffect, useState } from 'react';
import { resolverImagenAlfajor, resolverLogoMarca } from '@/lib/medios';

export type RarezaAlfajor = 'comun' | 'poco_comun' | 'raro' | 'mitico' | 'legendario';

export type ColorAcentoApp = 'ambar' | 'azul' | 'esmeralda' | 'violeta' | 'carmesi';

export type AlfajorCardData = {
  id: string;
  nombre: string;
  marca: string;
  provincia: string;
  cobertura: string;
  relleno: string;
  rareza: string;
  descripcion_corta: string;
  imagen_url?: string | null;
  peso_gramos?: number | null;
  calorias_kcal?: number | null;
};

export const CONFIG_RAREZA: Record<
  RarezaAlfajor,
  {
    etiqueta: string;
    estrellas: string;
    marcoCarta: string;
    fondoCarta: string;
    marcoArte: string;
    badge: string;
    siglaBg: string;
  }
> = {
  comun: {
    etiqueta: 'Común',
    estrellas: '★',
    marcoCarta: 'border-stone-400/65 hover:border-stone-300',
    fondoCarta: 'from-stone-900 via-neutral-900 to-stone-950',
    marcoArte: 'border-stone-500/35 from-stone-800/40 via-neutral-900 to-stone-950',
    badge: 'bg-stone-700/80 text-stone-100 border-stone-400/40',
    siglaBg: 'bg-stone-700/90 text-stone-100 border-stone-400/40',
  },
  poco_comun: {
    etiqueta: 'Poco Común',
    estrellas: '★★',
    marcoCarta: 'border-emerald-500/70 hover:border-emerald-400 shadow-sm shadow-emerald-950/60',
    fondoCarta: 'from-emerald-950/65 via-neutral-900 to-neutral-950',
    marcoArte: 'border-emerald-500/40 from-emerald-900/35 via-neutral-900 to-emerald-950/50',
    badge: 'bg-emerald-900/80 text-emerald-200 border-emerald-400/50',
    siglaBg: 'bg-emerald-900/90 text-emerald-200 border-emerald-400/40',
  },
  raro: {
    etiqueta: 'Raro',
    estrellas: '★★★',
    marcoCarta: 'border-sky-500/75 hover:border-sky-400 shadow-md shadow-sky-950/60',
    fondoCarta: 'from-sky-950/70 via-neutral-900 to-neutral-950',
    marcoArte: 'border-sky-400/45 from-sky-900/35 via-neutral-900 to-sky-950/50',
    badge: 'bg-sky-900/80 text-sky-200 border-sky-400/50',
    siglaBg: 'bg-sky-900/90 text-sky-200 border-sky-400/40',
  },
  mitico: {
    etiqueta: 'Mítico',
    estrellas: '★★★★',
    marcoCarta: 'border-purple-400/85 hover:border-purple-300 shadow-md shadow-purple-900/30',
    fondoCarta: 'from-purple-950/75 via-neutral-900 to-neutral-950',
    marcoArte: 'border-purple-400/50 from-purple-900/40 via-fuchsia-950/25 to-neutral-950',
    badge: 'bg-purple-900/85 text-purple-100 border-purple-300/50',
    siglaBg: 'bg-purple-900/90 text-purple-100 border-purple-400/40',
  },
  legendario: {
    etiqueta: 'Legendario',
    estrellas: '★★★★★',
    marcoCarta: 'border-amber-400 hover:border-amber-200 shadow-lg shadow-amber-500/20',
    fondoCarta: 'from-amber-950/80 via-neutral-900 to-neutral-950',
    marcoArte: 'border-amber-300/60 from-amber-800/35 via-orange-950/25 to-neutral-950',
    badge: 'bg-amber-500/20 text-amber-200 border-amber-300/60',
    siglaBg: 'bg-amber-500/20 text-amber-200 border-amber-300/50',
  },
};

export function formatearTituloCarta(nombre: string): string {
  const limpio = nombre.replace(/^alfajor\s+/i, '').trim();
  return limpio.length > 0 ? limpio : nombre;
}

export function normalizarRareza(rareza: string): RarezaAlfajor {
  const limpia = rareza.toLowerCase().trim();
  if (limpia === 'poco_comun' || limpia === 'poco común') return 'poco_comun';
  if (limpia === 'raro') return 'raro';
  if (limpia === 'mitico' || limpia === 'mítico') return 'mitico';
  if (limpia === 'legendario') return 'legendario';
  return 'comun';
}

function obtenerLogoMarca(marca: string): string {
  const palabras = marca
    .trim()
    .split(/\s+/)
    .filter((p) => !['de', 'del', 'la', 'el', 'los', 'las', 'y'].includes(p.toLowerCase()));
  if (palabras.length === 0) return marca.slice(0, 2).toUpperCase();
  if (palabras.length === 1) return palabras[0].slice(0, 2).toUpperCase();
  return `${palabras[0][0]}${palabras[1][0]}`.toUpperCase();
}

function estimarNutricion(alfajor: AlfajorCardData) {
  const peso = alfajor.peso_gramos ?? (alfajor.nombre.toLowerCase().includes('triple') ? 75 : 55);
  const kcal = alfajor.calorias_kcal ?? Math.round(peso * 4.1);
  const carbos = Math.round(peso * 0.56);
  const azucares = Math.round(peso * 0.34);
  const proteinas = Math.max(2, Math.round(peso * 0.06));
  const grasas = Math.max(4, Math.round(peso * 0.18));

  return {
    porcion: `${peso} g (1 unidad)`,
    kcal: `${kcal} kcal`,
    carbos: `${carbos} g`,
    azucares: `${azucares} g`,
    proteinas: `${proteinas} g`,
    grasas: `${grasas} g`,
  };
}

export function CartaAlfajor({
  alfajor,
  fechaProbado,
  onEliminarProbado,
}: {
  alfajor: AlfajorCardData;
  fechaProbado?: string;
  onEliminarProbado?: (alfajorId: string) => void;
}) {
  const [volteada, setVolteada] = useState(false);
  const [errorLogo, setErrorLogo] = useState(false);
  const [errorImagen, setErrorImagen] = useState(false);

  const clave = normalizarRareza(alfajor.rareza);
  const cfg = CONFIG_RAREZA[clave];
  const tituloCorto = formatearTituloCarta(alfajor.nombre);
  const logoCorto = obtenerLogoMarca(alfajor.marca);
  const nut = estimarNutricion(alfajor);

  const logoUrl = resolverLogoMarca(alfajor.marca);
  const imagenUrl = resolverImagenAlfajor(alfajor);

  useEffect(() => {
    setErrorLogo(false);
    setErrorImagen(false);
  }, [alfajor.id, alfajor.marca, alfajor.imagen_url]);

  const mostrarLogoImagen = Boolean(logoUrl) && !errorLogo;
  const mostrarImagenCentral = Boolean(imagenUrl) && !errorImagen;

  return (
    <div
      className="h-[430px] w-full cursor-pointer select-none [perspective:1200px]"
      onClick={() => setVolteada((prev) => !prev)}
      title="Clic para girar la carta y ver la información nutricional"
    >
      <div
        className={`relative h-full w-full transition-transform duration-500 [transform-style:preserve-3d] ${
          volteada ? '[transform:rotateY(180deg)]' : ''
        }`}
      >
        {/* FRENTE DE LA CARTA */}
        <article
          className={`absolute inset-0 rounded-2xl border-2 bg-gradient-to-b ${cfg.fondoCarta} ${cfg.marcoCarta} p-3.5 flex flex-col justify-between transition-colors [backface-visibility:hidden]`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wide mb-2">
              <span className="truncate rounded-md bg-black/45 px-2 py-0.5 text-neutral-200 border border-white/10">
                📍 {alfajor.provincia}
              </span>
              <span
                title={alfajor.marca}
                className={`shrink-0 inline-flex items-center justify-center gap-1 rounded-md px-2 py-0.5 border font-extrabold tracking-wider ${
                  mostrarLogoImagen
                    ? 'bg-white/95 text-neutral-900 border-white/60'
                    : cfg.siglaBg
                }`}
              >
                {mostrarLogoImagen ? (
                  <img
                    src={logoUrl!}
                    alt={`Logo ${alfajor.marca}`}
                    onError={() => setErrorLogo(true)}
                    className="h-4 w-auto max-w-[64px] object-contain"
                  />
                ) : (
                  <>
                    <span>🏷️</span>
                    <span>{logoCorto}</span>
                  </>
                )}
              </span>
            </div>

            <div
              className={`relative h-36 w-full rounded-xl border bg-gradient-to-br ${cfg.marcoArte} flex items-center justify-center overflow-hidden mb-3`}
            >
              {mostrarImagenCentral ? (
                <img
                  src={imagenUrl!}
                  alt={tituloCorto}
                  onError={() => setErrorImagen(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="text-center px-3">
                  <div className="text-3xl mb-1">🍪</div>
                  <p className="text-[11px] font-medium text-neutral-200 line-clamp-1">
                    {alfajor.relleno}
                  </p>
                  <p className="text-[10px] text-neutral-400 line-clamp-1">
                    {alfajor.cobertura}
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-start justify-between gap-2 mb-2.5">
              <h2 className="text-base font-bold leading-snug text-white line-clamp-2">
                {tituloCorto}
              </h2>
              <span
                className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${cfg.badge}`}
                title={cfg.etiqueta}
              >
                {cfg.estrellas} {cfg.etiqueta}
              </span>
            </div>

            <div className="rounded-xl bg-black/30 border border-white/10 px-2.5 py-2 text-[11px] space-y-1">
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400 shrink-0">Relleno:</span>
                <span className="text-neutral-100 font-medium text-right truncate">
                  {alfajor.relleno}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400 shrink-0">Cobertura:</span>
                <span className="text-neutral-100 font-medium text-right truncate">
                  {alfajor.cobertura}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-neutral-400 shrink-0">Origen:</span>
                <span className="text-neutral-100 font-medium text-right truncate">
                  {alfajor.provincia}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-white/10 pt-2 flex flex-col justify-between gap-1.5">
            <p className="text-xs leading-relaxed text-neutral-300 line-clamp-2">
              {alfajor.descripcion_corta}
            </p>
            <div className="flex items-center justify-between text-[10px] text-neutral-400">
              <span>{fechaProbado ? `Probado: ${fechaProbado}` : ''}</span>
              <span className="uppercase tracking-wider text-right">
                Clic para ver dorso ↻
              </span>
            </div>
          </div>
        </article>

        {/* DORSO DE LA CARTA: Nombre completo, Marca completa, Tabla Nutricional y Eliminar */}
        <article
          className={`absolute inset-0 rounded-2xl border-2 bg-gradient-to-b ${cfg.fondoCarta} ${cfg.marcoCarta} p-3.5 flex flex-col justify-between [transform:rotateY(180deg)] [backface-visibility:hidden]`}
        >
          <div className="space-y-2.5">
            <div className="rounded-xl bg-black/45 border border-white/10 p-2.5 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-neutral-400">
                  Alfajor &amp; Marca
                </p>
                <h3 className="text-sm font-extrabold text-white leading-tight mt-0.5 truncate">
                  {alfajor.nombre}
                </h3>
                <p className="text-xs font-semibold text-amber-300 mt-0.5 truncate">
                  Marca: {alfajor.marca}
                </p>
              </div>

              {onEliminarProbado && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onEliminarProbado(alfajor.id);
                  }}
                  title="Eliminar este registro de probados"
                  className="shrink-0 rounded-lg bg-red-950/80 hover:bg-red-800/80 text-red-200 border border-red-500/40 px-2 py-1 text-[10px] font-bold transition cursor-pointer"
                >
                  🗑️ Eliminar
                </button>
              )}
            </div>

            <div className="rounded-xl bg-black/35 border border-white/10 overflow-hidden">
              <div className="px-2.5 py-1.5 bg-white/5 border-b border-white/10 flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white">
                  Información Nutricional
                </span>
                <span className="text-[10px] text-neutral-400">Ref. porción</span>
              </div>

              <table className="w-full text-[11px] border-collapse">
                <tbody className="divide-y divide-white/10">
                  <tr>
                    <td className="px-2.5 py-1 text-neutral-400">Porción</td>
                    <td className="px-2.5 py-1 text-right font-semibold text-neutral-100">
                      {nut.porcion}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-1 text-neutral-400">Valor energético</td>
                    <td className="px-2.5 py-1 text-right font-semibold text-amber-200">
                      {nut.kcal}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-1 text-neutral-400">Carbohidratos</td>
                    <td className="px-2.5 py-1 text-right font-medium text-neutral-100">
                      {nut.carbos}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-1 text-neutral-400">Azúcares</td>
                    <td className="px-2.5 py-1 text-right font-medium text-neutral-100">
                      {nut.azucares}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-1 text-neutral-400">Proteínas</td>
                    <td className="px-2.5 py-1 text-right font-medium text-neutral-100">
                      {nut.proteinas}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-2.5 py-1 text-neutral-400">Grasas totales</td>
                    <td className="px-2.5 py-1 text-right font-medium text-neutral-100">
                      {nut.grasas}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-2 text-[10px] text-neutral-400">
            <span>
              {cfg.estrellas} {cfg.etiqueta} · {alfajor.provincia}
            </span>
            <span className="uppercase tracking-wider text-amber-200/90">
              Clic para girar ↺
            </span>
          </div>
        </article>
      </div>
    </div>
  );
}