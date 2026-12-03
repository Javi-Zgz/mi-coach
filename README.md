# Mi Coach

Web para planificar entrenos de carrera, bici y natación en un calendario, subir lo que has hecho desde el archivo del reloj y ver con gráficas si estás en forma o cansado.

Inspirada en TrainingPeaks. No es una app oficial, no está afiliada a ella y no contiene nada del original.

## Qué hace

- **Calendario** de 4 semanas (lunes a domingo; una semana en el móvil) con una columna de resumen por semana: duración y puntos de carga hechos frente a planificados, horas y km por deporte y la fase de la semana. Cada tarjeta cambia de color según se haya cumplido lo planificado. Las carreras se ven con un trofeo y su prioridad (A, B o C).
- **Entreno por bloques**: calentamiento, trabajo, recuperación, enfriamiento y "repetir N veces", con duración o distancia y zona. Se dibuja solo como barras y calcula la duración total y los puntos de carga. Los bloques se suben, bajan y borran con botones (funciona con el dedo).
- **Subir el entreno hecho** desde el archivo del reloj (`.fit`, `.gpx` o `.tcx`): lee duración, distancia, pulso, potencia y desnivel, lo coloca en su día y lo une a lo planificado si encaja. También se puede marcar un entreno como hecho a mano.
- **Inicio**: próxima carrera con cuenta atrás, objetivos, entrenos de hoy y mañana, zonas de pulso y los tres números del día (condición física, fatiga y forma).
- **Gráficas**: estado de forma, reparto por deporte, tiempo en zonas de pulso por semana y horas por semana, con rangos de 6 semanas a 1 año.
- **Ajustes**: datos del deportista, zonas de pulso (calculadas solas y editables), copia de seguridad (exportar e importar) y borrar datos.

La primera vez se rellena con datos de ejemplo de un triatleta para que no se vea vacía. Se borran desde Ajustes.

## Probarla en tu ordenador

Desde la carpeta raíz de ClonaKit (no desde esta carpeta):

```bash
npm run probar -- mi-coach
```

Abre http://localhost:3000 en el navegador. Para pararlo, pulsa `Ctrl + C` en la terminal.

## Publicarla

Es una web estática (HTML, CSS y JavaScript, sin build ni dependencias):

1. Sube **solo esta carpeta `app/`** a un repositorio de GitHub.
2. En Vercel, importa el repositorio con el preset **Other**, sin comando de build.
3. Cada `git push` publica una versión nueva.

En ClonaKit, el comando `/desplegar` te guía paso a paso.

## Tus datos

- Todo se guarda solo en tu navegador (`localStorage`, clave `mi-coach-v1`). No hay cuentas ni servidor: nada sale de tu ordenador.
- De cada archivo del reloj se guarda solo un resumen, no el archivo entero.
- Si cambias de navegador u ordenador, exporta una copia de seguridad en Ajustes e impórtala en el otro.

## Cálculos

- **Puntos de carga**: con pulso, `horas × (pulso medio ÷ pulso umbral)² × 100`; sin pulso, con el esfuerzo percibido (`horas × (esfuerzo ÷ 7)² × 100`); planificados, con la zona de cada bloque.
- **Condición física**: media de la carga diaria de unas 6 semanas (42 días). **Fatiga**: lo mismo en 7 días. **Forma**: condición física de ayer menos fatiga de ayer.

## Aviso legal

Ver [LEGAL.md](LEGAL.md).
