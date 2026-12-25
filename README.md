# Liga Outer Rim

Torneos entre amigos de Star Wars: Galactic Racer: temporadas, giras, clasificaciones y estadísticas.
Proyecto de fans, sin relación con Lucasfilm, Disney, Fuse Games ni Secret Mode.

## Desarrollo

```bash
npm install
npm run dev     # http://localhost:5173
npm test
npm run build
```

Cada `push` a `main` publica la página en GitHub Pages.

## Conectar Firebase (una sola vez)

Sin esto la página funciona en **modo demo** y cada navegador guarda sus propios datos.

1. En <https://console.firebase.google.com> crea un proyecto (plan gratuito Spark, sin Analytics).
2. **Authentication → Sign-in method:** activa **Google**.
3. **Authentication → Settings → Authorized domains:** añade `miguelcv-star.github.io`.
4. **Firestore Database:** crea la base de datos en modo producción.
5. **Firestore → Rules:** pega el contenido de `firestore.rules` y publica.
6. **Firestore → Data:** crea la colección `admins`; el ID del documento es tu correo de Google
   en minúsculas (añade cualquier campo, por ejemplo `owner` = `true`).
7. **Configuración del proyecto → Tus apps → Web:** registra la app y copia `firebaseConfig`
   en `src/data/firebaseConfig.ts`. Haz commit y push.

Después, entra con Google. Desde **Ajustes** puedes dar o quitar el permiso de admin.

## Permisos

- **Cualquiera con el enlace:** ve clasificaciones y estadísticas, sin iniciar sesión.
- **Admin:** crea temporadas, torneos y pilotos, carga resultados y gestiona los admins.

En modo demo no hay permisos, porque cada navegador solo cambia sus propios datos.

## Reglas de la liga

- Los puntos, bonos, número de giras y criterio de ganador se configuran en cada torneo.
- Si ganas una gira con un personaje con el que ya ganaste en ese torneo, la victoria y su bono
  no cuentan; los puntos de carrera sí. La victoria no pasa al segundo.
- El ganador de una gira es el mejor entre los pilotos de la liga, aunque no haya llegado 1.º.
- La temporada suma puntos de carrera, bonos por giras y bonos por torneos ganados. Al cerrarla
  queda el campeón en el historial y la siguiente empieza en cero.

Imágenes propias: ver `src/media/README.md`.
