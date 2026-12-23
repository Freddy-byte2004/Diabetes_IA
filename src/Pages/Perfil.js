import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Navbar } from "../Componentes/Navbar";
import AlertMessage from "../Componentes/AlertMessage";
import {
  getInstitucionActual,
  guardarInstitucionCache,
  updateUsuario,
} from "../services/usuarioService";
import { getAll as getAllPacientes } from "../services/pacienteService";
import "../css/perfil.css";

const soloDigitos = (valor = "") => String(valor).replace(/\D/g, "");

const formatearTelefonoInput = (valor = "") => {
  const digitos = soloDigitos(valor).slice(0, 11);
  if (digitos.length <= 4) {
    return digitos;
  }
  return `${digitos.slice(0, 4)}-${digitos.slice(4)}`;
};

function Perfil() {
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [institucionOriginal, setInstitucionOriginal] = useState(null);
  const [formData, setFormData] = useState({
    id_usuario: "",
    nombre: "",
    correo: "",
    direccion: "",
    telefono: "",
  });
  const [pacientes, setPacientes] = useState([]);
  const [mensaje, setMensaje] = useState("");
  const [tipoMensaje, setTipoMensaje] = useState("success");

  const cargarDatos = useCallback(async () => {
    setLoading(true);
    try {
      const idInstitucion = localStorage.getItem("id_institucion");
      const [institucionData, pacientesData] = await Promise.all([
        getInstitucionActual(),
        idInstitucion ? getAllPacientes(idInstitucion).catch(() => []) : Promise.resolve([]),
      ]);

      setPacientes(Array.isArray(pacientesData) ? pacientesData : []);

      if (institucionData) {
        const normalizado = {
          id_usuario: institucionData.id_usuario || "",
          nombre: institucionData.nombre || "",
          correo: institucionData.correo || localStorage.getItem("correo_usuario") || "",
          direccion: institucionData.direccion || "",
          telefono: formatearTelefonoInput(institucionData.telefono || ""),
        };
        setInstitucionOriginal(normalizado);
        setFormData(normalizado);
      } else {
        setInstitucionOriginal(null);
      }
    } catch (err) {
      console.error("Error al obtener los datos de la institución:", err);
      setMensaje("No se pudieron cargar los datos de la institución.");
      setTipoMensaje("error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const resumenPacientes = useMemo(() => {
    const total = pacientes.length;
    let masculino = 0;
    let femenino = 0;

    pacientes.forEach((paciente) => {
      const sexo = String(paciente.sexo || "").trim().toLowerCase();
      if (sexo === "masculino" || sexo === "m") {
        masculino += 1;
      } else if (sexo === "femenino" || sexo === "f") {
        femenino += 1;
      }
    });

    const recientes = [...pacientes]
      .sort((a, b) => Number(b.id_paciente || 0) - Number(a.id_paciente || 0))
      .slice(0, 4);

    return {
      total,
      masculino,
      femenino,
      recientes,
    };
  }, [pacientes]);

  const hayCambios = useMemo(() => {
    if (!institucionOriginal) return false;
    return (
      formData.nombre.trim() !== institucionOriginal.nombre.trim() ||
      formData.direccion.trim() !== institucionOriginal.direccion.trim() ||
      formData.telefono.trim() !== institucionOriginal.telefono.trim()
    );
  }, [formData, institucionOriginal]);

  const handleChange = (event) => {
    const { name, value } = event.target;
    if (name === "telefono") {
      setFormData((prev) => ({
        ...prev,
        telefono: formatearTelefonoInput(value),
      }));
      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleRestablecer = () => {
    if (institucionOriginal) {
      setFormData(institucionOriginal);
      setMensaje("");
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const nombreLimpio = formData.nombre.trim();
    const direccionLimpia = formData.direccion.trim();
    const telefonoLimpio = formData.telefono.trim();

    if (!nombreLimpio || !direccionLimpia) {
      setMensaje("Completa el nombre y la dirección de la institución.");
      setTipoMensaje("error");
      return;
    }

    if (!/^0\d{3}-\d{7}$/.test(telefonoLimpio)) {
      setMensaje("El teléfono debe tener 11 dígitos (ejemplo: 0414-1234567 o 0212-1234567).");
      setTipoMensaje("error");
      return;
    }

    if (!formData.id_usuario) {
      setMensaje("No se pudo identificar la cuenta de la institución.");
      setTipoMensaje("error");
      return;
    }

    setGuardando(true);
    try {
      await updateUsuario(formData.id_usuario, {
        nombre: nombreLimpio,
        direccion: direccionLimpia,
        telefono: telefonoLimpio,
      });

      const actualizado = {
        ...formData,
        nombre: nombreLimpio,
        direccion: direccionLimpia,
        telefono: telefonoLimpio,
      };

      setInstitucionOriginal(actualizado);
      setFormData(actualizado);
      guardarInstitucionCache(actualizado);
      setMensaje("Datos de la institución actualizados correctamente.");
      setTipoMensaje("success");
    } catch (error) {
      console.error("Error al actualizar los datos de la institución:", error);
      setMensaje("No se pudieron guardar los cambios. Intenta de nuevo.");
      setTipoMensaje("error");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="perfil-page">
      <AlertMessage message={mensaje} type={tipoMensaje} onClose={() => setMensaje("")} />
      <div className="perfil-panel">
        <div className="perfil-navbar">
          <Navbar />
        </div>
        <div className="perfil-main">
          <div className="perfil-header">
            <div>
              <h1>Perfil de la Institución</h1>
              <p>Administra los datos institucionales que aparecen en los reportes clínicos descargables.</p>
            </div>
            <div className="perfil-quick-actions">
              <Link to="/dashboard" className="perfil-action-btn perfil-action-primary">
                Nuevo análisis
              </Link>
              <Link to="/pacientes" className="perfil-action-btn">
                Ver pacientes
              </Link>
              <Link to="/historial" className="perfil-action-btn">
                Ver historial
              </Link>
            </div>
          </div>

          {loading ? (
            <div className="perfil-loader" role="status" aria-live="polite">
              <div className="spinner-celeste" aria-hidden="true"></div>
              <p>Cargando información...</p>
            </div>
          ) : (
            <div className="perfil-content">
              <section className="perfil-summary-grid" aria-label="Resumen institucional">
                <div className="perfil-kpi-card">
                  <span className="perfil-kpi-label">Pacientes registrados</span>
                  <strong className="perfil-kpi-value">{resumenPacientes.total}</strong>
                </div>
                <div className="perfil-kpi-card">
                  <span className="perfil-kpi-label">Femenino</span>
                  <strong className="perfil-kpi-value">{resumenPacientes.femenino}</strong>
                </div>
                <div className="perfil-kpi-card">
                  <span className="perfil-kpi-label">Masculino</span>
                  <strong className="perfil-kpi-value">{resumenPacientes.masculino}</strong>
                </div>
              </section>

              <div className="perfil-two-col">
                <section className="perfil-card perfil-form-card">
                  <div className="perfil-card-head">
                    <h2>Datos de la Institución</h2>
                    <span className="perfil-badge">Membrete de reportes .xls</span>
                  </div>

                  {institucionOriginal ? (
                    <form className="perfil-form" onSubmit={handleSubmit}>
                      <label className="perfil-field">
                        <span>Nombre de la institución</span>
                        <input
                          type="text"
                          name="nombre"
                          value={formData.nombre}
                          onChange={handleChange}
                          placeholder="Ej. Centro Médico Salud Integral"
                          required
                        />
                      </label>

                      <label className="perfil-field">
                        <span>Correo de la cuenta</span>
                        <input
                          type="email"
                          name="correo"
                          value={formData.correo}
                          readOnly
                          aria-readonly="true"
                          className="perfil-input-readonly"
                        />
                      </label>

                      <label className="perfil-field">
                        <span>Teléfono</span>
                        <input
                          type="text"
                          name="telefono"
                          value={formData.telefono}
                          onChange={handleChange}
                          placeholder="0414-1234567"
                          inputMode="numeric"
                          maxLength={12}
                          required
                        />
                      </label>

                      <label className="perfil-field">
                        <span>Dirección</span>
                        <input
                          type="text"
                          name="direccion"
                          value={formData.direccion}
                          onChange={handleChange}
                          placeholder="Av. Principal, Edificio Central"
                          required
                        />
                      </label>

                      <div className="perfil-form-actions">
                        {hayCambios && (
                          <button
                            type="button"
                            className="perfil-btn-secondary"
                            onClick={handleRestablecer}
                            disabled={guardando}
                          >
                            Restablecer
                          </button>
                        )}
                        <button
                          type="submit"
                          className="perfil-btn-primary"
                          disabled={guardando || !hayCambios}
                        >
                          {guardando ? "Guardando..." : "Guardar cambios"}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <p className="mensaje-vacio">No se encontraron datos de la institución.</p>
                  )}
                </section>

                <section className="perfil-card perfil-recent-card">
                  <div className="perfil-card-head">
                    <h2>Pacientes recientes</h2>
                    <Link to="/pacientes" className="perfil-link-ver-todos">
                      Ver todos
                    </Link>
                  </div>

                  {resumenPacientes.recientes.length > 0 ? (
                    <ul className="perfil-recent-list">
                      {resumenPacientes.recientes.map((paciente) => {
                        const nombreCompleto = `${paciente.nombre || ""} ${paciente.apellido || ""}`.trim() || "Paciente";
                        return (
                          <li key={paciente.id_paciente} className="perfil-recent-item">
                            <div>
                              <strong>{nombreCompleto}</strong>
                              <span>Cédula: {paciente.cedula || "No disponible"}</span>
                            </div>
                            <span className="perfil-recent-tag">
                              {paciente.sexo || "Sin especificar"}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  ) : (
                    <p className="perfil-recent-empty">Aún no hay pacientes registrados en esta institución.</p>
                  )}
                </section>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Perfil;
