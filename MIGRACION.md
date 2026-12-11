# Migración del catálogo DRAVEX

La tienda pública y el editor se alojan juntos en Cloudflare Workers. GitHub guarda el catálogo y las imágenes. Los cambios del editor se guardan en un solo commit y Workers Builds despliega ese commit.

1. Importar esta rama a un repositorio privado. Así las playeras ocultas y sus fotos quedan accesibles solo para el dueño. Verificar que el repositorio tenga el catálogo más reciente antes de conectar producción.
2. En una copia de trabajo privada, proporcionar las variables `DRAVEX_LEGACY_URL` y `DRAVEX_LEGACY_KEY` para ejecutar una vez `node scripts/importar-catalogo-anterior.mjs .`. Inspeccionar los productos y las fotos y confirmar el resultado en el repositorio privado. Eliminar esas variables después de la importación.
3. Conectar el repositorio privado a Workers Builds. Configurar `node scripts/build-store.mjs` como comando de compilación y `npx wrangler deploy` como comando de despliegue. Publicar la rama configurada en `GITHUB_BRANCH`.
4. Agregar al Worker los secretos `OWNER_EMAIL`, `OWNER_PASSWORD` (generada, al menos 20 caracteres), `SESSION_SECRET` (aleatoria, al menos 32 caracteres), y `GITHUB_TOKEN` (token restringido al repositorio privado, Contents lectura y escritura). Configurar `GITHUB_REPOSITORY` y `GITHUB_BRANCH` como variables. Guardar los secretos en el panel, fuera del código.
5. Confirmar en la URL de prueba el catálogo público, el acceso privado, una subida desde móvil y el despliegue del commit. Conectar el dominio comercial después de verificar. La importación usa el servicio anterior una sola vez y el sitio nuevo funciona con los archivos de GitHub.

La compilación excluye los productos y drops ocultos del catálogo público y copia únicamente las fotos referenciadas por fichas públicas. El endpoint del editor sirve las fotos privadas con sesión. Un guardado admite hasta 25 fotos nuevas y 12 MiB por publicación. Un conflicto de versiones vuelve al editor para conservar el borrador. El mensaje de guardado significa que GitHub aceptó el commit. El cambio llega a los clientes cuando Workers Builds termina el despliegue.
