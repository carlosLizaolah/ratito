# Ratito ⏱️ — ejercicio en casa para mamás y papás

Web app instalable (PWA) con rutinas cortas, sin equipo y guiadas por voz, para quienes no tienen tiempo de ir al gimnasio.

## Funciones

- **Rutinas de 5, 10, 15 o 20 minutos**, generadas al momento: calentamiento → circuito → estiramiento.
- **3 niveles** (principiante 30/30 s, intermedio 40/20 s, avanzado 45/15 s) y **enfoque** (cuerpo completo, piernas, tren superior, abdomen, cardio).
- **🤫 Modo silencioso:** sin saltos ni golpes, para cuando el bebé duerme o hay vecinos abajo.
- **👧 Con mis hijos:** prioriza ejercicios que pueden hacer juntos y agrega ideas para convertirlos en juego.
- **Temporizador guiado:** voz en español, pitidos en los últimos 3 s, aviso de "cambia de lado", pausa/saltar/anterior y pantalla siempre encendida (Wake Lock).
- **Motivación:** racha de días, meta semanal configurable, minutos totales e historial.
- **Funciona sin internet** y se instala en la pantalla de inicio. Los datos se guardan solo en el dispositivo (`localStorage`).

## Cómo correrla

Requiere Node.js 18 o superior y no tiene dependencias.

```bash
npm start          # http://localhost:5173
npm run start:lan  # expone en tu red local para abrirla desde el celular
npm test           # pruebas de la lógica de rutinas
```

> Para instalarla como app en el celular (y para que funcione offline) se necesita HTTPS. Sirve cualquier hosting estático, como GitHub Pages, Netlify o Vercel. Si cambias archivos, sube la versión de `CACHE` en `sw.js`.

## Estructura

| Archivo | Qué hace |
|---|---|
| `exercises.js` | Catálogo de ejercicios (nivel, categoría, silencioso, apto para niños, tips) |
| `animations.js` | Animación de cada ejercicio (figura en SVG con poses clave que se interpolan) |
| `workout.js` | Lógica pura: genera rutinas y calcula racha y metas (se prueba con Node) |
| `app.js` | Interfaz, temporizador, voz, sonido y almacenamiento |
| `index.html`, `styles.css` | Vistas: inicio, vista previa, sesión y fin |
| `sw.js`, `manifest.webmanifest`, `icon.svg` | PWA: modo offline e instalación |
| `server.js` | Servidor estático mínimo para desarrollo |

Para agregar un ejercicio basta con añadir un objeto a `exercises.js`. La rutina lo toma automáticamente según sus propiedades.
