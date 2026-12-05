# GymTracker

Registro de entrenamientos de gimnasio: series, progreso, recuperación
muscular, tests con los sensores del móvil e imagen de cada sesión para compartir. Funciona
entera en el navegador, sin servidor y sin cuentas.

## Privacidad
- Tus datos se guardan solo en tu navegador. Nada se envía a ningún servidor.
- Puedes exportar e importar copias de seguridad (un archivo `.json`) desde Ajustes.

## Instalar como app
Se puede instalar desde el navegador (Ajustes › Instalar como app, o en el menú del navegador:
«Instalar app» o «Añadir a pantalla de inicio»). Instalada se abre desde su icono, a pantalla
completa, y funciona sin conexión: la web se guarda en el dispositivo (`sw.js`) y, con conexión,
se actualiza sola.

## Funciones del navegador que usa
Todas son opcionales: si el navegador no las tiene, esa parte se desactiva y el resto funciona.
- **Sensores de movimiento** (acelerómetro y giroscopio): sección Tests, en el móvil.
- **Pantalla encendida** (Wake Lock): mientras se mide un test.
- **Sonido y vibración**: pitidos generados en el navegador y vibración en la cuenta atrás y los
  tests.
- **Service worker** y **manifiesto**: para instalarla y usarla sin conexión.
- **Desenfoque** (backdrop-filter): estilo cristal opcional en Ajustes › Pantalla.
- **Compartir** (Web Share): enviar la imagen de una sesión a otra app; si el navegador no puede,
  se descarga.

## Probarla en tu ordenador
Sin compilación ni dependencias: HTML, CSS y módulos de JavaScript tal cual. Sirve la carpeta con
cualquier servidor estático, por ejemplo `python3 -m http.server 8080 --bind 127.0.0.1`, y abre
http://localhost:8080 (abrir `index.html` directamente como archivo no funciona).

## Aviso
Las cifras de recuperación, carga, 1RM estimado y tests son estimaciones orientativas a partir de
tus registros, no consejo médico ni de entrenamiento. Ante dolor o dudas, consulta a un profesional.

## Licencias
- Código: GPL-3.0-or-later (ver `LICENSE`).
- Catálogo de ejercicios y notas de técnica: generados para este proyecto, misma licencia.
- Mapa muscular: dibujado para este proyecto (`js/data/bodymap.js`), misma licencia.
- Iconos (`js/ui/icons.js`, `js/ui/groups.js`) y logo: dibujados para este proyecto, misma licencia.
