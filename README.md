# Polla de golf

App web para jugar la polla con amigos. Cada uno entra con su mail (le llega un link, sin contraseña), arma su equipo de 7 y carga sus pronósticos. El organizador maneja todo desde la pestaña **Organizador**. El field, el ranking OWGR y el leaderboard de ESPN se actualizan solos.

**Qué usa (todo gratis):**
- **Supabase:** guarda los datos y maneja el login por mail.
- **GitHub:** publica la página y corre la actualización automática cada 5 minutos.
- **Gmail:** manda los mails con el link para entrar.

**Archivos:**

| Archivo | Para qué |
|---|---|
| `index.html` | La app |
| `config.js` | Los datos de conexión a Supabase (lo completás en el paso 6) |
| `supabase.sql` | Crea la base de datos y sus reglas |
| `scripts/sync.mjs` | Lee ESPN y OWGR y actualiza la polla |
| `.github/workflows/sync.yml` | Le dice a GitHub cuándo correr la actualización (copia a la vista: `github-workflow-sync.yml`, no hace falta subirla) |

---

## Instalación (una sola vez, unos 30 minutos)

Los menús de Supabase y GitHub a veces cambian un poco de nombre. Si no encontrás algo exactamente como está escrito, buscá el más parecido.

### 1. GitHub: crear la cuenta y subir los archivos

1. Creá una cuenta en https://github.com.
2. Arriba a la derecha tocá **+** → **New repository**. Ponele de nombre `polla-golf`, elegí **Public** y tocá **Create repository**.
3. En el repositorio vacío, tocá **uploading an existing file**. Arrastrá `index.html`, `config.js`, `supabase.sql`, `README.md` y la carpeta `scripts` entera. Tocá **Commit changes**.
4. El archivo de la actualización automática va en una carpeta oculta, así que se crea a mano. Tocá **Add file** → **Create new file**. En el nombre escribí exactamente `.github/workflows/sync.yml`. Pegá todo el contenido del archivo `github-workflow-sync.yml` del zip (es el mismo; lo dejé a la vista porque las carpetas que empiezan con punto suelen estar ocultas) y tocá **Commit changes**.

> El repositorio tiene que ser **público**. Así GitHub publica la página y corre la actualización cada 5 minutos sin costo. No hay nada secreto en estos archivos: las claves privadas van en el paso 7, que es privado.

### 2. Supabase: crear el proyecto y la base de datos

1. Creá una cuenta en https://supabase.com. Podés entrar con tu cuenta de GitHub.
2. Tocá **New project**. Nombre: `polla-golf`. Región: **South America (São Paulo)**. Inventá una contraseña de base de datos y guardala. Esperá un par de minutos a que termine de crearse.
3. Abrí `supabase.sql` con el Bloc de notas. En la **última línea**, cambiá `tu-mail@gmail.com` por **tu mail**: ese mail es el del organizador.
4. En Supabase, menú izquierdo: **SQL Editor** → **New query**. Pegá todo el contenido y tocá **Run**. Tiene que decir *Success*.

### 3. Mails: conectar tu Gmail

El servicio de mails que trae Supabase manda solo 2 mails por hora y es para pruebas. Con tu Gmail se pueden mandar varios cientos por día.

1. En tu cuenta de Google activá la **verificación en 2 pasos**, si no la tenés: https://myaccount.google.com/security
2. Entrá a https://myaccount.google.com/apppasswords. Creá una contraseña de aplicación con el nombre `Supabase` y copiá el código de 16 letras.
3. En Supabase: **Authentication** → **Emails** → **SMTP Settings**. Activá **Enable custom SMTP** y completá:
   - **Sender email:** tu Gmail
   - **Sender name:** Polla de golf
   - **Host:** `smtp.gmail.com`
   - **Port:** `465`
   - **Username:** tu Gmail
   - **Password:** el código de 16 letras
4. Guardá. Después andá a **Authentication** → **Rate Limits** y subí *emails per hour* a 30 o más.

### 4. Publicar la página

1. En GitHub, dentro del repositorio: **Settings** → **Pages**.
2. En *Source* elegí **Deploy from a branch**. Branch: **main**, carpeta **/ (root)**. Tocá **Save**.
3. En uno o dos minutos aparece la dirección de tu app, del estilo `https://TU-USUARIO.github.io/polla-golf/`. Copiala.

### 5. Decirle a Supabase cuál es tu página

En Supabase: **Authentication** → **URL Configuration**.
- **Site URL:** pegá la dirección del paso 4.
- **Redirect URLs:** agregá la misma dirección.

Sin esto, el link del mail no lleva a tu app.

### 6. Conectar la página con Supabase

1. En Supabase tocá **Connect**, o andá a **Project Settings** → **API**. Copiá la **Project URL** y la clave **anon** (también puede llamarse *publishable*).
2. En GitHub abrí `config.js`, tocá el lápiz para editar, pegá los dos datos donde dice `PEGAR_ACA...` y tocá **Commit changes**.

### 7. Claves para la actualización automática (privadas)

1. En Supabase, en el mismo lugar que el paso 6, copiá la clave **service_role** (también puede llamarse *secret*).
   ⚠️ Esta clave da control total de la base de datos. No la pegues en ningún archivo ni la mandes a nadie.
2. En GitHub: **Settings** → **Secrets and variables** → **Actions** → **New repository secret**. Creá dos:
   - Nombre `SUPABASE_URL`, valor: la Project URL.
   - Nombre `SUPABASE_SERVICE_KEY`, valor: la clave service_role.

### 8. Probar

1. Abrí tu app, poné tu mail, tocá el link que te llega y entrás. Como sos el organizador, vas a ver la pestaña **Organizador**.
2. En **Organizador**:
   - Completá nombre, montos y fecha de cierre.
   - En **Actualización automática**, escribí el nombre del torneo tal como aparece en ESPN (por ejemplo `U.S. Open`).
3. En GitHub: **Actions** → **Actualizar polla** → **Run workflow**. En unos segundos tiene que quedar en verde, y en la app vas a ver el field con los rankings.
4. Mandale el link a tus amigos. Entran con su mail y arman su equipo.

---

## Cómo se usa cada semana

1. **Lunes:** en Organizador poné el nombre del torneo nuevo y la fecha de cierre. De lunes a miércoles, dos veces por día, se cargan solos el field y el ranking. Si necesitás que se carguen en el momento, corré **Run workflow** en GitHub.
2. **Hasta el cierre:** cada uno carga su equipo. Si alguien no quiere entrar, cargalo vos en *Cargar el equipo de otra persona*. Pasado el horario de cierre, nadie puede cambiar nada: lo controla la base de datos, no solo la página.
3. **Cierre:** tocá **Cerrar entrega y publicar equipos**. Desde ahí el ranking queda congelado y todos ven todos los equipos.
4. **Jueves a domingo:** los scores se actualizan cada 5 minutos, de 10 a 22 hs. El corte, su número, el ganador y su score de 72 hoyos se cargan solos. Lo que corrijas a mano en Resultados queda fijado y la actualización no lo pisa.
5. **Pagos:** marcá quién pagó y quién abandonó el chat. La tabla de Posiciones muestra cuánto paga y cuánto cobra cada uno.
6. **Torneo siguiente:** tocá **Empezar una polla nueva**.

## Para tener en cuenta

- **Demoras de GitHub:** GitHub puede atrasar unos minutos las corridas programadas cuando tiene mucha carga.
- **Pausa a los 60 días:** si el repositorio pasa 60 días sin cambios, GitHub pausa la actualización automática. Se reactiva desde **Actions** con un botón.
- **Pausa de Supabase:** Supabase pausa los proyectos gratis después de una semana sin uso. Las corridas de lunes a miércoles deberían mantenerlo activo. Si se pausa, se reactiva desde el panel de Supabase.
- **Si OWGR o ESPN no responden:** la nota de *Actualización automática* lo avisa. Podés pegar el ranking o el leaderboard a mano en Organizador, como antes.
- **Sesión:** cada amigo entra una vez por dispositivo y queda logueado.
