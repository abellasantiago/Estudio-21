/**
 * Datos del estudio usados en varios lugares (header, contacto, footer,
 * SEO y JSON-LD). Centralizados acá para tocar una sola vez.
 */
export const site = {
  nombre: 'Estudio 21',
  nombreLargo: 'Estudio 21 — Arquitectura y desarrollo',
  descripcion:
    'Desarrolladora boutique en Montevideo. Concebimos, construimos y entregamos cada proyecto de principio a fin. Más de 15 proyectos en más de 10 años.',
  email: 'estudiodearquitectos21@gmail.com',
  // Dirección real del estudio (no modificar).
  direccion: {
    calle: '21 de Setiembre 3024',
    ciudad: 'Montevideo',
    pais: 'Uruguay',
    paisISO: 'UY',
  },
  // Link a Google Maps por búsqueda de la dirección (sin necesidad de coordenadas).
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=21+de+Setiembre+3024+Montevideo',
  // El teléfono del estudio es el mismo número de WhatsApp, y va en las TRES
  // formas que pide cada consumidor: internacional para el JSON-LD (que lo
  // leen buscadores de cualquier país), como se escribe acá para mostrarlo en
  // Contacto, y los dígitos pelados que exige wa.me. Si cambia el número,
  // cambian los tres.
  telefono: '+598 99 421 576' as string | null,
  telefonoVisible: '099 421 576' as string | null,
  whatsapp: '59899421576' as string | null, // sin +, para wa.me
  // PENDIENTE: completar si querés sumarlo al sitio.
  instagram: null as string | null, // ej. 'https://instagram.com/...'
  // A dónde manda el formulario de Contacto. El sitio es estático (GitHub
  // Pages): no hay servidor propio que reciba un POST, así que lo recibe
  // Web3Forms, que lo reenvía por mail. La casilla de destino es la de la cuenta
  // a la que pertenece `formAccessKey`. La clave es pública (viaja en el HTML):
  // no es un secreto.
  // Con `formEndpoint` en `null` el formulario no se rompe: arma el correo con
  // los datos ya escritos y lo abre en el cliente de mail del visitante. Es un
  // respaldo, no un envío (puede no haber cliente configurado).
  formEndpoint: 'https://api.web3forms.com/submit' as string | null,
  formAccessKey: 'bab4f182-0fa5-4457-9c4e-589e750b359d',
  // Imagen por defecto para compartir (Open Graph / Twitter), en public/.
  // 1200×630, logo sobre papel; la genera scripts/generar-marca.mjs (BaseHead
  // declara esas medidas y le suma el `base`). Para proyectos con portada,
  // cada página usa su propia portada como imagen OG (ver ProjectLayout).
  ogImage: '/og-default.png',
} as const;

/**
 * Link de WhatsApp con el mensaje ya escrito. Lo usan el botón flotante y la
 * fila de Contacto: con el texto en un solo lugar, los dos abren el mismo chat
 * y no hay forma de que uno quede con un saludo viejo.
 */
export const whatsappHref = site.whatsapp
  ? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(
      'Hola, Estudio 21. Quería hacerles una consulta.',
    )}`
  : null;
