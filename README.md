# Nexora AI — Actividad 5 de Diseño Web II

**Estudiante:** Copa Herrera Luis Germán · Ingeniería de Sistemas · Sexto semestre  
**Proyecto:** Nexora Studio 3.1 — Asistente de inteligencia artificial local  
**Fecha:** 17 de diciembre de 2026  
**Repositorio de entrega:** [https://github.com/lxisherrera/actividad5-disenoweb2-copa](https://github.com/lxisherrera/actividad5-disenoweb2-copa)

## 1. Proyecto base

Nexora AI adapta una interfaz de chat en Vue 3 que se comunica con Ollama. Se utilizó como base [waldsterbenn/ollama-my-frontend](https://github.com/waldsterbenn/ollama-my-frontend), concretamente la carpeta `ollama-chat-app`. Es una alternativa de chat local del mismo enfoque que la opción B de la consigna; no es el repositorio KarryLi indicado literalmente en ella. Se conserva la atribución al proyecto original.

El propósito es ofrecer un asistente web para consultas generales, estudio, escritura y programación, con un motor local y una interfaz en español. No requiere una cuenta en un servicio de IA en la nube para generar las respuestas del modelo instalado.

## 2. Modelo local

- **Modelo:** `qwen2.5:0.5b` (Qwen 2.5, variante 0.5B).
- **Cuantización observada:** Q4_K_M; tamaño descargado aproximado: 398 MB.
- **Motor:** Ollama, ejecutado en MiniOS (máquina virtual Linux).
- **API nativa:** HTTP en el puerto 11434.
- Es un modelo ligero de texto; no se presupone capacidad de visión.

Descarga y verificación:

```bash
ollama pull qwen2.5:0.5b
ollama list
curl http://localhost:11434/api/tags
```

## 3. Instalación y ejecución

Se requiere Node.js con npm, Ollama y el modelo descargado. Docker Compose y Nginx solo son necesarios para el despliegue adicional de producción.

**Terminal 1 — Ollama:** si ya está instalado como servicio de sistema, se puede iniciar con `sudo systemctl start ollama`. Si no está ejecutándose como servicio, iniciar manualmente:

```bash
ollama serve
```

No ejecutar las dos formas simultáneamente en el mismo puerto. Luego verificar la API con los comandos del apartado 2.

**Terminal 2 — Vue:** desde la raíz del repositorio clonado:

```bash
cd ollama-chat-app
npm install
npm run dev
```

Si el proyecto ya se abrió directamente en la carpeta que contiene `package.json`, no es necesario repetir el primer `cd`.

Para acceder desde otro equipo de la red de laboratorio:

```bash
npm run dev -- --host 0.0.0.0 --port 3000 --strictPort
```

En otra terminal puede ejecutarse sobre el puerto 5173:

```bash
npm run dev -- --host 0.0.0.0 --port 5173 --strictPort
```

En el entorno de clase, la IP de MiniOS utilizada fue 172.25.4.221. La configuración de red debe ajustarse si cambia la IP.

**Producción:** ejecutar `npm run build`. En el entorno de laboratorio se publicó el contenido de `dist/` en `~/proyectos/web/`, directorio montado por Nginx. Desde el proyecto Vue:

```bash
npm run build
cp -a dist/. ~/proyectos/web/
cd ~/proyectos
docker compose up -d
```

En esa máquina, Nginx sirve la aplicación en el puerto 8080. El archivo de configuración de Nginx debe enrutar las peticiones `/api/` hacia Ollama; Vite usa un proxy equivalente durante el desarrollo. La configuración de Docker externa al repositorio no es un requisito para ejecutar la interfaz en desarrollo.

**Seguridad:** mantener el puerto de Ollama restringido a la red de prácticas o a localhost; no publicar sin autenticación en Internet. El usuario puede acceder mediante el mismo origen de la aplicación, evitando peticiones directas entre orígenes.

## 4. Integración y estructura

La interfaz utiliza Vue 3 (Composition API en el chat), TypeScript, Vite, una tienda de estado y componentes reutilizables. El flujo funcional es:

1. El usuario selecciona un modelo y escribe un prompt en `ChatBot.vue`.
2. Se registra el mensaje y se activa el estado reactivo de carga.
3. `src/services/ollamaApi.ts` invoca la API nativa HTTP de Ollama (`/api/chat`) usando el cliente JavaScript para navegador `ollama/browser`, que utiliza fetch internamente.
4. El modelo procesa el mensaje y el contexto; las partes de la respuesta se incorporan progresivamente a la conversación.
5. Se desactiva el estado de carga. Ante una falla, la interfaz presenta un mensaje de error; también permite detener una generación iniciada.

Además, `App.vue` consulta `/api/tags` mediante `fetch` para comprobar la disponibilidad del servicio. El selector obtiene los modelos desde Ollama y consulta información del modelo con `/api/show`. Las peticiones se canalizan por el proxy de desarrollo o el de producción.

| Archivo | Responsabilidad |
|---|---|
| `src/App.vue` | Diseño general, navegación, tema y estado de conexión |
| `src/components/ChatBot.vue` | Prompts, respuestas, carga, errores, historial y acciones del chat |
| `src/components/LlmSelector.vue` | Lista y selección del modelo de IA |
| `src/components/LlmInfo.vue` | Información técnica del modelo |
| `src/services/ollamaApi.ts` | Comunicación HTTP con Ollama |
| `src/stores/app_store.ts` | Estado compartido del modelo seleccionado |
| `src/router/index.ts` | Navegación del asistente y calculadora de contexto |
| `vite.config.ts` | Servidor Vite y configuración del proxy local |

## 5. Mejoras visuales y de usabilidad

- Identidad Nexora Studio, navegación lateral y área central enfocada en la conversación.
- Paleta oscura de grises neutros con acento verde, alternativa de tema claro, tipografía y espaciado coherentes.
- Selector de modelos integrado al diseño, búsqueda e información del modelo.
- Distinción entre mensajes del usuario y del asistente, respuesta progresiva, indicador de generación y control para detenerla.
- Nuevo chat, historial persistente en localStorage, búsqueda, cambio de nombre, favoritos, eliminación y exportación de conversaciones.
- Accesos a sugerencias, perfiles de consulta, copia de respuestas y manejo de Markdown.

El historial de localStorage pertenece al navegador y al origen (por lo que puede variar al cambiar de puerto). La calidad de las respuestas depende del modelo elegido. Las imágenes requieren un modelo compatible; Qwen 2.5 0.5B se usa para texto.

## 6. Dificultades y soluciones

| Dificultad | Solución aplicada |
|---|---|
| npm ENOENT por falta de package.json | Ejecutar en la subcarpeta ollama-chat-app. |
| Ollama no respondía en 11434; faltaba llama-server | Reinstalar Ollama con el instalador oficial, verificar el servicio y el binario. |
| Vite fallaba al compilar por node:fs y node:path | Utilizar la entrada ollama/browser en el servicio para evitar módulos exclusivos de Node.js. |
| Acceso desde Windows y comunicación con la API | Servidor accesible en la red y proxy /api/ hacia Ollama; comprobar la conectividad desde el entorno Docker. |
| El puerto 8080 no reflejaba cambios recientes | Regenerar dist/ y copiar los archivos compilados al volumen estático de Nginx. |
| Una actualización de estilos no encontró las marcas esperadas | Adaptar la actualización a los archivos reales y respaldarlos antes de aplicarla. |
| Inferencia lenta en CPU | Seleccionar un modelo ligero y conservarlo cargado cuando los recursos lo permitan. No se realizó una medición formal de latencia. |

## 7. Verificación

Se registró una respuesta real a la consulta «Hola» en la interfaz local el 14/12/2026. El servicio también devolvió por `/api/tags` el modelo qwen2.5:0.5b. El 16/12/2026 la compilación de Nexora Studio 3.1 con Vite 6.4.6 terminó correctamente: 186 módulos transformados; tiempo de compilación de 2.31 s. La compilación no sustituye la prueba en el navegador.

Para comprobar la entrega final:

- Abrir la aplicación, seleccionar qwen2.5:0.5b y enviar un prompt.
- Confirmar que se muestra una respuesta real y que el indicador de carga finaliza.
- Abrir las herramientas de desarrollador (F12 > Consola) y comprobar que no haya errores de ejecución.
- Adjuntar una captura o video real de la consulta a la entrega.

## 8. Eje transversal y ODS 8

La actividad fortalece la adaptabilidad digital al integrar un modelo de lenguaje local en código Vue existente, comprender una API nueva, resolver problemas de configuración y mejorar la experiencia de usuario. Se relaciona con el **ODS 8: Trabajo decente y crecimiento económico**, porque ejecutar modelos locales favorece la autonomía tecnológica y puede reducir la dependencia de servicios de IA con cobros por uso, facilitando su adopción en emprendimientos y proyectos pequeños. Aunque existen costos de hardware, energía y mantenimiento, la experiencia aporta competencias demandadas en desarrollo web, integración de APIs y despliegue de IA, que pueden contribuir a una mayor empleabilidad tecnológica.

## Referencias

- Repositorio de entrega (Nexora AI): https://github.com/lxisherrera/actividad5-disenoweb2-copa
- Repositorio original: https://github.com/waldsterbenn/ollama-my-frontend
- Ollama: https://docs.ollama.com/
- API de chat: https://docs.ollama.com/api/chat
- Modelo: https://ollama.com/library/qwen2.5:0.5b
- Vue: https://vuejs.org/
- Vite: https://vite.dev/
- ODS 8: https://sdgs.un.org/goals/goal8

Actividad 5 — Diseño Web II, consigna publicada el 10/12/2026.
