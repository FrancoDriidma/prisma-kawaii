# Prisma Kawaii

App de inventario, ventas, caja y pedidos de Prisma Kawaii Store.

- Funciona en el celular y en el PC, y se puede agregar a la pantalla de inicio con el logo de la tienda.
- Los datos se guardan en Firebase (plan gratis Spark). Sin internet la app sigue funcionando, y los cambios se suben solos cuando vuelve la conexión.
- La página se publica en Cloudflare Pages (gratis). Cada cambio en este repositorio se publica solo.

## Archivos

| Archivo | Qué es |
| --- | --- |
| `index.html` | La app completa (pantallas, estilos y lógica). |
| `app.js` | Inicio de sesión, conexión con Firebase, descargas y respaldo. |
| `config.js` | Los datos de conexión del proyecto de Firebase. |
| `firestore.rules` | Quién puede ver y cambiar los datos (lista de correos). |
| `sw.js`, `manifest.webmanifest`, `icons/` | Lo que hace que la app se instale con el logo y abra sin internet. |
| `vendor/` | Librerías de Firebase 13.4.0 y SheetJS 0.18.5 (Excel), copiadas aquí para que funcionen sin internet. |

## Puesta en marcha (una sola vez)

### 1. Firebase (base de datos e inicio de sesión)

1. Entra a <https://console.firebase.google.com> con tu cuenta de Google y toca **Crear un proyecto**. Nombre: `prisma-kawaii`. Google Analytics no hace falta.
2. En el menú, **Compilación > Authentication > Comenzar**. Elige **Correo electrónico/contraseña**, actívalo y guarda.
3. En la pestaña **Usuarios**, toca **Agregar usuario** y crea tu cuenta (correo y clave). Repite con la de tu mamá.
4. En el menú, **Compilación > Firestore Database > Crear base de datos**. Ubicación: `southamerica-west1 (Santiago)` si aparece. Modo: **producción**.
5. En Firestore, pestaña **Reglas**: borra lo que hay, pega el contenido de `firestore.rules`, cambia los dos correos por los de las cuentas que creaste y toca **Publicar**.
6. Toca el engranaje **Configuración del proyecto**. En **Tus apps** toca el ícono web `</>`, ponle de nombre `Prisma` y registra la app (sin Hosting). Copia el bloque `firebaseConfig` que aparece y pégalo en `config.js` (o mándaselo a Claude).

### 2. Cloudflare Pages (la página)

1. Crea una cuenta gratis en <https://dash.cloudflare.com>.
2. Ve a **Workers y Pages > Crear > Pages > Conectar a Git**. Autoriza GitHub y elige el repositorio `prisma-kawaii`.
3. Configuración de compilación: Framework **Ninguno**. Deja vacíos el comando de compilación y el directorio de salida. Toca **Guardar e implementar**.
4. La app queda en un link como `https://prisma-kawaii.pages.dev`.

### 3. En el celular

1. Abre el link en Chrome (Android) o Safari (iPhone) y entra con tu correo y clave.
2. Android: menú ⋮ > **Instalar app** o **Agregar a pantalla principal**. iPhone: botón Compartir > **Agregar a inicio**.
3. Queda el logo de Prisma en el inicio y la app abre en pantalla completa.

### 4. Pasar los datos de la app anterior

En la app nueva: **Personalizar (⚙️) > Cuenta y respaldo > Cargar respaldo**, y elige el archivo de respaldo (`.json`) de la app anterior.

## Agregar a otra persona

1. En Firebase, **Authentication > Usuarios > Agregar usuario** con su correo y una clave.
2. En **Firestore > Reglas**, agrega su correo a la lista y toca **Publicar**.

## Respaldos

En **Personalizar > Cuenta y respaldo > Descargar respaldo** se baja un archivo con todos los datos. Es bueno hacerlo una vez al mes.
