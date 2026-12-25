// Usar las preferencias de la cartelera antes de dibujar el formulario de Django.
try {
  const raiz = document.documentElement;
  if (localStorage.getItem("cartelera-tema") === "oscuro") raiz.dataset.tema = "oscuro";
  if (localStorage.getItem("letraGrande") === "true") raiz.classList.add("letra-grande");
  if (localStorage.getItem("contraste") === "true") raiz.classList.add("alto-contraste");
} catch {
  // Con el almacenamiento bloqueado, mantener la presentación predeterminada.
}
