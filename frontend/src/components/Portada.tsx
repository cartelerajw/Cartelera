import type { Permisos, Seccion } from "../lib/cartelera";
import { secciones } from "../lib/cartelera";
import predicacion from "../assets/portada/predicacion.jpg";
import territorios from "../assets/portada/territorios.jpg";
import semana from "../assets/portada/reunion_semana.jpg";
import publica from "../assets/portada/reunion_publica.jpg";
import apoyo from "../assets/portada/audio_video.jpg";
import limpieza from "../assets/portada/limpieza.jpg";
import grupos from "../assets/portada/publicadores.jpg";
import precursores from "../assets/portada/precursores.jpg";
import responsabilidades from "../assets/portada/responsabilidades.jpg";
import anuncios from "../assets/portada/anuncios.jpg";

const imagenes: Partial<Record<Seccion, string>> = {
  predicacion,
  territorios,
  "entre-semana": semana,
  "reunion-publica": publica,
  apoyo,
  limpieza,
  agasajo: limpieza,
  anuncios,
  grupos,
  precursores,
  responsabilidades,
  exhibidores: predicacion,
  conductores: predicacion,
  "mi-ficha": grupos,
};
const categorias: { titulo: string; secciones: Seccion[] }[] = [
  { titulo: "Anuncios", secciones: ["anuncios"] },
  {
    titulo: "Predicación",
    secciones: ["predicacion", "territorios"],
  },
  {
    titulo: "Reuniones",
    secciones: ["entre-semana", "reunion-publica", "apoyo"],
  },
  {
    titulo: "Congregación",
    secciones: ["limpieza", "agasajo", "grupos", "precursores", "responsabilidades"],
  },
  { titulo: "Mi espacio", secciones: ["mi-ficha", "conductores"] },
];
const titulos: Partial<Record<Seccion, string>> = {
  predicacion: "Grupos de Predicación",
  territorios: "Mapa de Territorios",
  limpieza: "Programa de Limpieza",
  grupos: "Grupos de Publicadores",
  apoyo: "Audio · Video · Acomodadores",
};
const descripciones: Partial<Record<Seccion, string>> = {
  predicacion: "Salidas y puntos de encuentro",
  territorios: "Límites y zonas",
  "entre-semana": "Asignaciones entre semana",
  "reunion-publica": "Discursos y Atalaya",
  apoyo: "Micrófonos · Plataforma",
  limpieza: "Mantenimiento del Salón",
  grupos: "Información por grupos",
  responsabilidades: "Tareas de servicio",
};

export function Portada({
  autenticado,
  permisos,
}: {
  autenticado: boolean;
  permisos: Permisos | null;
}) {
  return (
    <div className="portada">
      <h1 className="solo-lectores">Cartelera de Punta Gorda</h1>
      {categorias.map((grupo) => {
        const visibles = grupo.secciones.filter((id) =>
          id === "mi-ficha"
            ? autenticado
            : id === "conductores"
              ? autenticado && permisos?.borradores
              : true,
        );
        if (!visibles.length) return null;
        const anunciosSeparados = visibles[0] === "anuncios";
        return (
          <section
            className={anunciosSeparados ? "categoria-portada anuncios-portada" : "categoria-portada"}
            key={grupo.titulo}
            aria-label={grupo.titulo}
          >
            {!anunciosSeparados && <h2>{grupo.titulo}</h2>}
            <div className="tarjetas-portada">
              {visibles.map((id) => {
                const item = secciones.find((s) => s.id === id)!;
                return (
                  <a className="tarjeta-foto" href={`#${id}`} key={id}>
                    <img
                      src={imagenes[id]}
                      alt=""
                      loading={id === "predicacion" ? "eager" : "lazy"}
                      decoding="async"
                    />
                    <div className="texto-tarjeta">
                      <h3>{titulos[id] || item.titulo}</h3>
                      <p>{descripciones[id] || item.descripcion}</p>
                    </div>
                  </a>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
