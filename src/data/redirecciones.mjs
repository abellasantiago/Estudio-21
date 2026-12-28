/*
 * Direcciones del WordPress viejo → su lugar en este sitio.
 *
 * Salen del sitemap que publicaba estudio21arq.com antes de la mudanza
 * (2026-12-28). GitHub Pages no tiene redirecciones de servidor: cada una es
 * una página mínima que manda a la nueva (`src/pages/[...viejo].astro`).
 *
 * No están, a propósito, las que no tienen equivalente acá (/noticias-2/, las
 * dos notas genéricas de interiorismo, el archivo de autor): esas dan 404, que
 * es la respuesta correcta para algo que ya no existe.
 *
 * Es .mjs y no .ts porque también lo lee astro.config.mjs (el sitemap las
 * deja afuera).
 */

/** Ruta vieja (sin barras en los extremos) → ruta nueva, desde la raíz del sitio.
 * @type {Record<string, string>} */
export const redirecciones = {
  'cavas-de-haedo': '/proyectos/cavas-de-haedo/',
  'chana-i': '/proyectos/chana-i/',
  'patios-de-maldonado': '/proyectos/patios-maldonado/',
  'patios-del-regimiento': '/proyectos/patios-del-regimiento/',
  'patios-del-vitraux': '/proyectos/patios-del-vitraux/',
  'terrazas-de-cajal': '/proyectos/terrazas-de-cajal/',
  'terrazas-de-italia': '/proyectos/terrazas-de-italia/',
  'vila-rodona': '/proyectos/vila-rodona/',
  'villa-platero': '/proyectos/villa-platero/',
  'avances-en-chana-i': '/proyectos/chana-i/',
  nosotros: '/#nosotros',
  'en-proceso': '/#proyectos',
  proximamente: '/#proyectos',
  terminados: '/#proyectos',
  'category/proyectos': '/#proyectos',
};
