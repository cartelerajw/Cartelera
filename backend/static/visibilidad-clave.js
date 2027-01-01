for (const boton of document.querySelectorAll(".clave .visibilidad")) {
  const clave = document.getElementById(boton.getAttribute("aria-controls"));
  if (!clave) continue;
  const nombre = boton.getAttribute("aria-label").replace(/^Mostrar /, "");

  function mostrarClave(visible) {
    clave.type = visible ? "text" : "password";
    const accion = (visible ? "Ocultar " : "Mostrar ") + nombre;
    boton.setAttribute("aria-label", accion);
    boton.title = accion;
  }

  mostrarClave(false);
  boton.addEventListener("click", () => mostrarClave(clave.type === "password"));
  clave.form.addEventListener("submit", () => mostrarClave(false));
  window.addEventListener("pagehide", () => {
    mostrarClave(false);
    clave.value = "";
  });
  boton.hidden = false;
}

const codigo = document.getElementById("codigo-recuperacion");
if (codigo) {
  codigo.addEventListener("focus", () => {
    const seleccion = window.getSelection();
    if (seleccion) seleccion.selectAllChildren(codigo);
  });
  const copiar = document.getElementById("copiar-codigo");
  const estado = document.getElementById("estado-copia");
  if (navigator.clipboard?.writeText) {
    copiar.hidden = false;
    copiar.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(codigo.textContent);
        estado.textContent = "Código copiado. Guardalo en un lugar seguro.";
      } catch {
        estado.textContent = "No se pudo copiar. Seleccioná el código y copialo a mano.";
      }
    });
  }
  // Al volver con Atrás, el navegador puede restaurar el documento sin consultar al servidor.
  window.addEventListener("pagehide", () => {
    codigo.textContent = "";
    document.getElementById("entrega-codigo").hidden = true;
    document.getElementById("codigo-oculto").hidden = false;
  });
}
