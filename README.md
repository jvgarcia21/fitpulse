# FitPulse · iPhone

**Versión 0.4.0** · React Native · Expo · TypeScript

Una foto al salir del gimnasio, una nota después de correr o las calorías activas de una sesión. FitPulse reúne esos recuerdos en un diario privado que puedes recorrer desde **Progreso**. El feed **Actividad** permite explorar la experiencia social con dos perfiles ficticios.

## Probar en tu iPhone

Necesitas Node.js 24 y npm. Esta versión usa Expo SDK 58, React Native 0.88 y React 19.3. Javier probó la 0.4.0 en su iPhone.

```sh
git clone --branch mobile --single-branch https://github.com/jvgarcia21/fitpulse.git
cd fitpulse
npm ci
npm start
```

1. Instala una versión de **Expo Go** compatible con SDK 58 en el iPhone.
2. Conecta el iPhone y el ordenador a la misma Wi-Fi. Mantén la terminal abierta y escanea el QR con la cámara del iPhone.
3. En **Actividad**, prueba un me gusta, un guardado o un comentario. Pulsa **＋ Publicar**, elige una foto y toca **Guardar en privado**. Abre **Progreso** para encontrarla después de reiniciar.

Si el iPhone no conecta, permite a Expo Go acceder a la red local y comprueba que el cortafuegos permita a Node recibir conexiones en la red privada.

## Qué guarda la aplicación

SQLite almacena en el dispositivo las entradas con foto, fecha y nota. Actividad, duración y calorías activas son opcionales y se introducen a mano. Las fotos mantienen su encuadre. Las interacciones con el feed de demostración también son locales. El MVP funciona sin cuentas ni backend. HealthKit y la distribución por TestFlight están pendientes.

## Desarrollo

| Comando | Uso |
| --- | --- |
| `npm start` | Iniciar Metro y mostrar el QR |
| `npm test` | Ejecutar las pruebas con Jest |
| `npm run typecheck` | Comprobar TypeScript |
| `npm run lint` | Revisar el código |
| `npx expo export --platform ios` | Generar el paquete JavaScript y los recursos de iOS |
| `npm run ios` | Compilar en un Mac con Xcode para un dispositivo conectado |

`App.tsx` conecta el feed, el editor y Progreso. En `src/`, `Feed.tsx` contiene las interacciones de la demo, `journal.ts` gestiona la persistencia y `FullPhoto.tsx` conserva las proporciones de las imágenes. Las pruebas están en `tests/`. Las dos fotos de `assets/demo/` son imágenes generadas para esta demostración.

## Dónde subir cambios

El destino canónico de la **app nativa** es [jvgarcia21/fitpulse · rama mobile](https://github.com/jvgarcia21/fitpulse/tree/mobile). La rama `main` contiene la [demo web histórica](https://jvgarcia21.github.io/fitpulse/). Para continuar el desarrollo móvil, crea los cambios y las solicitudes de incorporación sobre `mobile`.

El archivo LICENSE conserva el aviso de la plantilla original de Expo.
