// Los diez proyectos, con los mismos datos que src/content/proyectos/*.md.
// `img` es la foto elegida para el hero (generada en design/heroes/img/);
// `foco` es el punto que se conserva al recortar (x, y en 0..1, desde arriba
// a la izquierda, igual que object-position).
//
// El orden es EDITORIAL PARA EL HERO, no el del cilindro: abre con la obra
// más fuerte. Si una opción se elige, el orden se discute aparte.

const R = new URL('../img/', import.meta.url).href;

export const ESTADOS = {
  'en-proceso': 'En proceso',
  proximamente: 'Próximamente',
  terminado: 'Terminado',
};

export const PROYECTOS = [
  { slug: 'villa-platero', nombre: 'Villa Platero', barrio: 'Prado', anio: 2028, estado: 'proximamente', dato: '24 unidades', img: R + 'villa-platero.webp', foco: [0.5, 0.56] },
  { slug: 'terrazas-de-cajal', nombre: 'Terrazas de Cajal', barrio: 'La Blanqueada', anio: 2027, estado: 'en-proceso', dato: '20 unidades', img: R + 'terrazas-de-cajal.webp', foco: [0.5, 0.42] },
  { slug: 'vila-rodona', nombre: 'Vila Rodona', barrio: 'Brazo Oriental', anio: 2028, estado: 'proximamente', dato: '10 unidades', img: R + 'vila-rodona.webp', foco: [0.5, 0.5] },
  { slug: 'sushi-wok', nombre: 'Sushi WOK Perú', barrio: 'Carrasco', anio: 2026, estado: 'terminado', dato: 'Restaurant', img: R + 'sushi-wok.webp', foco: [0.5, 0.5] },
  { slug: 'chana-i', nombre: 'Chana I', barrio: 'Cordón', anio: 2028, estado: 'proximamente', dato: '35 unidades', img: R + 'chana-i.webp', foco: [0.5, 0.5] },
  { slug: 'terrazas-de-italia', nombre: 'Terrazas de Italia', barrio: 'La Blanqueada', anio: 2025, estado: 'terminado', dato: '13 unidades', img: R + 'terrazas-de-italia.webp', foco: [0.5, 0.45] },
  { slug: 'patios-del-regimiento', nombre: 'Patios del Regimiento', barrio: 'Brazo Oriental', anio: 2025, estado: 'terminado', dato: '9 unidades', img: R + 'patios-del-regimiento.webp', foco: [0.5, 0.5] },
  { slug: 'cavas-de-haedo', nombre: 'Cavas de Haedo', barrio: 'Pocitos', anio: 2022, estado: 'terminado', dato: '6 unidades', img: R + 'cavas-de-haedo.webp', foco: [0.5, 0.5] },
  { slug: 'patios-del-vitraux', nombre: 'Patios del Vitraux', barrio: 'Palermo', anio: 2021, estado: 'terminado', dato: '8 unidades', img: R + 'patios-del-vitraux.webp', foco: [0.5, 0.55] },
  { slug: 'patios-maldonado', nombre: 'Patios Maldonado', barrio: 'Palermo', anio: 2020, estado: 'terminado', dato: '12 unidades', img: R + 'patios-maldonado.webp', foco: [0.5, 0.62] },
];

export const meta = (p) => `${p.barrio} · ${p.anio} · ${p.dato}`;
