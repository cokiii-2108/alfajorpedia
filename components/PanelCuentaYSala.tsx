'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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
  miembros: string[];
};

export type ConfigPerfilSala = {
  apodo: string;
  salaNombre: string;
  acento: ColorAcentoApp;
  modo: ModoTemaApp;
};

type CuentaCorreoRegistrada = {
  email: string;
  password: string;
  creadaEn: string;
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

const STORAGE_KEY_PERFILES_POR_MAIL = 'alfajorpedia_perfiles_unicos_v1';
const STORAGE_KEY_SALAS_GRUPO = 'alfajorpedia_salas_grupo_v1';
const STORAGE_KEY_CUENTAS_CORREO = 'alfajorpedia_cuentas_correo_v1';
const STORAGE_KEY_SESION_ACTIVA = 'alfajorpedia_correo_autenticado_v1';

const SALAS_INICIALES: SalaGrupo[] = [
  {
    id: 'sala-general',
    nombre: 'Sala General',
    codigo: 'ALFA-01',
    password: 'dulce123',
    creador: 'Sistema',
    miembros: [],
  },
  {
    id: 'grupo-alfajorero',
    nombre: 'Grupo Alfajorero',
    codigo: 'ALFA-02',
    password: 'cacao70',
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

export function PanelCuentaYSala({
  config,
  onChangeConfig,
  onAutenticacionCompleta,
  soloLobbySalas = false,
  abrirPersonalizarDirecto = false,
  onCerrarPersonalizar,
  onEntrarASala,
  onVolverACuenta,
}: {
  config: ConfigPerfilSala;
  onChangeConfig: (next: ConfigPerfilSala) => void;
  onAutenticacionCompleta?: (perfil: PerfilUnicoUsuario) => void;
  soloLobbySalas?: boolean;
  abrirPersonalizarDirecto?: boolean;
  onCerrarPersonalizar?: () => void;
  onEntrarASala?: (sala: SalaGrupo) => void;
  onVolverACuenta?: () => void;
}) {
  const [verificandoSesion, setVerificandoSesion] = useState(true);
  const [pasoActual, setPasoActual] = useState<'auth' | 'perfil' | 'salas'>(
    soloLobbySalas ? 'salas' : 'auth'
  );

  const [modoAuth, setModoAuth] = useState<'login' | 'registro'>('login');
  const [proveedorActivo, setProveedorActivo] = useState('correo');
  const [cargandoGoogle, setCargandoGoogle] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [mostrarPassLogin, setMostrarPassLogin] = useState(false);
  const [errorAuth, setErrorAuth] = useState<string | null>(null);
  const [mensajeAuth, setMensajeAuth] = useState<string | null>(null);

  const [cuentasCorreo, setCuentasCorreo] = useState<Record<string, CuentaCorreoRegistrada>>({});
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

  useEffect(() => {
    configRef.current = config;
    onChangeConfigRef.current = onChangeConfig;
    onAutenticacionCompletaRef.current = onAutenticacionCompleta;
  }, [config, onChangeConfig, onAutenticacionCompleta]);

  useEffect(() => {
    setPasswordGenerada(generarPasswordAleatoria(8));
  }, []);

  const emailActivo = useMemo(() => {
    if (emailInput.trim()) return emailInput.trim().toLowerCase();
    try {
      return (localStorage.getItem(STORAGE_KEY_SESION_ACTIVA) || '').trim().toLowerCase();
    } catch {
      return '';
    }
  }, [emailInput]);

  useEffect(() => {
    const cuentasGuardadas = leerJSONSeguro<Record<string, CuentaCorreoRegistrada>>(
      STORAGE_KEY_CUENTAS_CORREO,
      {}
    );
    const perfilesGuardados = leerJSONSeguro<Record<string, PerfilUnicoUsuario>>(
      STORAGE_KEY_PERFILES_POR_MAIL,
      {}
    );
    const salasGuardadas = leerJSONSeguro<SalaGrupo[]>(
      STORAGE_KEY_SALAS_GRUPO,
      SALAS_INICIALES
    );

    setCuentasCorreo(cuentasGuardadas);
    setPerfilesPorEmail(perfilesGuardados);
    if (Array.isArray(salasGuardadas) && salasGuardadas.length > 0) {
      setSalas(salasGuardadas);
    }

    let correoSesion = '';
    try {
      correoSesion = (localStorage.getItem(STORAGE_KEY_SESION_ACTIVA) || '').trim().toLowerCase();
    } catch {
      correoSesion = '';
    }

    const cfgInicial = configRef.current;

    if (correoSesion) {
      setEmailInput(correoSesion);
      const perfilExistente = perfilesGuardados[correoSesion];
      if (perfilExistente) {
        setApodoPerfil(perfilExistente.apodo);
        setBioPerfil(perfilExistente.bio);
        setAcentoPerfil(perfilExistente.acento);
        setModoPerfil(perfilExistente.modo);
        setProveedorActivo(perfilExistente.proveedor || 'correo');
      } else {
        setApodoPerfil(cfgInicial.apodo || '');
        setAcentoPerfil(cfgInicial.acento);
        setModoPerfil(cfgInicial.modo);
      }
    } else {
      setApodoPerfil(cfgInicial.apodo || '');
      setAcentoPerfil(cfgInicial.acento);
      setModoPerfil(cfgInicial.modo);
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
    let ultimoUsuarioProcesado = '';

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((evento, session) => {
      if (evento === 'INITIAL_SESSION' && !session) {
        setVerificandoSesion(false);
        return;
      }

      if (evento === 'SIGNED_OUT') {
        ultimoUsuarioProcesado = '';
        return;
      }

      if (
        (evento !== 'SIGNED_IN' && evento !== 'INITIAL_SESSION') ||
        !session?.user
      ) {
        return;
      }

      const usuario = session.user;
      const mail = usuario.email?.trim().toLowerCase();

      if (!mail || ultimoUsuarioProcesado === usuario.id) {
        return;
      }

      ultimoUsuarioProcesado = usuario.id;

      const perfiles = leerJSONSeguro<Record<string, PerfilUnicoUsuario>>(
        STORAGE_KEY_PERFILES_POR_MAIL,
        {}
      );

      const perfilExistente = perfiles[mail];
      const cfgActual = configRef.current;

      setEmailInput(mail);
      setProveedorActivo('google');
      setCargandoGoogle(false);

      try {
        localStorage.setItem(STORAGE_KEY_SESION_ACTIVA, mail);
      } catch {
        // Ignorar errores de almacenamiento
      }

      if (perfilExistente) {
        setApodoPerfil(perfilExistente.apodo);
        setBioPerfil(perfilExistente.bio);
        setAcentoPerfil(perfilExistente.acento);
        setModoPerfil(perfilExistente.modo);

        onChangeConfigRef.current({
          apodo: perfilExistente.apodo,
          salaNombre: cfgActual.salaNombre,
          acento: perfilExistente.acento,
          modo: perfilExistente.modo,
        });

        onAutenticacionCompletaRef.current?.(perfilExistente);
        setPasoActual('salas');
      } else {
        const nombreGoogle =
          usuario.user_metadata?.full_name ||
          usuario.user_metadata?.name ||
          '';

        setApodoPerfil(nombreGoogle);
        setBioPerfil('');
        setAcentoPerfil(cfgActual.acento);
        setModoPerfil(cfgActual.modo);
        setPasoActual('perfil');
      }

      setVerificandoSesion(false);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (abrirPersonalizarDirecto) {
      const perfilesGuardados = leerJSONSeguro<Record<string, PerfilUnicoUsuario>>(
        STORAGE_KEY_PERFILES_POR_MAIL,
        perfilesPorEmail
      );
      const mailActual = emailActivo;
      const existente = mailActual ? perfilesGuardados[mailActual] : undefined;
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
  }, [abrirPersonalizarDirecto, soloLobbySalas, emailActivo, config.apodo, config.acento, config.modo]);

  const esClaro = (soloLobbySalas || abrirPersonalizarDirecto ? config.modo : modoPerfil) === 'claro';
  const acentoActual = soloLobbySalas || abrirPersonalizarDirecto ? config.acento : acentoPerfil;
  const estilosAcento = obtenerEstilosAcento(acentoActual);

  const superficieCard = esClaro
    ? 'bg-white border-neutral-200 text-neutral-900'
    : 'bg-neutral-900/90 border-neutral-800 text-neutral-100';

  const inputClase = esClaro
    ? 'bg-neutral-100 border-neutral-300 text-neutral-900 placeholder:text-neutral-500'
    : 'bg-neutral-950 border-neutral-800 text-white placeholder:text-neutral-500';

  function handleEmailAuth(e: React.FormEvent) {
    e.preventDefault();
    setErrorAuth(null);
    setMensajeAuth(null);
    setProveedorActivo('correo');

    const mailLimpio = emailInput.trim().toLowerCase();
    if (!mailLimpio || !passwordInput) {
      setErrorAuth('Ingresá tu correo y contraseña.');
      return;
    }

    const cuentasActuales = leerJSONSeguro<Record<string, CuentaCorreoRegistrada>>(
      STORAGE_KEY_CUENTAS_CORREO,
      cuentasCorreo
    );
    const perfilesActuales = leerJSONSeguro<Record<string, PerfilUnicoUsuario>>(
      STORAGE_KEY_PERFILES_POR_MAIL,
      perfilesPorEmail
    );

    if (modoAuth === 'registro') {
      if (passwordInput.length < 6) {
        setErrorAuth('Creá una contraseña de al menos 6 caracteres.');
        return;
      }

      if (cuentasActuales[mailLimpio]) {
        setErrorAuth('Ese correo ya está registrado. Cambiá a "Correo y contraseña" para ingresar.');
        return;
      }

      const nuevaCuenta: CuentaCorreoRegistrada = {
        email: mailLimpio,
        password: passwordInput,
        creadaEn: new Date().toISOString().slice(0, 10),
      };

      const siguientesCuentas = {
        ...cuentasActuales,
        [mailLimpio]: nuevaCuenta,
      };

      setCuentasCorreo(siguientesCuentas);
      guardarJSONSeguro(STORAGE_KEY_CUENTAS_CORREO, siguientesCuentas);
      try {
        localStorage.setItem(STORAGE_KEY_SESION_ACTIVA, mailLimpio);
      } catch {
        // Ignorar error
      }

      setEmailInput(mailLimpio);
      setPasswordInput('');
      setApodoPerfil('');
      setBioPerfil('');
      setMensajeAuth('Cuenta registrada y contraseña guardada. Completá tu perfil.');
      setPasoActual('perfil');
      return;
    }

    const cuentaRegistrada = cuentasActuales[mailLimpio];
    if (!cuentaRegistrada) {
      setErrorAuth(
        'Este correo no está registrado. Primero creá tu cuenta y contraseña en "Crear cuenta correo".'
      );
      return;
    }

    if (cuentaRegistrada.password !== passwordInput) {
      setErrorAuth('Contraseña incorrecta para este correo.');
      return;
    }

    setCuentasCorreo(cuentasActuales);
    try {
      localStorage.setItem(STORAGE_KEY_SESION_ACTIVA, mailLimpio);
    } catch {
      // Ignorar error
    }

    setEmailInput(mailLimpio);
    setPasswordInput('');

    const perfilExistente = perfilesActuales[mailLimpio];
    if (perfilExistente) {
      setApodoPerfil(perfilExistente.apodo);
      setBioPerfil(perfilExistente.bio);
      setAcentoPerfil(perfilExistente.acento);
      setModoPerfil(perfilExistente.modo);
      onChangeConfig({
        apodo: perfilExistente.apodo,
        salaNombre: config.salaNombre,
        acento: perfilExistente.acento,
        modo: perfilExistente.modo,
      });
      onAutenticacionCompleta?.(perfilExistente);
      setPasoActual('salas');
    } else {
      setPasoActual('perfil');
    }
  }

  async function handleGoogleAuth() {
    setErrorAuth(null);
    setMensajeAuth(null);
    setProveedorActivo('google');
    setCargandoGoogle(true);

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });

    if (error) {
      setErrorAuth(`No se pudo iniciar sesión con Google: ${error.message}`);
      setCargandoGoogle(false);
    }
  }

  function handleGuardarPerfilUnico(e: React.FormEvent) {
    e.preventDefault();
    setErrorPerfil(null);

    if (!apodoPerfil.trim()) {
      setErrorPerfil('Ingresá tu nombre o apodo para guardar tu perfil.');
      return;
    }

    const mailLimpio = emailActivo || 'usuario-local@alfajorpedia.app';
    const perfilesActuales = leerJSONSeguro<Record<string, PerfilUnicoUsuario>>(
      STORAGE_KEY_PERFILES_POR_MAIL,
      perfilesPorEmail
    );
    const previo = perfilesActuales[mailLimpio];

    const perfilFinal: PerfilUnicoUsuario = {
      identificadorEmail: mailLimpio,
      proveedor: proveedorActivo || previo?.proveedor || 'correo',
      apodo: apodoPerfil.trim(),
      bio: bioPerfil.trim(),
      acento: acentoPerfil,
      modo: modoPerfil,
      creadoEn: previo?.creadoEn || new Date().toISOString().slice(0, 10),
    };

    const siguientesPerfiles = {
      ...perfilesActuales,
      [mailLimpio]: perfilFinal,
    };

    setPerfilesPorEmail(siguientesPerfiles);
    guardarJSONSeguro(STORAGE_KEY_PERFILES_POR_MAIL, siguientesPerfiles);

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
  }

  function handleCrearSalaConPassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorSala(null);
    setMensajeSala(null);

    if (!nombreNuevaSala.trim()) {
      setErrorSala('Poné un nombre para la sala.');
      return;
    }

    const passGuardada = passwordGenerada.trim() || generarPasswordAleatoria(8);
    const codigoCorto = `ALFA-${Math.floor(10 + Math.random() * 89)}`;
    const creadorNombre = apodoPerfil.trim() || config.apodo || emailActivo || 'Jugador';

    const nueva: SalaGrupo = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      nombre: nombreNuevaSala.trim(),
      codigo: codigoCorto,
      password: passGuardada,
      creador: creadorNombre,
      miembros: emailActivo ? [emailActivo] : [],
    };

    const salasActuales = leerJSONSeguro<SalaGrupo[]>(STORAGE_KEY_SALAS_GRUPO, salas);
    const actualizadas = [nueva, ...salasActuales];
    setSalas(actualizadas);
    guardarJSONSeguro(STORAGE_KEY_SALAS_GRUPO, actualizadas);
    setNombreNuevaSala('');
    setPasswordGenerada(generarPasswordAleatoria(8));
    setSalaObjetivoUnirse(nueva.nombre);
    setPasswordUnirse(passGuardada);
    setMensajeSala(
      `Sala "${nueva.nombre}" creada. Contraseña generada: ${passGuardada} (cargada en el campo para unirte).`
    );
    onChangeConfig({ ...config, salaNombre: nueva.nombre });
  }

  function handleUnirseASala(e: React.FormEvent) {
    e.preventDefault();
    setErrorSala(null);
    setMensajeSala(null);

    const nombreBuscado = salaObjetivoUnirse.trim().toLowerCase();
    if (!nombreBuscado) {
      setErrorSala('Seleccioná o escribí el nombre de la sala a la que querés unirte.');
      return;
    }

    const salasActuales = leerJSONSeguro<SalaGrupo[]>(STORAGE_KEY_SALAS_GRUPO, salas);
    const salaEncontrada = salasActuales.find(
      (s) => s.nombre.trim().toLowerCase() === nombreBuscado
    );

    if (!salaEncontrada) {
      setErrorSala('No se encontró esa sala en la lista de salas disponibles.');
      return;
    }

    if (passwordUnirse.trim() !== salaEncontrada.password) {
      setErrorSala('La contraseña de la sala es incorrecta.');
      return;
    }

    const salasActualizadas = salasActuales.map((s) => {
      if (s.id !== salaEncontrada.id) return s;
      const yaEsta = emailActivo && s.miembros.includes(emailActivo);
      return {
        ...s,
        miembros: emailActivo && !yaEsta ? [...s.miembros, emailActivo] : s.miembros,
      };
    });

    setSalas(salasActualizadas);
    guardarJSONSeguro(STORAGE_KEY_SALAS_GRUPO, salasActualizadas);
    setPasswordUnirse('');
    setMensajeSala(`Te uniste a la sala "${salaEncontrada.nombre}".`);
    onChangeConfig({ ...config, salaNombre: salaEncontrada.nombre });
    onEntrarASala?.(salaEncontrada);
  }

  async function handleCerrarSesionTotal() {
    setPasswordInput('');
    setErrorAuth(null);
    setMensajeAuth(null);
    setCargandoGoogle(false);

    const { error } = await supabase.auth.signOut();

    if (error) {
      setErrorAuth(`No se pudo cerrar la sesión: ${error.message}`);
      return;
    }

    try {
      localStorage.removeItem(STORAGE_KEY_SESION_ACTIVA);
    } catch {
      // Ignorar error
    }

    setProveedorActivo('correo');
    setEmailInput('');
    setPasoActual('auth');
    onVolverACuenta?.();
  }

  if (verificandoSesion) {
    return (
      <div className="min-h-screen bg-neutral-950 text-neutral-200 flex items-center justify-center p-6">
        <p className="text-sm font-semibold">Verificando acceso...</p>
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
              Continuá con Google o usá tu correo y contraseña.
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
                Correo y contraseña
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
                Crear cuenta correo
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
              className="w-full rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-extrabold text-sm py-2.5 transition cursor-pointer"
            >
              {modoAuth === 'login' ? 'Ingresar' : 'Crear contraseña y registrar cuenta'}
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
                {esEdicionPosterior ? 'Personalizar Perfil' : 'Perfil Único Permanente'}
              </p>
              <h1 className="text-2xl font-black">
                {esEdicionPosterior ? 'Editá tu perfil y estilo' : 'Creá tu perfil'}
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
                Cambiar cuenta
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
            className={`w-full rounded-xl border font-extrabold text-sm py-3 transition cursor-pointer ${estilosAcento.btnActivo}`}
          >
            {esEdicionPosterior ? 'Guardar cambios del perfil' : 'Guardar perfil único e ir a Salas'}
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
              Ingresá a una sala para ver su catálogo desbloqueado, álbum y registros.
            </p>
          </div>
          <span
            className={`rounded-xl border px-3 py-1.5 text-xs font-extrabold ${estilosAcento.btnActivo}`}
          >
            Sala activa: {config.salaNombre}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <form
            onSubmit={handleCrearSalaConPassword}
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
            onSubmit={handleUnirseASala}
            className="rounded-2xl border border-neutral-800/40 bg-black/15 p-4 space-y-3.5"
          >
            <div>
              <h3 className="text-base font-extrabold">Unirse a una sala</h3>
              <p className="text-xs opacity-75">
                Seleccioná una sala de abajo o escribí su nombre y su contraseña.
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
                    <span className="text-[10px] font-mono opacity-75">{sala.codigo}</span>
                  </div>
                  <p className="text-xs opacity-75">
                    Creador: <strong>{sala.creador}</strong> · Miembros:{' '}
                    <strong>{sala.miembros.length}</strong>
                  </p>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] opacity-75">
                      🔒 Protegida con contraseña · {esActiva ? 'Seleccionada' : 'Clic para elegir'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}