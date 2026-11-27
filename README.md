# Baby Metrics

App para registrar el crecimiento de bebés (0 a 2 años) y compararlo con los **Patrones de Crecimiento Infantil de la OMS (2006)**, los mismos que usa el MINSAL en Chile.

Hecha con Expo (SDK 58) + TypeScript. Funciona en **Expo Go** (Android/iOS) y en **web**.

## Funcionalidades

- Varios niños/as, cada uno con nombre, sexo y fecha de nacimiento.
- Mediciones de peso (kg) y longitud (cm) por fecha; acepta coma o punto decimal.
- Tres gráficos con curvas de referencia OMS según el sexo:
  - **Talla/edad**: longitud para la edad (meses × cm)
  - **Peso/edad**: peso para la edad (meses × kg)
  - **Peso/talla**: peso para la longitud (cm × kg)
- Vista en **percentiles** (P3, P15, P50, P85, P97) o **puntaje Z** (−3 a +3).
- Curva del niño/a y **proyección de 60 días** (punteada) que sigue la forma de los percentiles.
- Datos guardados localmente en el dispositivo (en web, `localStorage`). No hay servidor ni cuenta.

## Requisitos

- Node.js 22
- [pnpm](https://pnpm.io) 11 (el proyecto no usa npm)
- [Expo Go](https://expo.dev/go) en el celular, para probar en móvil

## Uso

```bash
pnpm install
pnpm expo start        # escanear el QR con Expo Go
pnpm expo start --web  # abrir en el navegador
```

## Instalar en Android (APK)

Expo Go sólo sirve para desarrollo: necesita el servidor corriendo en el PC. Para tener la app instalada se genera un APK con [EAS Build](https://docs.expo.dev/build/introduction/) (perfil `preview` en `eas.json`):

```bash
pnpm dlx eas-cli@latest login                               # una vez, cuenta gratuita de expo.dev
pnpm dlx eas-cli@latest build -p android --profile preview  # compila en la nube y entrega un link/QR al APK
```

Los datos guardados en Expo Go no pasan a la app instalada: expórtalos como CSV desde la ficha de cada niño/a e impórtalos en la app instalada (después de crear al niño/a).

## Publicar la versión web (hosting con cPanel)

La web es un sitio estático (SPA), no necesita Node, PHP ni base de datos.

```bash
pnpm build:web   # genera dist/ (incluye .htaccess desde public/)
```

1. Sube el **contenido** de `dist/` a `public_html/` (o a la carpeta del subdominio) con el Administrador de archivos (subir `.zip` y extraer) o FTP. El `.htaccess` es un archivo oculto: activa "Mostrar archivos ocultos" para verlo.
2. Activa HTTPS en cPanel → SSL/TLS Status (AutoSSL).

El `.htaccess` redirige cualquier ruta a `index.html` para que recargar `/child/<id>` no dé 404. Si se publica en una subcarpeta (ej. `/baby-metrics/`), agrega `"experiments": { "baseUrl": "/baby-metrics" }` en `app.json` y cambia la última regla a `RewriteRule ^ /baby-metrics/index.html [L]`; un subdominio no requiere cambios.

En web los datos viven en el `localStorage` de cada navegador (no se sincronizan); usa la exportación CSV para respaldarlos o moverlos.

### Deploy automático (Azure DevOps)

[azure-pipelines.yml](azure-pipelines.yml) corre en cada push a `main`. Primero hace typecheck, lint, tests y `pnpm build:web`, después sube a Dev por FTPS y luego a PRD (el stage está en [deploy/azure-deploy-stage.yml](deploy/azure-deploy-stage.yml)). Necesita:

- Variable groups `ftp-hosting-dev`/`ftp-hosting-prd` (`FTP_DOMAIN`, `FTP_USER`, `FTP_PASSWORD` como secreto) y `baby-metrics-dev`/`baby-metrics-prd` (`FTP_PATH`, `MAINTENANCE_MODE`, `SITE_URL` opcional).
- Environments `development` y `production` (ahí se configuran las aprobaciones).

Con `MAINTENANCE_MODE=true` no se sube el sitio: se sube `maintenance.html` y un `.htaccess` ([deploy/htaccess.maintenance](deploy/htaccess.maintenance)) que responde 503 en todas las URLs. Con `false` se sube `dist/` y se restaura el `.htaccess` normal. Si `SITE_URL` está definido, el pipeline verifica `health.txt` y una ruta de la SPA.

## Desarrollo

```bash
pnpm test               # tests (jest)
pnpm exec tsc --noEmit  # chequeo de tipos
pnpm expo lint          # lint
```

Para agregar dependencias usa `pnpm expo install <paquete>` (elige versiones compatibles con el SDK). Sólo se pueden usar módulos nativos incluidos en Expo Go.

La arquitectura, los cálculos (LMS / puntaje Z) y las convenciones del proyecto están en [AGENTS.md](AGENTS.md).

## Datos de referencia

Tablas LMS oficiales de la OMS ("expanded tables"), por día de edad y por 0,1 cm de longitud. Las fuentes están en [src/data/who/SOURCES.md](src/data/who/SOURCES.md).

Esta app es una herramienta de seguimiento personal; no reemplaza el control de salud infantil.
