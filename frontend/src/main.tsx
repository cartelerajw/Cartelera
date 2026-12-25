import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import "./styles/main.css";
import "./styles/hoja-vida.css";
import "./styles/admin-figma.css";
import "./styles/mapa-pantalla.css";
import "./styles/programas-resumen.css";
import "./styles/hojas-preparacion.css";
import "./styles/presentacion.css";
import "./styles/administracion.css";

const root = document.getElementById("root");
if (!root) throw new Error("No se encontró el elemento raíz de React.");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

