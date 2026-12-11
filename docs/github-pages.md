# Cartelera de demostración en GitHub Pages

GitHub Pages aloja HTML, CSS y JavaScript estáticos. Esta demostración reutiliza las nueve secciones públicas de la Cartelera y genera ejemplos ficticios en el navegador. Los programas de ejemplo se presentan alrededor de la semana actual en Montevideo. El mapa contiene polígonos y manzanas ficticios.

La edición de programas, las cuentas y la administración requieren la aplicación Django con PostgreSQL. En la demostración, **Imprimir** permite imprimir o guardar en PDF desde el navegador.

## Probar en esta computadora

Desde la raíz del repositorio, ejecutá estos comandos en PowerShell.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run build:pages -- --base /Cartelera/
npm.cmd run preview:pages -- --base /Cartelera/ --host 127.0.0.1 --port 4182 --strictPort
```

Abrí <http://127.0.0.1:4182/Cartelera/>. En la cabecera vas a ver **Demostración · Datos ficticios**. La compilación queda en `frontend/dist-pages/`. Podés detener la vista local con **Ctrl+C**.

## Publicar cuando se apruebe

El workflow **Cartelera de demostración en GitHub Pages** se ejecuta de forma manual y sube únicamente `frontend/dist-pages/`. Calcula la ruta base a partir de la configuración del sitio. Un push por sí solo no ejecuta este workflow.

1. Incorporá los cambios revisados a la rama predeterminada del repositorio donde se publicará la demostración.
2. En **Settings → Pages**, elegí **GitHub Actions** como origen.
3. En **Actions → Cartelera de demostración en GitHub Pages**, elegí **Run workflow** para la rama predeterminada. Cuando termine, la ejecución muestra el enlace del sitio.

La demostración está pensada para un sitio público. Si tu plan no admite Pages en el repositorio privado del proyecto, podés usar un repositorio público separado. Compilá con `--base /NombreDelRepositorio/`, copiá el contenido de `frontend/dist-pages/` a la raíz de ese repositorio y agregá un archivo vacío `.nojekyll`. En ese caso, elegí **Deploy from a branch** y seleccioná la raíz de la rama que contiene esos archivos.

Documentación oficial [Configurar el origen de publicación](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
