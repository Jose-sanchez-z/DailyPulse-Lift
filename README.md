# DailyPulse & Lift

Gestor de hábitos diarios y bitácora de entrenamiento con sobrecarga progresiva para web y Android. La interfaz está en español y los datos se guardan en IndexedDB. Se incluyen tres hábitos y una rutina para explorar el flujo.

## Desarrollo web

Usa Node 20.19 o posterior dentro de la serie 20, como en CI.

```sh
npm ci
npm run dev
npm test
```

Para verificar el modo offline, ejecuta `npm run build` y luego `npm run preview`. Abre la app desde el servidor local, espera a que se active el service worker y recarga con la red desconectada. En un despliegue web, usa HTTPS y sirve el contenido de `dist`.

## Android

Usa Java 21 y un Android SDK con las licencias aceptadas, la plataforma `android-35` y los paquetes `build-tools;35.0.0` y `build-tools;34.0.0`. Configura `ANDROID_HOME` con la ubicación del SDK.

```sh
npm run build
npx cap add android       # Solo la primera vez en cada checkout
npx cap sync android
cd android
chmod +x gradlew
./gradlew assembleDebug
```

El workflow **Build Android APK** ejecuta las pruebas y genera un APK de depuración que GitHub Actions guarda como artefacto **DailyPulse-APK**. El archivo se genera en `android/app/build/outputs/apk/debug/app-debug.apk`.

## Datos y comparaciones

- La racha usa días del calendario local. Una sesión interrumpida se recupera al volver a abrir la aplicación.
- El resultado del entrenamiento compara el total de las series marcadas con la última sesión del mismo ejercicio y modalidad. En pesas compara volumen. Los PR de volumen y de 1RM estimado se registran por separado.
- En **Progreso & Ajustes** puedes exportar un respaldo JSON o restaurarlo después de revisar los datos. La importación reemplaza el estado local. Guarda un respaldo antes de borrar los datos del sitio o desinstalar la app.
