# AGENTS.md — Contexto del Proyecto

El contexto del proyecto para cualquier agente vive en **[`CLAUDE.md`](CLAUDE.md)**:
leelo entero antes de tocar el sitio. Es un resumen vivo de cómo es el sitio
hoy (estética, arquitectura, decisiones tomadas, cómo verificar y pendientes).

Este archivo era una copia de aquel y había quedado congelada en octubre de
2026, contradiciendo el sitio actual (orden de las secciones, proporción de las
cards, reglas que ya no existen). Para que no vuelva a pasar, no se duplica:
cualquier cambio de contexto se escribe en `CLAUDE.md`.

Lo mínimo, por si se lee sólo esto:

- Sitio estático de **Estudio 21** con Astro + TypeScript + CSS propio; copy en
  español rioplatense. La fuente de verdad visual es `design/estudio21-home.html`:
  preservar la estética, no rediseñar.
- Se trabaja en `main`; un push a `main` publica en GitHub Pages. No hacer
  commits ni pushes sin que lo pida el usuario.
- Todo link o asset interno escrito a mano va prefijado con
  `import.meta.env.BASE_URL` (en Pages el sitio vive en `/Estudio-21`).
- Comandos: `npm run build`, `npm run check`, `npm run test:rapido` (tras el
  build) y `npm test` (con `npm run preview` corriendo; ver "Pruebas" en
  `CLAUDE.md`).
