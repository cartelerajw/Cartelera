const boton = document.querySelector(".clave .visibilidad");
const clave = document.getElementById(boton.getAttribute("aria-controls"));

function mostrarClave(visible) {
  clave.type = visible ? "text" : "password";
  const accion = visible ? "Ocultar contraseña" : "Mostrar contraseña";
  boton.setAttribute("aria-label", accion);
  boton.title = accion;
}

mostrarClave(false);
boton.addEventListener("click", () => mostrarClave(clave.type === "password"));
clave.form.addEventListener("submit", () => mostrarClave(false));
window.addEventListener("pagehide", () => mostrarClave(false));
boton.hidden = false;
