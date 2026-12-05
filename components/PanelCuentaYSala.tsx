'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ColorAcentoApp } from '@/components/CartaAlfajor';
import { supabase } from '@/lib/supabase';

export type ModoTemaApp = 'oscuro' | 'claro';

export type PerfilUnicoUsuario = {
  identificadorEmail: string;
  proveedor: string;
  apodo: string;
  bio: string;
  acento: ColorAcentoApp;
  modo: ModoTemaApp;
  creadoEn: string;
};

export type SalaGrupo = {
  id: string;
  nombre: string;
  codigo: string;
  password: string;
  creador: string;
  creadorEmail?: string;
  miembros: string[];
};

export type ConfigPerfilSala = {
  apodo: string;
  salaNombre: string;
  acento: ColorAcentoApp;
  modo: ModoTemaApp;
};

export const OPCIONES_COLOR_ACENTO: {
  id: ColorAcentoApp;
  nombre: string;
  swatch: string;
  btnActivo: string;
  textoAcento: string;
  bordeAcento: string;
}[] = [
  {
    id: 'ambar',
    nombre: 'Ámbar',
    swatch: 'bg-amber-400',
    btnActivo: 'bg-amber-400 text-neutral-950 border-amber-300',
    textoAcento: 'text-amber-400',
    bordeAcento: 'border-amber-400/50',
  },
  {
    id: 'azul',
    nombre: 'Azul',
    swatch: 'bg-sky-400',
    btnActivo: 'bg-sky-400 text-neutral-950 border-sky-300',
    textoAcento: 'text-sky-400',
    bordeAcento: 'border-sky-400/50',
  },
  {
    id: 'esmeralda',
    nombre: 'Esmeralda',
    swatch: 'bg-emerald-400',
    btnActivo: 'bg-emerald-400 text-neutral-950 border-emerald-300',
    textoAcento: 'text-emerald-400',
    bordeAcento: 'border-emerald-400/50',
  },
  {
    id: 'violeta',
    nombre: 'Violeta',
    swatch: 'bg-purple-400',
    btnActivo: 'bg-purple-400 text-purple-950 border-purple-300',
    textoAcento: 'text-purple-400',
    bordeAcento: 'border-purple-400/50',
  },
  {
    id: 'carmesi',
    nombre: 'Carmesí',
    swatch: 'bg-rose-400',
    btnActivo: 'bg-rose-400 text-rose-950 border-rose-300',
    textoAcento: 'text-rose-400',
    bordeAcento: 'border-rose-400/50',
  },
];

export function obtenerEstilosAcento(acento: ColorAcentoApp) {
  return OPCIONES_COLOR_ACENTO.find((o) => o.id === acento) ?? OPCIONES_COLOR_ACENTO[0];
}

export function generarPasswordAleatoria(longitud = 8): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  let resultado = '';
  for (let i = 0; i < longitud; i += 1) {
    resultado += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return resultado;
}

const STORAGE_KEY_PERFILES_CACHE = 'alfajorpedia_perfiles_cache_v1';
const STORAGE_KEY_SALAS_GRUPO = 'alfajorpedia_salas_grupo_v1';

const SALAS_INICIALES: SalaGrupo[] = [
  {
    id: 'sala-general',
    nombre: 'Sala General',
    codigo: 'ALFA-01',
    password: '',
    creador: 'Sistema',
    miembros: [],
  },
  {
    id: 'grupo-alfajorero',
    nombre: 'Grupo Alfajorero',
    codigo: 'ALFA-02',
    password: '',
    creador: 'Sistema',
    miembros: [],
  },
];

function leerJSONSeguro<T>(clave: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(clave);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function guardarJSONSeguro(clave: string, valor: unknown): void {
  try {
    localStorage.setItem(clave, JSON.stringify(valor));
  } catch {
    // Ignorar errores de almacenamiento
  }
}

function normalizarAcento(valor: unknown): ColorAcentoApp {
  if (
    valor === 'ambar' ||
    valor === 'azul' ||
    valor === 'esmeralda' ||
    valor === 'violeta' ||
    valor === 'carmesi'
  ) {
    return valor;
  }
  return 'ambar';
}

function normalizarModo(valor: unknown): ModoTemaApp {
  return valor === 'claro' ? 'claro' : 'oscuro';
}

export function PanelCuentaYSala({
  config,
  onChangeConfig,
  usuarioAuthId = null,
  emailAutenticado = '',
  proveedorAutenticado = 'correo',
  verificandoSesionGlobal = false,
  onSolicitarResincronizacion,
  onAutenticacionCompleta,
  soloLobbySalas = false,
  abrirPersonalizarDirecto = false,
  onCerrarPersonalizar,
  onEntrarASala,
  onVolverACuenta,
}: {
  config: ConfigPerfilSala;
  onChangeConfig: (next: ConfigPerfilSala) => void;
  usuarioAuthId?: string | null;
  emailAutenticado?: string;
  proveedorAutenticado?: string;
  verificandoSesionGlobal?: boolean;
  onSolicitarResincronizacion?: (opciones?: {
    reiniciarAcceso?: boolean;
    limpiarUsuarioPrevio?: boolean;
  }) => Promise<void> | void;
  onAutenticacionCompleta?: (perfil: PerfilUnicoUsuario) => void;
  soloLobbySalas?: boolean;
  abrirPersonalizarDirecto?: boolean;
  onCerrarPersonalizar?: () => void;
  onEntrarASala?: (sala: SalaGrupo) => void;
  onVolverACuenta?: () => void;
}) {
  const [pasoActual, setPasoActual] = useState<'auth' | 'perfil' | 'salas'>(
    soloLobbySalas ? 'salas' : 'auth'
  );
  const [modoAuth, setModoAuth] = useState<'login' | 'registro'>('login');
  const [proveedorActivo, setProveedorActivo] = useState(proveedorAutenticado || 'correo');
  const [cargandoGoogle, setCargandoGoogle] = useState(false);
  const [enviandoAuth, setEnviandoAuth] = useState(false);
  const [guardandoPerfil, setGuardandoPerfil] = useState(false);

  const [emailInput, setEmailInput] = useState(emailAutenticado || '');
  const [passwordInput, setPasswordInput] = useState('');
  const [mostrarPassLogin, setMostrarPassLogin] = useState(false);
  const [errorAuth, setErrorAuth] = useState<string | null>(null);
  const [mensajeAuth, setMensajeAuth] = useState<string | null>(null);

  const [perfilesPorEmail, setPerfilesPorEmail] = useState<Record<string, PerfilUnicoUsuario>>({});
  const [apodoPerfil, setApodoPerfil] = useState(config.apodo || '');
  const [bioPerfil, setBioPerfil] = useState('');
  const [acentoPerfil, setAcentoPerfil] = useState<ColorAcentoApp>(config.acento);
  const [modoPerfil, setModoPerfil] = useState<ModoTemaApp>(config.modo);
  const [errorPerfil, setErrorPerfil] = useState<string | null>(null);

  const [salas, setSalas] = useState<SalaGrupo[]>(SALAS_INICIALES);
  const [nombreNuevaSala, setNombreNuevaSala] = useState('');
  const [passwordGenerada, setPasswordGenerada] = useState('Alfajor2026');
  const [mostrarPassGenerada, setMostrarPassGenerada] = useState(true);
  const [salaObjetivoUnirse, setSalaObjetivoUnirse] = useState('');
  const [passwordUnirse, setPasswordUnirse] = useState('');
  const [mostrarPassUnirse, setMostrarPassUnirse] = useState(false);
  const [mensajeSala, setMensajeSala] = useState<string | null>(null);
  const [errorSala, setErrorSala] = useState<string | null>(null);

  const configRef = useRef(config);
  const onChangeConfigRef = useRef(onChangeConfig);
  const onAutenticacionCompletaRef = useRef(onAutenticacionCompleta);
  const onSolicitarResincronizacionRef = useRef(onSolicitarResincronizacion);
  const ultimoUsuarioCargadoRef = useRef<string | null>(null);
  const cargaEnCursoRef = useRef<{ userId: string; promise: Promise<boolean> } | null>(null);

  useEffect(() => {
    configRef.current = config;
    onChangeConfigRef.current = onChangeConfig;
    onAutenticacionCompletaRef.current = onAutenticacionCompleta;
    onSolicitarResincronizacionRef.current = onSolicitarResincronizacion;
  }, [config, onChangeConfig, onAutenticacionCompleta, onSolicitarResincronizacion]);

  useEffect(() => {
    setPasswordGenerada(generarPasswordAleatoria(8));
  }, []);

  useEffect(() => {
    if (emailAutenticado) {
      setEmailInput(emailAutenticado);
    } else if (!usuarioAuthId) {
      setEmailInput('');
    }
  }, [emailAutenticado, usuarioAuthId]);

  useEffect(() => {
    if (proveedorAutenticado) {
      setProveedorActivo(proveedorAutenticado);
    } else if (!usuarioAuthId) {
      setProveedorActivo('correo');
    }
  }, [proveedorAutenticado, usuarioAuthId]);

  const emailActivo = useMemo(
    () => (emailAutenticado || emailInput).trim().toLowerCase(),
    [emailAutenticado, emailInput]
  );

  const cargarPerfilDesdeSupabase = useCallback(
    async (
      userId: string,
      correoUsuario: string,
      proveedor: string,
      estaDesmontado?: () => boolean
    ): Promise<boolean> => {
      if (cargaEnCursoRef.current?.userId === userId) {
        return cargaEnCursoRef.current.promise;
      }

      const ejecutar = async (): Promise<boolean> => {
        const cfgActual = configRef.current;
        const { data, error } = await supabase
          .from('perfiles')
          .select('id, apodo, bio, acento, modo, creado_en')
          .eq('id', userId)
          .maybeSingle();

        if (estaDesmontado?.()) return false;

        if (error) {
          if (ultimoUsuarioCargadoRef.current === userId) {
            ultimoUsuarioCargadoRef.current = null;
          }
          const mensajeError = `No se pudo consultar tu perfil en Supabase (${error.message}). Verificá tu conexión o permisos e intentá nuevamente.`;
          setErrorAuth(mensajeError);
          setErrorPerfil(mensajeError);
          return false;
        }

        if (data) {
          const perfilBD: PerfilUnicoUsuario = {
            identificadorEmail: correoUsuario,
            proveedor,
            apodo: data.apodo,
            bio: data.bio ?? '',
            acento: normalizarAcento(data.acento),
            modo: normalizarModo(data.modo),
            creadoEn: data.creado_en
              ? String(data.creado_en).slice(0, 10)
              : new Date().toISOString().slice(0, 10),
          };

          if (correoUsuario) {
            const cacheLocal = leerJSONSeguro<Record<string, PerfilUnicoUsuario>>(
              STORAGE_KEY_PERFILES_CACHE,
              {}
            );
            const siguientesPerfiles = {
              ...cacheLocal,
              [correoUsuario]: perfilBD,
            };
            setPerfilesPorEmail(siguientesPerfiles);
            guardarJSONSeguro(STORAGE_KEY_PERFILES_CACHE, siguientesPerfiles);
          }

          ultimoUsuarioCargadoRef.current = userId;
          setErrorAuth(null);
          setErrorPerfil(null);
          setApodoPerfil(perfilBD.apodo);
          setBioPerfil(perfilBD.bio);
          setAcentoPerfil(perfilBD.acento);
          setModoPerfil(perfilBD.modo);

          onChangeConfigRef.current({
            apodo: perfilBD.apodo,
            salaNombre: cfgActual.salaNombre,
            acento: perfilBD.acento,
            modo: perfilBD.modo,
          });

          onAutenticacionCompletaRef.current?.(perfilBD);
          setPasoActual('salas');
          return true;
        }

        // Perfil inexistente confirmado (error === null y data === null):
        // llevar al paso de creación de perfil sin avanzar silenciosamente a salas.
        ultimoUsuarioCargadoRef.current = userId;
        setErrorAuth(null);
        setErrorPerfil(null);
        setApodoPerfil('');
        setBioPerfil('');
        setAcentoPerfil(cfgActual.acento);
        setModoPerfil(cfgActual.modo);
        setPasoActual('perfil');
        return true;
      };

      const promesa = ejecutar().finally(() => {
        if (cargaEnCursoRef.current?.promise === promesa) {
          cargaEnCursoRef.current = null;
        }
      });

      cargaEnCursoRef.current = { userId, promise: promesa };
      return promesa;
    },
    []
  );

  useEffect(() => {
    const perfilesGuardados = leerJSONSeguro<Record<string, PerfilUnicoUsuario>>(
      STORAGE_KEY_PERFILES_CACHE,
      {}
    );
    const salasGuardadas = leerJSONSeguro<SalaGrupo[]>(
      STORAGE_KEY_SALAS_GRUPO,
      SALAS_INICIALES
    );
    setPerfilesPorEmail(perfilesGuardados);
    if (Array.isArray(salasGuardadas) && salasGuardadas.length > 0) {
      setSalas(salasGuardadas);
    }
    if (abrirPersonalizarDirecto) {
      setPasoActual('perfil');
    } else if (soloLobbySalas) {
      setPasoActual('salas');
    } else {
      setPasoActual('auth');
    }
  }, [soloLobbySalas, abrirPersonalizarDirecto]);

  useEffect(() => {
    let desmontado = false;
    const estaDesmontado = () => desmontado;

    if (!usuarioAuthId) {
      ultimoUsuarioCargadoRef.current = null;
      setCargandoGoogle(false);
      if (!soloLobbySalas && !abrirPersonalizarDirecto) {
        setPasoActual('auth');
      }
      return () => {
        desmontado = true;
      };
    }

    if (verificandoSesionGlobal) {
      return () => {
        desmontado = true;
      };
    }

    setCargandoGoogle(false);

    if (ultimoUsuarioCargadoRef.current !== usuarioAuthId && cargaEnCursoRef.current?.userId !== usuarioAuthId) {
      void cargarPerfilDesdeSupabase(
        usuarioAuthId,
        (emailAutenticado || emailInput).trim().toLowerCase(),
        proveedorAutenticado || proveedorActivo || 'correo',
        estaDesmontado
      );
    }

    return () => {
      desmontado = true;
    };
  }, [
    usuarioAuthId,
    emailAutenticado,
    emailInput,
    proveedorAutenticado,
    proveedorActivo,
    verificandoSesionGlobal,
    soloLobbySalas,
    abrirPersonalizarDirecto,
    cargarPerfilDesdeSupabase,
  ]);

  useEffect(() => {
    if (abrirPersonalizarDirecto) {
      const existente = emailActivo ? perfilesPorEmail[emailActivo] : undefined;
      setApodoPerfil(existente?.apodo || config.apodo || '');
      setBioPerfil(existente?.bio || '');
      setAcentoPerfil(existente?.acento || config.acento);
      setModoPerfil(existente?.modo || config.modo);
      if (existente?.proveedor) {
        setProveedorActivo(existente.proveedor);
      }
      setErrorPerfil(null);
      setPasoActual('perfil');
    } else if (soloLobbySalas && pasoActual === 'perfil') {
      setPasoActual('salas');
    }
  }, [
    abrirPersonalizarDirecto,
    soloLobbySalas,
    emailActivo,
    perfilesPorEmail,
    config.apodo,
    config.acento,
    config.modo,
    pasoActual,
  ]);

  const esClaro = (soloLobbySalas || abrirPersonalizarDirecto ? config.modo : modoPerfil) === 'claro';
  const acentoActual = soloLobbySalas || abrirPersonalizarDirecto ? config.acento : acentoPerfil;
  const estilosAcento = obtenerEstilosAcento(acentoActual);

  const superficieCard = esClaro
    ? 'bg-white border-neutral-200 text-neutral-900'
    : 'bg-neutral-900/90 border-neutral-800 text-neutral-100';
  const inputClase = esClaro
    ? 'bg-neutral-100 border-neutral-300 text-neutral-900 placeholder:text-neutral-500'
    : 'bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-500';

  async function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setErrorAuth(null);
    setMensajeAuth(null);
    setProveedorActivo('correo');

    const mailLimpio = emailInput.trim().toLowerCase();
    if (!mailLimpio || !passwordInput) {
      setErrorAuth('Ingresá tu correo y contraseña.');
      return;
    }
    if (modoAuth === 'registro' && passwordInput.length < 6) {
      setErrorAuth('Creá una contraseña de al menos 6 caracteres.');
      return;
    }

    setEnviandoAuth(true);
    try {
      if (modoAuth === 'registro') {
        const { data, error } = await supabase.auth.signUp({
          email: mailLimpio,
          password: passwordInput,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });

        if (error) {
          setErrorAuth(`No se pudo registrar la cuenta: ${error.message}`);
          return;
        }

        setPasswordInput('');
        if (data.user && data.session) {
          if (onSolicitarResincronizacionRef.current) {
            await onSolicitarResincronizacionRef.current();
          } else {
            await cargarPerfilDesdeSupabase(data.user.id, mailLimpio, 'correo');
          }
        } else {
          setMensajeAuth(
            'Cuenta creada. Revisá tu correo si necesitás confirmar la dirección y luego iniciá sesión.'
          );
          setModoAuth('login');
        }
        return;
      }

      const { data, error } = await supabase.auth.signInWithPassword({
        email: mailLimpio,
        password: passwordInput,
      });

      if (error) {
        setErrorAuth(`No se pudo iniciar sesión: ${error.message}`);
        return;
      }

      setPasswordInput('');
      if (data.user) {
        if (onSolicitarResincronizacionRef.current) {
          await onSolicitarResincronizacionRef.current();
        } else {
          await cargarPerfilDesdeSupabase(data.user.id, mailLimpio, 'correo');
        }
      }
    } catch (err) {
      const detalle = err instanceof Error ? err.message : 'Error inesperado de red.';
      setErrorAuth(`No se pudo completar la autenticación: ${detalle}`);
    } finally {
      setEnviandoAuth(false);
    }
  }

  async function handleGoogleAuth() {
    setErrorAuth(null);
    setMensajeAuth(null);
    setProveedorActivo('google');
    setCargandoGoogle(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setErrorAuth(`No se pudo iniciar sesión con Google: ${error.message}`);
        setCargandoGoogle(false);
      }
    } catch (err) {
      const detalle = err instanceof Error ? err.message : 'Error inesperado al conectar con Google.';
      setErrorAuth(`No se pudo iniciar sesión con Google: ${detalle}`);
      setCargandoGoogle(false);
    }
  }

  async function handleGuardarPerfilUnico(e: React.FormEvent) {
    e.preventDefault();
    setErrorPerfil(null);
    const apodoLimpio = apodoPerfil.trim();
    if (!apodoLimpio) {
      setErrorPerfil('Ingresá tu nombre o apodo para guardar tu perfil.');
      return;
    }

    setGuardandoPerfil(true);
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      const verifiedUserId = userData.user?.id;
      if (userError || !verifiedUserId) {
        setErrorPerfil(
          'No se pudo verificar tu sesión en Supabase Auth. Volvé a iniciar sesión.'
        );
        return;
      }

      const mailLimpio = (userData.user?.email || emailActivo || '').trim().toLowerCase();
      const previo = mailLimpio ? perfilesPorEmail[mailLimpio] : undefined;

      const { data: guardado, error: dbError } = await supabase
        .from('perfiles')
        .upsert(
          {
            id: verifiedUserId,
            apodo: apodoLimpio,
            bio: bioPerfil.trim(),
            acento: acentoPerfil,
            modo: modoPerfil,
          },
          { onConflict: 'id' }
        )
        .select('id, apodo, bio, acento, modo, creado_en')
        .single();

      if (dbError) {
        setErrorPerfil(`No se pudo guardar el perfil en Supabase: ${dbError.message}`);
        return;
      }

      const perfilFinal: PerfilUnicoUsuario = {
        identificadorEmail: mailLimpio,
        proveedor: proveedorActivo || proveedorAutenticado || previo?.proveedor || 'correo',
        apodo: guardado?.apodo ?? apodoLimpio,
        bio: guardado?.bio ?? bioPerfil.trim(),
        acento: normalizarAcento(guardado?.acento ?? acentoPerfil),
        modo: normalizarModo(guardado?.modo ?? modoPerfil),
        creadoEn: guardado?.creado_en
          ? String(guardado.creado_en).slice(0, 10)
          : previo?.creadoEn || new Date().toISOString().slice(0, 10),
      };

      if (mailLimpio) {
        const siguientesPerfiles = {
          ...perfilesPorEmail,
          [mailLimpio]: perfilFinal,
        };
        setPerfilesPorEmail(siguientesPerfiles);
        guardarJSONSeguro(STORAGE_KEY_PERFILES_CACHE, siguientesPerfiles);
      }

      onChangeConfig({
        apodo: perfilFinal.apodo,
        salaNombre: config.salaNombre,
        acento: perfilFinal.acento,
        modo: perfilFinal.modo,
      });

      if (abrirPersonalizarDirecto && onCerrarPersonalizar) {
        onCerrarPersonalizar();
        return;
      }

      onAutenticacionCompleta?.(perfilFinal);
      setPasoActual('salas');
    } catch (err) {
      const detalle = err instanceof Error ? err.message : 'Error inesperado al guardar el perfil.';
      setErrorPerfil(`No se pudo guardar el perfil: ${detalle}`);
    } finally {
      setGuardandoPerfil(false);
    }
  }

  function handleCrearSalaTemporalLocal(e: React.FormEvent) {
    e.preventDefault();
    setErrorSala(null);
    setMensajeSala(null);
    if (!nombreNuevaSala.trim()) {
      setErrorSala('Poné un nombre para la sala.');
      return;
    }
    const codigoCorto = `ALFA-${Math.floor(10 + Math.random() * 89)}`;
    const creadorNombre = apodoPerfil.trim() || config.apodo || 'Jugador';
    const nueva: SalaGrupo = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      nombre: nombreNuevaSala.trim(),
      codigo: codigoCorto,
      password: '',
      creador: creadorNombre,
      creadorEmail: emailActivo || undefined,
      miembros: usuarioAuthId ? [usuarioAuthId] : [],
    };
    const actualizadas = [nueva, ...salas];
    setSalas(actualizadas);
    guardarJSONSeguro(STORAGE_KEY_SALAS_GRUPO, actualizadas);
    setNombreNuevaSala('');
    setPasswordGenerada(generarPasswordAleatoria(8));
    setMensajeSala(
      `Vista previa local de sala "${nueva.nombre}" (${nueva.codigo}). La persistencia y claves en servidor se habilitan en la Etapa 2B.`
    );
    onChangeConfig({ ...config, salaNombre: nueva.nombre });
  }

  function handleUnirseASalaLocal(e: React.FormEvent) {
    e.preventDefault();
    setErrorSala(null);
    setMensajeSala(null);
    const nombreBuscado = salaObjetivoUnirse.trim().toLowerCase();
    if (!nombreBuscado) {
      setErrorSala('Seleccioná o escribí el nombre de la sala.');
      return;
    }
    const salaEncontrada = salas.find(
      (s) => s.nombre.trim().toLowerCase() === nombreBuscado
    );
    if (!salaEncontrada) {
      setErrorSala('No se encontró esa sala.');
      return;
    }
    setPasswordUnirse('');
    setMensajeSala(`Seleccionaste "${salaEncontrada.nombre}".`);
    onChangeConfig({ ...config, salaNombre: salaEncontrada.nombre });
    onEntrarASala?.(salaEncontrada);
  }

  async function handleCerrarSesionTotal() {
    setPasswordInput('');
    setErrorAuth(null);
    setMensajeAuth(null);
    setErrorPerfil(null);
    setCargandoGoogle(false);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        setErrorAuth(`No se pudo cerrar la sesión: ${error.message}`);
        return;
      }
      ultimoUsuarioCargadoRef.current = null;
      cargaEnCursoRef.current = null;
      setProveedorActivo('correo');
      setEmailInput('');
      setPasoActual('auth');
      onVolverACuenta?.();
    } catch (err) {
      const detalle = err instanceof Error ? err.message : 'Error inesperado al cerrar sesión.';
      setErrorAuth(`No se pudo cerrar la sesión: ${detalle}`);
    }
  }

  if (verificandoSesionGlobal) {
    return (
      <div className="min-h-screen bg-neutral-950 text-neutral-200 flex items-center justify-center p-6">
        <p className="text-sm font-semibold">Verificando sesión con Supabase...</p>
      </div>
    );
  }

  if (!soloLobbySalas && !abrirPersonalizarDirecto && pasoActual === 'auth') {
    return (
      <main className="min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center px-4 py-10">
        <section className="w-full max-w-md rounded-3xl border border-neutral-800 bg-neutral-900/90 p-6 sm:p-7 space-y-5 shadow-2xl">
          <div className="text-center space-y-1">
            <p className="text-xs uppercase tracking-widest text-amber-400 font-bold">
              AlfajorPedia
            </p>
            <h1 className="text-2xl font-black text-white">Acceso a AlfajorPedia</h1>
            <p className="text-xs text-neutral-400">
              Continuá con Google o usá tu cuenta de correo en Supabase Auth.
            </p>
          </div>

          <button
            type="button"
            onClick={handleGoogleAuth}
            disabled={cargandoGoogle}
            className="w-full rounded-xl border border-neutral-700 bg-white text-neutral-900 font-extrabold text-sm py-3 hover:bg-neutral-100 transition disabled:opacity-60 cursor-pointer"
          >
            {cargandoGoogle ? 'Conectando con Google...' : '🌐 Continuar con Google'}
          </button>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-neutral-700" />
            <span className="text-xs text-neutral-400">O ingresá con tu correo</span>
            <div className="h-px flex-1 bg-neutral-700" />
          </div>

          <form onSubmit={handleEmailAuth} className="space-y-3">
            <div className="flex gap-2 text-xs font-bold">
              <button
                type="button"
                onClick={() => {
                  setModoAuth('login');
                  setErrorAuth(null);
                  setMensajeAuth(null);
                }}
                className={`flex-1 py-2 rounded-xl border transition cursor-pointer ${
                  modoAuth === 'login'
                    ? 'bg-amber-400 text-neutral-950 border-amber-300'
                    : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                }`}
              >
                Iniciar sesión
              </button>
              <button
                type="button"
                onClick={() => {
                  setModoAuth('registro');
                  setErrorAuth(null);
                  setMensajeAuth(null);
                }}
                className={`flex-1 py-2 rounded-xl border transition cursor-pointer ${
                  modoAuth === 'registro'
                    ? 'bg-amber-400 text-neutral-950 border-amber-300'
                    : 'bg-neutral-950 text-neutral-300 border-neutral-800'
                }`}
              >
                Crear cuenta
              </button>
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                Correo electrónico
              </label>
              <input
                type="email"
                required
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="tu@correo.com"
                className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-400"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider text-neutral-300">
                {modoAuth === 'registro' ? 'Crear contraseña (mín. 6 caracteres)' : 'Contraseña'}
              </label>
              <div className="relative">
                <input
                  type={mostrarPassLogin ? 'text' : 'password'}
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3.5 py-2.5 pr-16 text-sm text-white placeholder:text-neutral-500 focus:outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  onClick={() => setMostrarPassLogin((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-300 hover:underline cursor-pointer"
                >
                  {mostrarPassLogin ? 'Ocultar' : 'Ver'}
                </button>
              </div>
            </div>

            {errorAuth && (
              <p className="text-xs text-red-300 bg-red-950/60 border border-red-700 rounded-xl p-2.5">
                {errorAuth}
              </p>
            )}

            {mensajeAuth && (
              <p className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-700 rounded-xl p-2.5">
                {mensajeAuth}
              </p>
            )}

            <button
              type="submit"
              disabled={enviandoAuth}
              className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-sm py-2.5 transition disabled:opacity-60 cursor-pointer"
            >
              {enviandoAuth
                ? 'Procesando...'
                : modoAuth === 'login'
                ? 'Ingresar'
                : 'Registrar cuenta en Supabase'}
            </button>
          </form>
        </section>
      </main>
    );
  }

  if (abrirPersonalizarDirecto || (!soloLobbySalas && pasoActual === 'perfil')) {
    const esEdicionPosterior = Boolean(abrirPersonalizarDirecto);
    return (
      <div
        className={
          esEdicionPosterior
            ? 'max-w-lg mx-auto py-4'
            : 'min-h-screen bg-neutral-950 text-neutral-100 flex items-center justify-center px-4 py-10'
        }
      >
        <form
          onSubmit={handleGuardarPerfilUnico}
          className={`w-full max-w-lg rounded-3xl border p-6 sm:p-7 space-y-5 shadow-2xl ${
            esEdicionPosterior
              ? superficieCard
              : 'border-neutral-800 bg-neutral-900/90 text-neutral-100'
          }`}
        >
          <div className="flex items-start justify-between gap-2 border-b border-neutral-800/50 pb-3">
            <div>
              <p className={`text-xs uppercase tracking-widest font-bold ${estilosAcento.textoAcento}`}>
                {esEdicionPosterior ? 'Personalizar Perfil' : 'Perfil de Cuenta'}
              </p>
              <h1 className="text-2xl font-black">
                {esEdicionPosterior ? 'Editá tu perfil y estilo' : 'Completá tu perfil'}
              </h1>
              {emailActivo && (
                <p className="text-xs opacity-75 mt-0.5">
                  Cuenta: <strong>{emailActivo}</strong>
                </p>
              )}
            </div>
            {esEdicionPosterior && onCerrarPersonalizar ? (
              <button
                type="button"
                onClick={onCerrarPersonalizar}
                className="text-xs opacity-75 hover:opacity-100 underline cursor-pointer"
              >
                Cancelar
              </button>
            ) : (
              <button
                type="button"
                onClick={handleCerrarSesionTotal}
                className="text-xs opacity-75 hover:opacity-100 underline cursor-pointer"
              >
                Cerrar sesión
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
              Nombre o apodo de usuario
            </label>
            <input
              type="text"
              required
              maxLength={40}
              value={apodoPerfil}
              onChange={(e) => setApodoPerfil(e.target.value)}
              placeholder="Ej: Coki"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${inputClase}`}
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
              Nota o bio corta (opcional)
            </label>
            <input
              type="text"
              maxLength={160}
              value={bioPerfil}
              onChange={(e) => setBioPerfil(e.target.value)}
              placeholder="Ej: Cazador de alfajores regionales"
              className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none ${inputClase}`}
            />
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-bold uppercase tracking-wider opacity-85">
              Color de perfil e interfaz (5 colores)
            </span>
            <div className="flex flex-wrap gap-2">
              {OPCIONES_COLOR_ACENTO.map((op) => {
                const sel = acentoPerfil === op.id;
                return (
                  <button
                    key={op.id}
                    type="button"
                    onClick={() => setAcentoPerfil(op.id)}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold border transition cursor-pointer ${
                      sel ? op.btnActivo : 'bg-neutral-950/60 text-neutral-300 border-neutral-800'
                    }`}
                  >
                    <span className={`h-3 w-3 rounded-full ${op.swatch}`} />
                    <span>{op.nombre}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-bold uppercase tracking-wider opacity-85">
              Modo de pantalla
            </span>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setModoPerfil('oscuro')}
                className={`rounded-xl py-2 text-xs font-extrabold border transition cursor-pointer ${
                  modoPerfil === 'oscuro'
                    ? 'bg-amber-400 text-neutral-950 border-amber-300'
                    : 'bg-neutral-950/60 text-neutral-300 border-neutral-800'
                }`}
              >
                🌙 Modo Oscuro
              </button>
              <button
                type="button"
                onClick={() => setModoPerfil('claro')}
                className={`rounded-xl py-2 text-xs font-extrabold border transition cursor-pointer ${
                  modoPerfil === 'claro'
                    ? 'bg-amber-400 text-neutral-950 border-amber-300'
                    : 'bg-neutral-950/60 text-neutral-300 border-neutral-800'
                }`}
              >
                ☀️ Modo Claro
              </button>
            </div>
          </div>

          {errorPerfil && (
            <p className="text-xs text-red-300 bg-red-950/60 border border-red-700 rounded-xl p-2.5">
              {errorPerfil}
            </p>
          )}

          <button
            type="submit"
            disabled={guardandoPerfil}
            className={`w-full rounded-xl border font-extrabold text-sm py-3 transition disabled:opacity-60 cursor-pointer ${estilosAcento.btnActivo}`}
          >
            {guardandoPerfil
              ? 'Guardando perfil...'
              : esEdicionPosterior
              ? 'Guardar cambios del perfil'
              : 'Guardar perfil y continuar'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className={`rounded-3xl border p-6 sm:p-7 space-y-6 shadow-2xl ${superficieCard}`}>
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-800/40 pb-4">
          <div>
            <p className={`text-xs font-bold uppercase tracking-widest ${estilosAcento.textoAcento}`}>
              AlfajorPedia · Salas
            </p>
            <h2 className="text-2xl font-black">Crear o unirse a una sala</h2>
            <p className="text-xs opacity-75 mt-0.5">
              Sesión verificada en Supabase Auth. Las operaciones de salas en servidor se habilitan en la Etapa 2B.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold ${estilosAcento.btnActivo}`}
            >
              Sala activa: {config.salaNombre}
            </span>
            {usuarioAuthId && (
              <button
                type="button"
                onClick={handleCerrarSesionTotal}
                className="rounded-xl border border-neutral-700 bg-black/25 hover:border-neutral-500 px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                Cerrar sesión
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <form
            onSubmit={handleCrearSalaTemporalLocal}
            className="rounded-2xl border border-neutral-800/40 bg-black/15 p-4 space-y-3.5"
          >
            <div>
              <h3 className="text-base font-extrabold">Crear sala</h3>
              <p className="text-xs opacity-75">
                Generá una contraseña aleatoria para compartir con tu grupo.
              </p>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
                Nombre de la sala
              </label>
              <input
                type="text"
                value={nombreNuevaSala}
                onChange={(e) => setNombreNuevaSala(e.target.value)}
                placeholder="Ej: Alfajoreros de Córdoba"
                className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${inputClase}`}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
                Contraseña aleatoria
              </label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <input
                    type={mostrarPassGenerada ? 'text' : 'password'}
                    value={passwordGenerada}
                    onChange={(e) => setPasswordGenerada(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2 pr-14 text-sm font-mono font-bold focus:outline-none ${inputClase}`}
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPassGenerada((prev) => !prev)}
                    className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold hover:underline cursor-pointer ${estilosAcento.textoAcento}`}
                  >
                    {mostrarPassGenerada ? 'Ocultar' : 'Ver'}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setPasswordGenerada(generarPasswordAleatoria(8))}
                  className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-extrabold transition cursor-pointer ${estilosAcento.btnActivo}`}
                >
                  Generar otra
                </button>
              </div>
            </div>
            <button
              type="submit"
              className={`w-full rounded-xl border py-2.5 text-sm font-extrabold transition cursor-pointer ${estilosAcento.btnActivo}`}
            >
              Crear sala
            </button>
          </form>

          <form
            onSubmit={handleUnirseASalaLocal}
            className="rounded-2xl border border-neutral-800/40 bg-black/15 p-4 space-y-3.5"
          >
            <div>
              <h3 className="text-base font-extrabold">Unirse a una sala</h3>
              <p className="text-xs opacity-75">
                Seleccioná una sala de abajo o escribí su nombre y contraseña.
              </p>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
                Nombre de la sala
              </label>
              <input
                type="text"
                value={salaObjetivoUnirse}
                onChange={(e) => setSalaObjetivoUnirse(e.target.value)}
                placeholder="Ej: Sala General"
                className={`w-full rounded-xl border px-3 py-2 text-sm focus:outline-none ${inputClase}`}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold uppercase tracking-wider opacity-85">
                Contraseña de la sala
              </label>
              <div className="relative">
                <input
                  type={mostrarPassUnirse ? 'text' : 'password'}
                  value={passwordUnirse}
                  onChange={(e) => setPasswordUnirse(e.target.value)}
                  placeholder="Ingresá la contraseña..."
                  className={`w-full rounded-xl border px-3 py-2 pr-14 text-sm focus:outline-none ${inputClase}`}
                />
                <button
                  type="button"
                  onClick={() => setMostrarPassUnirse((prev) => !prev)}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold hover:underline cursor-pointer ${estilosAcento.textoAcento}`}
                >
                  {mostrarPassUnirse ? 'Ocultar' : 'Ver'}
                </button>
              </div>
            </div>
            <button
              type="submit"
              className={`w-full rounded-xl border py-2.5 text-sm font-extrabold transition cursor-pointer ${estilosAcento.btnActivo}`}
            >
              Unirse a la sala
            </button>
          </form>
        </div>

        {errorSala && (
          <p className="text-xs text-red-300 bg-red-950/60 border border-red-700 rounded-xl p-3">
            {errorSala}
          </p>
        )}
        {mensajeSala && (
          <p className="text-xs text-emerald-300 bg-emerald-950/50 border border-emerald-700 rounded-xl p-3">
            {mensajeSala}
          </p>
        )}

        <div className="space-y-3 pt-2 border-t border-neutral-800/40">
          <h3 className="text-sm font-extrabold uppercase tracking-wider opacity-85">
            Salas disponibles ({salas.length})
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {salas.map((sala) => {
              const esActiva = config.salaNombre === sala.nombre;
              return (
                <div
                  key={sala.id}
                  onClick={() => {
                    setSalaObjetivoUnirse(sala.nombre);
                    setErrorSala(null);
                  }}
                  className={`rounded-2xl border p-3.5 space-y-1.5 cursor-pointer transition ${
                    esActiva
                      ? `${estilosAcento.bordeAcento} bg-white/10`
                      : 'border-neutral-800/50 hover:border-neutral-600'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-extrabold truncate">{sala.nombre}</p>
                    <span className="text-[10px] font-mono opacity-75 shrink-0">{sala.codigo}</span>
                  </div>
                  <p className="text-xs opacity-75">
                    Creador: <strong>{sala.creador}</strong> · Miembros:{' '}
                    <strong>{sala.miembros.length}</strong>
                  </p>
                  <p className="text-[11px] opacity-75 pt-0.5">
                    🔒 {esActiva ? 'Seleccionada' : 'Clic para elegir'}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}