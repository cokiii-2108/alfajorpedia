'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  CartaAlfajor,
  AlfajorCardData,
  CONFIG_RAREZA,
  normalizarRareza,
  RarezaAlfajor,
} from '@/components/CartaAlfajor';
import {
  FormularioCargarProbado,
  JURISDICCIONES_ARGENTINA,
} from '@/components/FormularioCargarProbado';
import {
  ConfigPerfilSala,
  obtenerEstilosAcento,
  PanelCuentaYSala,
  PerfilUnicoUsuario,
} from '@/components/PanelCuentaYSala';

type SeccionSala = 'explorar' | 'cargar' | 'album' | 'sugerencias';

type RegistroProbado = {
  alfajorId: string;
  fechaProbado: string;
  sala?: string;
};

type SugerenciaItem = {
  id: string;
  nombre: string;
  marca: string;
  provincia: string;
  detalle: string;
  fecha: string;
  sala?: string;
};

const STORAGE_KEY_PROBADOS = 'alfajorpedia_probados_v1';
const STORAGE_KEY_SUGERENCIAS = 'alfajorpedia_sugerencias_v1';
const STORAGE_KEY_CONFIG = 'alfajorpedia_config_v1';
const STORAGE_KEY_ACTIVO_CONFIRMADO = 'alfajorpedia_sesion_perfil_ok_v1';
const STORAGE_KEY_SESION_ACTIVA = 'alfajorpedia_correo_autenticado_v1';
const STORAGE_KEY_PERFILES_POR_MAIL = 'alfajorpedia_perfiles_unicos_v1';

const CONFIG_INICIAL: ConfigPerfilSala = {
  apodo: 'Explorador',
  salaNombre: 'Sala General',
  acento: 'ambar',
  modo: 'oscuro',
};

const ORDEN_RAREZAS: RarezaAlfajor[] = [
  'comun',
  'poco_comun',
  'raro',
  'mitico',
  'legendario',
];

const SECCIONES_SALA: { id: SeccionSala; etiqueta: string; icono: string }[] = [
  { id: 'explorar', etiqueta: 'Explorar', icono: '🗺️' },
  { id: 'cargar', etiqueta: 'Cargar Probado', icono: '➕' },
  { id: 'album', etiqueta: 'Mi Álbum', icono: '📖' },
  { id: 'sugerencias', etiqueta: 'Sugerencias', icono: '💡' },
];

export default function HomePage() {
  const [accesoListo, setAccesoListo] = useState<boolean>(false);
  const [usuarioAuthId, setUsuarioAuthId] = useState<string | null>(null);
  const [emailAutenticado, setEmailAutenticado] = useState('');
  const [proveedorAutenticado, setProveedorAutenticado] = useState('');
  const [verificandoSesionGlobal, setVerificandoSesionGlobal] = useState(true);
  const [enLobbySalas, setEnLobbySalas] = useState<boolean>(true);
  const [seccionSalaActiva, setSeccionSalaActiva] = useState<SeccionSala>('explorar');
  const [editandoPerfil, setEditandoPerfil] = useState<boolean>(false);
  const [menuPerfilAbierto, setMenuPerfilAbierto] = useState<boolean>(false);

  const [alfajores, setAlfajores] = useState<AlfajorCardData[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [config, setConfig] = useState<ConfigPerfilSala>(CONFIG_INICIAL);
  const [correoSesion, setCorreoSesion] = useState<string>('');
  const [bioActual, setBioActual] = useState<string>('');
  const [probados, setProbados] = useState<RegistroProbado[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [rarezaSeleccionada, setRarezaSeleccionada] = useState<'todas' | RarezaAlfajor>('todas');
  const [provinciaSeleccionada, setProvinciaSeleccionada] = useState('todas');

  const [sugerencias, setSugerencias] = useState<SugerenciaItem[]>([]);
  const [sugNombre, setSugNombre] = useState('');
  const [sugMarca, setSugMarca] = useState('');
  const [sugProvincia, setSugProvincia] = useState('');
  const [sugDetalle, setSugDetalle] = useState('');
  const [sugMensaje, setSugMensaje] = useState<string | null>(null);
  const [sugError, setSugError] = useState<string | null>(null);
  const [enviandoSug, setEnviandoSugerencia] = useState(false);

  useEffect(() => {
    let activo = true;
    let eventoAuthRecibido = false;

    function aplicarSesion(session: {
      user: {
        id: string;
        email?: string;
        app_metadata?: { provider?: string };
        identities?: Array<{ provider?: string }>;
      };
    } | null) {
      if (!activo) return;

      if (session) {
        setUsuarioAuthId(session.user.id);
        setEmailAutenticado(session.user.email ?? '');
        setProveedorAutenticado(
          session.user.app_metadata?.provider ??
            session.user.identities?.[0]?.provider ??
            ''
        );
      } else {
        setUsuarioAuthId(null);
        setEmailAutenticado('');
        setProveedorAutenticado('');
        setAccesoListo(false);
        setCorreoSesion('');
        setBioActual('');
        setEnLobbySalas(true);
        setEditandoPerfil(false);
        setMenuPerfilAbierto(false);
      }

      setVerificandoSesionGlobal(false);
    }

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      eventoAuthRecibido = true;
      aplicarSesion(session);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!activo || eventoAuthRecibido) return;

      if (error) {
        console.error('Error recuperando la sesión:', error.message);
        aplicarSesion(null);
        return;
      }

      aplicarSesion(data.session);
    });

    return () => {
      activo = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    try {
      const cfgGuardada = localStorage.getItem(STORAGE_KEY_CONFIG);
      if (cfgGuardada) {
        const parsed = JSON.parse(cfgGuardada);
        setConfig({ ...CONFIG_INICIAL, ...parsed });
      }
      const mailGuardado = (localStorage.getItem(STORAGE_KEY_SESION_ACTIVA) || '')
        .trim()
        .toLowerCase();
      if (mailGuardado) {
        setCorreoSesion(mailGuardado);
        const rawPerfiles = localStorage.getItem(STORAGE_KEY_PERFILES_POR_MAIL);
        if (rawPerfiles) {
          const perfiles = JSON.parse(rawPerfiles) as Record<string, PerfilUnicoUsuario>;
          if (perfiles[mailGuardado]?.bio) {
            setBioActual(perfiles[mailGuardado].bio);
          }
        }
      }
      const guardado = localStorage.getItem(STORAGE_KEY_PROBADOS);
      if (guardado) {
        const parsed = JSON.parse(guardado);
        if (Array.isArray(parsed)) {
          setProbados(parsed);
        }
      }
      const guardadoSug = localStorage.getItem(STORAGE_KEY_SUGERENCIAS);
      if (guardadoSug) {
        const parsedSug = JSON.parse(guardadoSug);
        if (Array.isArray(parsedSug)) {
          setSugerencias(parsedSug);
        }
      }
    } catch {
      // Ignorar errores de lectura de storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
    } catch {
      // Ignorar errores de escritura
    }
  }, [config]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PROBADOS, JSON.stringify(probados));
    } catch {
      // Ignorar errores de escritura
    }
  }, [probados]);

  useEffect(() => {
    async function cargarAlfajores() {
      setLoading(true);
      setErrorMsg(null);

      const { data, error } = await supabase
        .from('alfajores')
        .select('id, nombre, marca, provincia, cobertura, relleno, rareza, descripcion_corta, imagen_url')
        .order('nombre', { ascending: true });

      if (error) {
        setErrorMsg(error.message);
      } else {
        setAlfajores(data ?? []);
      }
      setLoading(false);
    }

    cargarAlfajores();
  }, []);

  function handlePerfilConfirmado(perfil: PerfilUnicoUsuario) {
    setConfig((prev) => ({
      ...prev,
      apodo: perfil.apodo,
      acento: perfil.acento,
      modo: perfil.modo,
    }));
    setCorreoSesion(perfil.identificadorEmail);
    setBioActual(perfil.bio || '');
    setAccesoListo(true);
    setEnLobbySalas(true);
    setEditandoPerfil(false);
    setMenuPerfilAbierto(false);
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVO_CONFIRMADO, '1');
    } catch {
      // Ignorar error
    }
  }

  async function handleSolicitarResincronizacion(opciones?: {
    reiniciarAcceso?: boolean;
    limpiarUsuarioPrevio?: boolean;
  }) {
    const { data, error } = await supabase.auth.getSession();

    if (error) {
      throw error;
    }

    const session = data.session;

    if (session) {
      setUsuarioAuthId(session.user.id);
      setEmailAutenticado(session.user.email ?? '');
      setProveedorAutenticado(
        session.user.app_metadata?.provider ??
          session.user.identities?.[0]?.provider ??
          ''
      );
    } else {
      setUsuarioAuthId(null);
      setEmailAutenticado('');
      setProveedorAutenticado('');
    }

    if (opciones?.reiniciarAcceso) {
      setAccesoListo(false);
    }

    if (opciones?.limpiarUsuarioPrevio) {
      setCorreoSesion('');
      setBioActual('');
    }

    setVerificandoSesionGlobal(false);
  }

  function handleConfigActualizadaDesdePanel(next: ConfigPerfilSala) {
    setConfig(next);
    try {
      const mail = (localStorage.getItem(STORAGE_KEY_SESION_ACTIVA) || '').trim().toLowerCase();
      if (mail) {
        setCorreoSesion(mail);
        const rawPerfiles = localStorage.getItem(STORAGE_KEY_PERFILES_POR_MAIL);
        if (rawPerfiles) {
          const perfiles = JSON.parse(rawPerfiles) as Record<string, PerfilUnicoUsuario>;
          if (perfiles[mail]) {
            setBioActual(perfiles[mail].bio || '');
          }
        }
      }
    } catch {
      // Ignorar error
    }
  }

  async function handleCerrarAcceso() {
    const { error } = await supabase.auth.signOut();

    if (error) {
      console.error('Error al cerrar sesión:', error.message);
    }

    setAccesoListo(false);
    setUsuarioAuthId(null);
    setEmailAutenticado('');
    setProveedorAutenticado('');
    setCorreoSesion('');
    setBioActual('');
    setEnLobbySalas(true);
    setEditandoPerfil(false);
    setMenuPerfilAbierto(false);

    try {
      localStorage.removeItem(STORAGE_KEY_ACTIVO_CONFIRMADO);
      localStorage.removeItem(STORAGE_KEY_SESION_ACTIVA);
    } catch {
      // Ignorar error
    }
  }

  const probadosEnSala = useMemo(() => {
    return probados.filter((reg) => (reg.sala || 'Sala General') === config.salaNombre);
  }, [probados, config.salaNombre]);

  const mapaProbados = useMemo(() => {
    const map = new Map<string, string>();
    for (const reg of probadosEnSala) {
      map.set(reg.alfajorId, reg.fechaProbado);
    }
    return map;
  }, [probadosEnSala]);

  const alfajoresDesbloqueados = useMemo(
    () => alfajores.filter((a) => mapaProbados.has(a.id)),
    [alfajores, mapaProbados]
  );

  const resumenProvincias = useMemo(() => {
    const stats = new Map<string, { provincia: string; total: number; desbloqueados: number }>();

    for (const jur of JURISDICCIONES_ARGENTINA) {
      stats.set(jur, { provincia: jur, total: 0, desbloqueados: 0 });
    }

    for (const item of alfajores) {
      const prov = item.provincia?.trim() || 'Buenos Aires';
      const actual = stats.get(prov) ?? {
        provincia: prov,
        total: 0,
        desbloqueados: 0,
      };
      actual.total += 1;
      if (mapaProbados.has(item.id)) {
        actual.desbloqueados += 1;
      }
      stats.set(prov, actual);
    }

    return Array.from(stats.values()).sort((a, b) => a.provincia.localeCompare(b.provincia, 'es'));
  }, [alfajores, mapaProbados]);

  const conteoRarezasDesbloqueadas = useMemo(() => {
    const base: Record<RarezaAlfajor, number> = {
      comun: 0,
      poco_comun: 0,
      raro: 0,
      mitico: 0,
      legendario: 0,
    };
    for (const item of alfajoresDesbloqueados) {
      base[normalizarRareza(item.rareza)] += 1;
    }
    return base;
  }, [alfajoresDesbloqueados]);

  const baseCartasSeccion = useMemo(() => {
    if (seccionSalaActiva === 'album' || seccionSalaActiva === 'explorar') {
      return alfajoresDesbloqueados;
    }
    return [];
  }, [seccionSalaActiva, alfajoresDesbloqueados]);

  const cartasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return baseCartasSeccion.filter((item) => {
      const rarezaItem = normalizarRareza(item.rareza);
      const coincideRareza =
        rarezaSeleccionada === 'todas' || rarezaItem === rarezaSeleccionada;
      const coincideProvincia =
        provinciaSeleccionada === 'todas' || item.provincia === provinciaSeleccionada;
      const coincideTexto =
        !q ||
        item.nombre.toLowerCase().includes(q) ||
        item.marca.toLowerCase().includes(q) ||
        item.provincia.toLowerCase().includes(q) ||
        item.relleno.toLowerCase().includes(q);

      return coincideRareza && coincideProvincia && coincideTexto;
    });
  }, [baseCartasSeccion, busqueda, rarezaSeleccionada, provinciaSeleccionada]);

  function registrarProbado(alfajorId: string, fechaProbado: string) {
    const salaActual = config.salaNombre;
    setProbados((prev) => {
      const sinDuplicadoEnSala = prev.filter(
        (item) => !(item.alfajorId === alfajorId && (item.sala || 'Sala General') === salaActual)
      );
      return [...sinDuplicadoEnSala, { alfajorId, fechaProbado, sala: salaActual }];
    });
  }

  function eliminarProbado(alfajorId: string) {
    const salaActual = config.salaNombre;
    setProbados((prev) =>
      prev.filter(
        (item) => !(item.alfajorId === alfajorId && (item.sala || 'Sala General') === salaActual)
      )
    );
  }

  async function handleEnviarSugerencia(e: React.FormEvent) {
    e.preventDefault();
    setSugMensaje(null);
    setSugError(null);

    if (!sugNombre.trim() || !sugMarca.trim()) {
      setSugError('Completá al menos el nombre del alfajor y la marca.');
      return;
    }

    setEnviandoSugerencia(true);

    const nuevaLocal: SugerenciaItem = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      nombre: sugNombre.trim(),
      marca: sugMarca.trim(),
      provincia: sugProvincia.trim() || 'Buenos Aires',
      detalle: sugDetalle.trim(),
      fecha: new Date().toISOString().slice(0, 10),
      sala: config.salaNombre,
    };

    const { error } = await supabase.from('sugerencias').insert([
      {
        nombre_alfajor: nuevaLocal.nombre,
        marca: nuevaLocal.marca,
        provincia: nuevaLocal.provincia,
        comentario: nuevaLocal.detalle || null,
      },
    ]);

    const actualizadas = [nuevaLocal, ...sugerencias];
    setSugerencias(actualizadas);
    try {
      localStorage.setItem(STORAGE_KEY_SUGERENCIAS, JSON.stringify(actualizadas));
    } catch {
      // Ignorar errores de storage
    }

    setEnviandoSugerencia(false);
    setSugNombre('');
    setSugMarca('');
    setSugProvincia('');
    setSugDetalle('');

    if (error) {
      setSugMensaje('Sugerencia registrada en tu historial local.');
    } else {
      setSugMensaje('Sugerencia enviada correctamente.');
    }
  }

  if (!accesoListo) {
    return (
      <PanelCuentaYSala
        config={config}
        onChangeConfig={handleConfigActualizadaDesdePanel}
        onAutenticacionCompleta={handlePerfilConfirmado}
        usuarioAuthId={usuarioAuthId}
        emailAutenticado={emailAutenticado}
        proveedorAutenticado={proveedorAutenticado}
        verificandoSesionGlobal={verificandoSesionGlobal}
        onSolicitarResincronizacion={handleSolicitarResincronizacion}
      />
    );
  }

  const esClaro = config.modo === 'claro';
  const acento = obtenerEstilosAcento(config.acento);

  const fondoApp = esClaro
    ? 'bg-neutral-100 text-neutral-900'
    : 'bg-neutral-950 text-neutral-100';

  const panelSub = esClaro
    ? 'bg-white border-neutral-200 text-neutral-900'
    : 'bg-neutral-900/75 border-neutral-800 text-neutral-100';

  const inputBase = esClaro
    ? 'bg-white border-neutral-300 text-neutral-900 placeholder:text-neutral-500'
    : 'bg-neutral-900 border-neutral-800 text-white placeholder:text-neutral-500';

  return (
    <main className={`min-h-screen transition-colors px-4 py-7 sm:px-6 ${fondoApp}`}>
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Barra superior con menú de perfil arriba a la derecha */}
        <header className="flex items-start justify-between gap-4 border-b border-neutral-800/40 pb-4">
          <div>
            <p className={`text-xs uppercase tracking-widest font-semibold ${acento.textoAcento}`}>
              AlfajorPedia {enLobbySalas ? '· Salas' : `· Sala: ${config.salaNombre}`}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">AlfajorPedia</h1>
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuPerfilAbierto((prev) => !prev)}
              className={`inline-flex items-center gap-2 rounded-2xl border px-3.5 py-2 text-xs sm:text-sm font-extrabold transition cursor-pointer ${panelSub}`}
            >
              <span className={`h-2.5 w-2.5 rounded-full ${acento.btnActivo.split(' ')[0]}`} />
              <span>{config.apodo}</span>
              <span className="opacity-70">{menuPerfilAbierto ? '▲' : '▼'}</span>
            </button>

            {menuPerfilAbierto && (
              <div
                className={`absolute right-0 mt-2 w-64 rounded-2xl border p-3.5 space-y-2.5 shadow-2xl z-30 ${panelSub}`}
              >
                <div className="border-b border-neutral-800/40 pb-2">
                  <p className="text-sm font-extrabold truncate">{config.apodo}</p>
                  {correoSesion && (
                    <p className="text-[11px] opacity-75 truncate">{correoSesion}</p>
                  )}
                  {bioActual && (
                    <p className="text-[11px] opacity-80 mt-0.5 line-clamp-2">{bioActual}</p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setMenuPerfilAbierto(false);
                    setEditandoPerfil(true);
                  }}
                  className={`w-full rounded-xl border px-3 py-2 text-left text-xs font-extrabold transition cursor-pointer ${acento.btnActivo}`}
                >
                  ✏️ Personalizar perfil
                </button>

                <button
                  type="button"
                  onClick={() => void handleCerrarAcceso()}
                  className="w-full rounded-xl border border-neutral-800/60 px-3 py-2 text-left text-xs font-bold opacity-85 hover:opacity-100 transition cursor-pointer"
                >
                  Cambiar cuenta
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Vista de edición de perfil en cualquier momento */}
        {editandoPerfil && (
          <PanelCuentaYSala
            config={config}
            onChangeConfig={handleConfigActualizadaDesdePanel}
            abrirPersonalizarDirecto
            onCerrarPersonalizar={() => setEditandoPerfil(false)}
            usuarioAuthId={usuarioAuthId}
            emailAutenticado={emailAutenticado}
            proveedorAutenticado={proveedorAutenticado}
            verificandoSesionGlobal={verificandoSesionGlobal}
            onSolicitarResincronizacion={handleSolicitarResincronizacion}
          />
        )}

        {/* Lobby de Salas limpio y aislado (sin contenido de la sala) */}
        {!editandoPerfil && enLobbySalas && (
          <PanelCuentaYSala
            config={config}
            onChangeConfig={handleConfigActualizadaDesdePanel}
            soloLobbySalas
            onEntrarASala={() => {
              setSeccionSalaActiva('explorar');
              setEnLobbySalas(false);
            }}
            usuarioAuthId={usuarioAuthId}
            emailAutenticado={emailAutenticado}
            proveedorAutenticado={proveedorAutenticado}
            verificandoSesionGlobal={verificandoSesionGlobal}
            onSolicitarResincronizacion={handleSolicitarResincronizacion}
          />
        )}

        {/* Contenido interno de la sala activa */}
        {!editandoPerfil && !enLobbySalas && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => setEnLobbySalas(true)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-extrabold transition cursor-pointer ${panelSub} hover:opacity-90`}
                >
                  ← Volver a salas
                </button>
                <div>
                  <h2 className="text-lg font-extrabold">{config.salaNombre}</h2>
                  <p className="text-xs opacity-75">
                    Desbloqueados en esta sala: <strong>{alfajoresDesbloqueados.length}</strong> de{' '}
                    <strong>{alfajores.length}</strong>
                  </p>
                </div>
              </div>

              <nav
                aria-label="Secciones de la sala"
                className="grid grid-cols-2 sm:grid-cols-4 gap-2"
              >
                {SECCIONES_SALA.map((sec) => {
                  const activa = seccionSalaActiva === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSeccionSalaActiva(sec.id)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs sm:text-sm font-bold border transition cursor-pointer ${
                        activa ? acento.btnActivo : `${panelSub} hover:opacity-90`
                      }`}
                    >
                      <span>{sec.icono}</span>
                      <span>{sec.etiqueta}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            {loading && (
              <div className={`py-12 text-center text-sm font-semibold ${acento.textoAcento}`}>
                Cargando catálogo...
              </div>
            )}

            {!loading && errorMsg && (
              <div className="p-4 rounded-xl bg-red-950/60 border border-red-700 text-red-200 text-sm">
                <strong>Error al cargar el catálogo:</strong> {errorMsg}
              </div>
            )}

            {/* EXPLORAR */}
            {!loading && !errorMsg && seccionSalaActiva === 'explorar' && (
              <div className="space-y-6">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold uppercase tracking-wider opacity-85">
                      Recorrido por provincia y CABA ({resumenProvincias.length} jurisdicciones)
                    </h3>
                    {provinciaSeleccionada !== 'todas' && (
                      <button
                        type="button"
                        onClick={() => setProvinciaSeleccionada('todas')}
                        className={`text-xs font-semibold hover:underline cursor-pointer ${acento.textoAcento}`}
                      >
                        Ver todas
                      </button>
                    )}
                  </div>

                  <div className="flex gap-2.5 overflow-x-auto pb-2">
                    <button
                      type="button"
                      onClick={() => setProvinciaSeleccionada('todas')}
                      className={`shrink-0 rounded-xl border px-3.5 py-2 text-left transition cursor-pointer ${
                        provinciaSeleccionada === 'todas'
                          ? `${acento.bordeAcento} bg-white/10`
                          : panelSub
                      }`}
                    >
                      <p className="text-xs font-bold">Todas las jurisdicciones</p>
                      <p className={`text-[11px] font-semibold mt-0.5 ${acento.textoAcento}`}>
                        {alfajoresDesbloqueados.length} / {alfajores.length} desbloqueados
                      </p>
                    </button>

                    {resumenProvincias.map((prov) => {
                      const activa = provinciaSeleccionada === prov.provincia;
                      return (
                        <button
                          key={prov.provincia}
                          type="button"
                          onClick={() => setProvinciaSeleccionada(prov.provincia)}
                          className={`shrink-0 rounded-xl border px-3.5 py-2 text-left transition cursor-pointer ${
                            activa ? `${acento.bordeAcento} bg-white/10` : panelSub
                          }`}
                        >
                          <p className="text-xs font-bold">{prov.provincia}</p>
                          <p className="text-[11px] opacity-85 mt-0.5">
                            <strong className={acento.textoAcento}>{prov.desbloqueados}</strong> /{' '}
                            {prov.total} desbloqueados
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setRarezaSeleccionada('todas')}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                        rarezaSeleccionada === 'todas' ? acento.btnActivo : panelSub
                      }`}
                    >
                      Todas ({alfajoresDesbloqueados.length})
                    </button>

                    {ORDEN_RAREZAS.map((r) => {
                      const cfg = CONFIG_RAREZA[r];
                      const activa = rarezaSeleccionada === r;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setRarezaSeleccionada(r)}
                          className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                            activa ? acento.btnActivo : panelSub
                          }`}
                        >
                          {cfg.etiqueta} ({conteoRarezasDesbloqueadas[r]})
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar entre desbloqueados..."
                    className={`rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${inputBase}`}
                  />
                </div>

                {cartasFiltradas.length === 0 ? (
                  <div className={`py-12 px-4 text-center rounded-2xl border space-y-2 ${panelSub}`}>
                    <p className="text-sm font-bold">
                      Aún no hay cartas desbloqueadas en esta sala o selección
                    </p>
                    <p className="text-xs opacity-75 max-w-md mx-auto">
                      Cargá un alfajor en <strong>Cargar Probado</strong> para desbloquearlo en{' '}
                      <strong>{config.salaNombre}</strong>.
                    </p>
                  </div>
                ) : (
                  <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {cartasFiltradas.map((alfajor) => (
                      <CartaAlfajor
                        key={alfajor.id}
                        alfajor={alfajor}
                        fechaProbado={mapaProbados.get(alfajor.id)}
                        onEliminarProbado={eliminarProbado}
                      />
                    ))}
                  </section>
                )}
              </div>
            )}

            {/* CARGAR PROBADO */}
            {!loading && !errorMsg && seccionSalaActiva === 'cargar' && (
              <FormularioCargarProbado
                alfajores={alfajores}
                idsDesbloqueados={new Set(mapaProbados.keys())}
                onGuardarProbado={registrarProbado}
              />
            )}

            {/* MI ÁLBUM */}
            {!loading && !errorMsg && seccionSalaActiva === 'album' && (
              <div className="space-y-6">
                <div className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${panelSub}`}>
                  <div>
                    <h3 className="text-lg font-bold">Mi Álbum · {config.salaNombre}</h3>
                    <p className="text-xs opacity-75">
                      Girás la carta para ver su información nutricional o eliminar un registro.
                    </p>
                  </div>
                  <span className={`rounded-xl border px-3.5 py-1.5 text-xs font-extrabold ${acento.btnActivo}`}>
                    {alfajoresDesbloqueados.length} / {alfajores.length} coleccionados
                  </span>
                </div>

                {alfajoresDesbloqueados.length === 0 ? (
                  <div className={`py-12 px-4 text-center rounded-2xl border text-sm opacity-80 ${panelSub}`}>
                    Todavía no cargaste alfajores en esta sala. Usá <strong>Cargar Probado</strong> para empezar.
                  </div>
                ) : (
                  <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {alfajoresDesbloqueados.map((alfajor) => (
                      <CartaAlfajor
                        key={alfajor.id}
                        alfajor={alfajor}
                        fechaProbado={mapaProbados.get(alfajor.id)}
                        onEliminarProbado={eliminarProbado}
                      />
                    ))}
                  </section>
                )}
              </div>
            )}

            {/* SUGERENCIAS */}
            {!loading && !errorMsg && seccionSalaActiva === 'sugerencias' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <form
                  onSubmit={handleEnviarSugerencia}
                  className={`rounded-2xl border p-5 space-y-4 ${panelSub}`}
                >
                  <div>
                    <h3 className="text-lg font-extrabold">Sugerir un Alfajor</h3>
                    <p className="text-xs opacity-75 mt-1">
                      Proponé un alfajor o variedad para sumar al catálogo de AlfajorPedia.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
                      Nombre o variedad
                    </label>
                    <input
                      type="text"
                      value={sugNombre}
                      onChange={(e) => setSugNombre(e.target.value)}
                      placeholder="Ej: Alfajor Serranita de Algarroba"
                      className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${inputBase}`}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
                        Marca
                      </label>
                      <input
                        type="text"
                        value={sugMarca}
                        onChange={(e) => setSugMarca(e.target.value)}
                        placeholder="Ej: Serranita"
                        className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${inputBase}`}
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
                        Provincia o CABA
                      </label>
                      <select
                        value={sugProvincia}
                        onChange={(e) => setSugProvincia(e.target.value)}
                        className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${inputBase}`}
                      >
                        <option value="">Seleccioná...</option>
                        {JURISDICCIONES_ARGENTINA.map((jur) => (
                          <option key={jur} value={jur}>
                            {jur}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
                      Sabores, cobertura o comentario (opcional)
                    </label>
                    <textarea
                      rows={3}
                      value={sugDetalle}
                      onChange={(e) => setSugDetalle(e.target.value)}
                      placeholder="Relleno, cobertura, origen o detalle adicional..."
                      className={`w-full rounded-xl border px-3.5 py-2 text-sm focus:outline-none ${inputBase}`}
                    />
                  </div>

                  {sugError && (
                    <div className="rounded-xl border border-red-700 bg-red-950/60 px-3.5 py-2 text-xs text-red-200">
                      {sugError}
                    </div>
                  )}

                  {sugMensaje && (
                    <div className="rounded-xl border border-emerald-700 bg-emerald-950/50 px-3.5 py-2 text-xs text-emerald-200">
                      {sugMensaje}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={enviandoSug}
                    className={`rounded-xl disabled:opacity-60 font-extrabold text-sm px-5 py-2.5 border transition cursor-pointer ${acento.btnActivo}`}
                  >
                    {enviandoSug ? 'Enviando...' : 'Enviar Sugerencia'}
                  </button>
                </form>

                <div className={`rounded-2xl border p-5 space-y-3 ${panelSub}`}>
                  <h3 className="text-base font-bold">
                    Sugerencias enviadas ({sugerencias.length})
                  </h3>
                  {sugerencias.length === 0 ? (
                    <p className="text-xs opacity-75">Aún no hay sugerencias registradas.</p>
                  ) : (
                    <ul className="divide-y divide-neutral-800/40">
                      {sugerencias.map((s) => (
                        <li key={s.id} className="py-3 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-bold">{s.nombre}</p>
                            <span className="text-[11px] opacity-70">{s.fecha}</span>
                          </div>
                          <p className={`text-xs font-semibold ${acento.textoAcento}`}>
                            {s.marca} · {s.provincia} {s.sala ? `· ${s.sala}` : ''}
                          </p>
                          {s.detalle && <p className="text-xs opacity-85">{s.detalle}</p>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}