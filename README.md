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

## Datos y publicación

No hay base de datos. Los resultados viven en `public/datos.json`: cualquiera los ve, y solo puede
cambiarlos quien tenga un token de GitHub con permiso sobre este repositorio.

Para activar el modo editor (una vez por navegador):

1. En GitHub: **Settings → Developer settings → Personal access tokens → Fine-grained tokens → Generate new token**.
2. **Repository access:** *Only select repositories* → `galactic-racer-tournament`.
3. **Permissions → Repository permissions → Contents:** *Read and write*.
4. Copia el token, abre la página añadiendo `#/ajustes` al final de la dirección y pégalo en **Modo editor**.
   (El menú **Ajustes** solo aparece en los navegadores que ya tienen el token.)

No compartas el token. Cuando caduque, crea otro.

Los cambios quedan como borrador en tu navegador hasta que pulses **Publicar**; los demás los ven en
uno o dos minutos. Cada publicación es un commit, así que el historial sirve de copia de seguridad.
Antes de cambiar código en tu computador, ejecuta `git pull` para traer lo publicado.

## Reglas de la liga

- Los puntos, bonos, número de giras y criterio de ganador se configuran en cada torneo.
- Cada gira son 6 carreras y la gana el piloto de la liga mejor clasificado en la última.
- Modos de torneo: número de giras, meta de victorias, ventaja de N, doble corona (pod y speeder),
  racha y por sets.
- **Todo o nada** (opcional, en cualquier modo): solo gana la gira quien llegue 1.º en la última
  carrera; si nadie lo logra, nadie suma puntos.
- Las 6 carreras se pueden anotar una a una solo en los torneos que se ganan por puntos.
- **Muerte súbita** (opcional, en torneos por número de giras): el torneo se cierra en cuanto nadie
  puede alcanzar ni empatar al líder, sea en giras ganadas o en puntos.
- La modalidad de personajes se elige al crear el torneo:
  - **Personaje ganador no repite:** si ganas una gira con un personaje con el que ya ganaste en ese
    torneo, la victoria y su bono no cuentan; los puntos de carrera sí. La victoria no pasa al segundo.
  - **Cada personaje, una sola gira:** no repites personaje, ganes o no, hasta haber usado
    todos los de ese tipo de vehículo; entonces vuelven a estar disponibles.
  - **Mismo personaje en todo el torneo:** corres siempre con el de tu primera gira (uno para speeder
    y otro para pod).
  - **Sin compartir personaje en la gira:** dos pilotos no pueden usar el mismo en una gira.
  - **Libre:** sin restricciones.
- Salvo en Todo o nada, no hace falta llegar 1.º para ganar una gira.
- La temporada suma puntos de carrera, bonos por giras y bonos por torneos ganados. Al cerrarla
  queda el campeón en el historial y la siguiente empieza en cero.

Imágenes propias: ver `src/media/README.md`.
