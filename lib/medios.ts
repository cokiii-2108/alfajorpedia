export type MediaConfig = {
  logoUrl?: string;
  imagenUrl?: string;
};

// Rutas locales en public/marcas/... o URLs externas completas ('https://...').
// Dejá comentado o sin archivo los que todavía no creaste: la carta mostrará
// automáticamente la sigla de respaldo sin errores.
export const MEDIOS_POR_MARCA: Record<string, MediaConfig> = {
  'Abuela Goye': { logoUrl: '/marcas/abuela-goye.png' },
  'Al Ferneé': { logoUrl: '/marcas/al-fernee.png' },
  'Alfajores Orenses': { logoUrl: '/marcas/alfajores-orenses.png' },
  'Alfajores Santa Fe': { logoUrl: '/marcas/alfajores-santa-fe.png' },
  'Arcor': { logoUrl: '/marcas/arcor.png' },
  'Bagley': { logoUrl: '/marcas/bagley.png' },
  'Balcarce': { logoUrl: '/marcas/balcarce.png' },
  'Bodega Jesús Vilte': { logoUrl: '/marcas/bodega-jesus-vilte.png' },
  'Cachafaz': { logoUrl: '/marcas/cachafaz.png' },
  'Capitán del Espacio': { logoUrl: '/marcas/capitan-del-espacio.png' },
  'Chalteños': { logoUrl: '/marcas/chaltenos.png' },
  'Chammás': { logoUrl: '/marcas/chammas.png' },
  'Chocolezza': { logoUrl: '/marcas/chocolezza.png' },
  'Culpa de los Dos': { logoUrl: '/marcas/culpa-de-los-dos.png' },
  'Del Montañés': { logoUrl: '/marcas/del-montanes.png' },
  'Del Turista': { logoUrl: '/marcas/del-turista.png' },
  'Delicias del Norte': { logoUrl: '/marcas/delicias-del-norte.png' },
  'Dulce Cobo': { logoUrl: '/marcas/dulce-cobo.png' },
  'Dulces de Cuyo': { logoUrl: '/marcas/dulces-de-cuyo.png' },
  'Ególatra': { logoUrl: '/marcas/egolatra.png' },
  'El Nazareno': { logoUrl: '/marcas/el-nazareno.png' },
  'El Rodeo': { logoUrl: '/marcas/el-rodeo.png' },
  'El Tucumano': { logoUrl: '/marcas/el-tucumano.png' },
  'Elmira Castro': { logoUrl: '/marcas/elmira-castro.png' },
  'Entre Dos': { logoUrl: '/marcas/entre-dos.png' },
  'Estancia El Rosario': { logoUrl: '/marcas/estancia-el-rosario.png' },
  'Fantoche': { logoUrl: '/marcas/fantoche.png' },
  'Fenoglio': { logoUrl: '/marcas/fenoglio.png' },
  'Fin del Mundo': { logoUrl: '/marcas/fin-del-mundo.png' },
  'Gayalí': { logoUrl: '/marcas/gayali.png' },
  'Guaymallén': { logoUrl: '/marcas/guaymallen.png' },
  'Gula': { logoUrl: '/marcas/gula.png' },
  'Guolis': { logoUrl: '/marcas/guolis.png' },
  'Havanna': { logoUrl: '/marcas/havanna.png' },
  'Jauja': { logoUrl: '/marcas/jauja.png' },
  'Jorgito': { logoUrl: '/marcas/jorgito.png' },
  'La Aldea': { logoUrl: '/marcas/la-aldea.png' },
  'La Costanera': { logoUrl: '/marcas/la-costanera.png' },
  'La Goulue': { logoUrl: '/marcas/la-goulue.png' },
  'La Maga': { logoUrl: '/marcas/la-maga.png' },
  'La Nirva': { logoUrl: '/marcas/la-nirva.png' },
  'La Olla de Cobre': { logoUrl: '/marcas/la-olla-de-cobre.png' },
  'La Pampa Dulce': { logoUrl: '/marcas/la-pampa-dulce.png' },
  'La Pulpería de Uribe': { logoUrl: '/marcas/la-pulperia-de-uribe.png' },
  'La Quinta': { logoUrl: '/marcas/la-quinta.png' },
  'La Salteña Regional': { logoUrl: '/marcas/la-saltena-regional.png' },
  'Las Claritas': { logoUrl: '/marcas/las-claritas.png' },
  "Lucciano's": { logoUrl: '/marcas/lucciano-s.png' },
  'Mamazza': { logoUrl: '/marcas/mamazza.png' },
  'Mamuschka': { logoUrl: '/marcas/mamuschka.png' },
  'Marley': { logoUrl: '/marcas/marley.png' },
  'Memorable': { logoUrl: '/marcas/memorable.png' },
  'Merengo': { logoUrl: '/marcas/merengo.png' },
  'Milagros del Cielo': { logoUrl: '/marcas/milagros-del-cielo.png' },
  'Milka': { logoUrl: '/marcas/milka.png' },
  'Mondelez': { logoUrl: '/marcas/mondelez.png' },
  'Montemar': { logoUrl: '/marcas/montemar.png' },
  'Nevares': { logoUrl: '/marcas/nevares.png' },
  'Portal del Viento': { logoUrl: '/marcas/portal-del-viento.png' },
  'Punta Ballena': { logoUrl: '/marcas/punta-ballena.png' },
  'Rapa Nui': { logoUrl: '/marcas/rapa-nui.png' },
  'Rasta': { logoUrl: '/marcas/rasta.png' },
  'Sabores del Litoral': { logoUrl: '/marcas/sabores-del-litoral.png' },
  'Sabores Riojanos': { logoUrl: '/marcas/sabores-riojanos.png' },
  'Selva Dulce': { logoUrl: '/marcas/selva-dulce.png' },
  'Señor Alfajor': { logoUrl: '/marcas/senor-alfajor.png' },
  'Sierras de San Luis': { logoUrl: '/marcas/sierras-de-san-luis.png' },
  'Terrabusi': { logoUrl: '/marcas/terrabusi.png' },
  'Thionis Chocolates': { logoUrl: '/marcas/thionis-chocolates.png' },
  'Vimar': { logoUrl: '/marcas/vimar.png' },
};

export function normalizarClaveMarca(marca: string): string {
  return marca.trim().toLowerCase();
}

export function resolverLogoMarca(marca: string): string | null {
  const clave = normalizarClaveMarca(marca);
  for (const [nombreMarca, cfg] of Object.entries(MEDIOS_POR_MARCA)) {
    if (nombreMarca.toLowerCase() === clave && cfg.logoUrl) {
      return cfg.logoUrl;
    }
  }
  return null;
}

export function resolverImagenAlfajor(
  alfajor: { nombre: string; marca: string; imagen_url?: string | null }
): string | null {
  if (alfajor.imagen_url && alfajor.imagen_url.trim().length > 0) {
    return alfajor.imagen_url.trim();
  }
  const clave = normalizarClaveMarca(alfajor.marca);
  for (const [nombreMarca, cfg] of Object.entries(MEDIOS_POR_MARCA)) {
    if (nombreMarca.toLowerCase() === clave && cfg.imagenUrl) {
      return cfg.imagenUrl;
    }
  }
  return null;
}