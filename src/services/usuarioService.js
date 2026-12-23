import api from "../api/axios";

export async function getByCorreo(correo) {
  if (!correo) return null;
  const res = await api.get(`/usuario/correo/${correo}`);
  return res.data;
}

export async function getById(id) {
  if (!id) return null;
  const res = await api.get(`/usuario/${id}`);
  if (!res) return null;
  if (Array.isArray(res.data)) return res.data[0] || null;
  return res.data;
}

export async function updateUsuario(id, payload) {
  if (!id) throw new Error("id requerido");
  const res = await api.put(`/usuario/${id}`, payload);
  return res.data;
}

const INSTITUCION_CACHE_KEY = "institucion_info";

export function guardarInstitucionCache(info) {
  if (!info) return;
  try {
    localStorage.setItem(INSTITUCION_CACHE_KEY, JSON.stringify({
      id_usuario: info.id_usuario || "",
      nombre: info.nombre || "",
      direccion: info.direccion || "",
      telefono: info.telefono || "",
      correo: info.correo || localStorage.getItem("correo_usuario") || "",
    }));
  } catch (err) {
    console.warn("No se pudo guardar cache de institucion:", err);
  }
}

export function obtenerInstitucionCache() {
  try {
    const raw = localStorage.getItem(INSTITUCION_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export async function getInstitucionActual() {
  const correo = localStorage.getItem("correo_usuario");
  const idInstitucion = localStorage.getItem("id_institucion");

  let usuarioData = null;

  if (correo) {
    const usuarioPorCorreo = await getByCorreo(correo);
    if (usuarioPorCorreo && usuarioPorCorreo.id_usuario) {
      usuarioData = await getById(usuarioPorCorreo.id_usuario);
    }
  }

  if (!usuarioData && idInstitucion) {
    usuarioData = await getById(idInstitucion);
  }

  if (!usuarioData) {
    return obtenerInstitucionCache();
  }

  const normalizado = {
    id_usuario: usuarioData.id_usuario,
    nombre: usuarioData.nombre || "",
    direccion: usuarioData.direccion || "",
    telefono: usuarioData.telefono || "",
    correo: usuarioData.correo || correo || "",
  };

  guardarInstitucionCache(normalizado);
  return normalizado;
}

const usuarioService = {
  getByCorreo,
  getById,
  updateUsuario,
  getInstitucionActual,
  guardarInstitucionCache,
  obtenerInstitucionCache,
};

export default usuarioService;
