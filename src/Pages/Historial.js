
import TablaHistorial from "../Componentes/TablaHistorial"
import { Navbar } from "../Componentes/Navbar"
import "../css/historial.css"
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getAll as getAllPacientes } from "../services/pacienteService";
import { fetchFullHistorial, generateHistorialXlsBlob } from "../services/historialService";
import { getInstitucionActual, obtenerInstitucionCache } from "../services/usuarioService";

const formatearFechaAnalisis = (fecha) => {
  if (!fecha) return "No disponible";

  const valor = String(fecha).trim();

  // Si viene solo fecha (YYYY-MM-DD) o medianoche exacta (00:00:00), mostrar solo DD/MM/YYYY
  const soloFechaMatch = valor.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ]00:00:00(?:\.0+)?(?:Z|[+-]\d{2}:?\d{2})?)?$/);
  if (soloFechaMatch) {
    const [, anio, mes, dia] = soloFechaMatch;
    return `${dia}/${mes}/${anio}`;
  }

  const fechaObj = new Date(fecha);
  if (Number.isNaN(fechaObj.getTime())) {
    return valor;
  }

  const pad = (n) => String(n).padStart(2, "0");
  const dia = pad(fechaObj.getDate());
  const mes = pad(fechaObj.getMonth() + 1);
  const anio = fechaObj.getFullYear();
  const horas = fechaObj.getHours();
  const minutos = fechaObj.getMinutes();

  if (horas === 0 && minutos === 0 && fechaObj.getSeconds() === 0) {
    return `${dia}/${mes}/${anio}`;
  }

  return `${dia}/${mes}/${anio} ${pad(horas)}:${pad(minutos)}`;
};

const FILTROS_INICIALES = {
  fechaInicio: "",
  horaInicio: "",
  fechaFin: "",
  horaFin: "",
};

function Historial() {
  const [datos, setDatos] = useState([]);
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [loading, setLoading] = useState(true);
  const [pacientes, setPacientes] = useState([]);
  const [idPacienteSeleccionado, setIdPacienteSeleccionado] = useState('');
  const [busquedaPaciente, setBusquedaPaciente] = useState('');
  const [mostrarOpcionesPaciente, setMostrarOpcionesPaciente] = useState(false);
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_INICIALES);
  const [errorFiltro, setErrorFiltro] = useState('');
  const contenedorBuscadorRef = useRef(null);
  const [institucionInfo, setInstitucionInfo] = useState(() => obtenerInstitucionCache());
  const [usuarioInfo, setUsuarioInfo] = useState({
    nombre: 'Usuario',
    apellido: 'No disponible',
    telefono: 'No disponible',
    cedula: 'No disponible',
    direccion: 'No disponible'
  });

  const pacientesFiltrados = useMemo(() => {
    const termino = busquedaPaciente.trim().toLowerCase();
    if (!termino) {
      return pacientes;
    }

    return pacientes.filter((paciente) => {
      const nombreCompleto = `${paciente.nombre || ''} ${paciente.apellido || ''}`.toLowerCase();
      return nombreCompleto.includes(termino);
    });
  }, [pacientes, busquedaPaciente]);

  const seleccionarPaciente = (pacienteSeleccionado) => {
    const nuevoIdPaciente = String(pacienteSeleccionado.id_paciente || '');
    const nombreCompleto = `${pacienteSeleccionado.nombre || ''} ${pacienteSeleccionado.apellido || ''}`.trim() || 'Usuario';

    setIdPacienteSeleccionado(nuevoIdPaciente);
    localStorage.setItem('id_paciente_historial', nuevoIdPaciente);
    setNombreUsuario(nombreCompleto);
    setBusquedaPaciente(nombreCompleto);
    setMostrarOpcionesPaciente(false);
    setFiltros(FILTROS_INICIALES);
    setFiltrosAplicados(FILTROS_INICIALES);
    setErrorFiltro('');
  };

  const handleBusquedaPacienteChange = (event) => {
    const nuevoValor = event.target.value;
    setBusquedaPaciente(nuevoValor);
    setMostrarOpcionesPaciente(true);

    if (!nuevoValor.trim()) {
      setIdPacienteSeleccionado('');
      localStorage.removeItem('id_paciente_historial');
      setFiltros(FILTROS_INICIALES);
      setFiltrosAplicados(FILTROS_INICIALES);
      setErrorFiltro('');
    }
  };

  const hayFiltrosEnFormulario = Boolean(
    filtros.fechaInicio || filtros.horaInicio || filtros.fechaFin || filtros.horaFin
  );

  const hayFiltrosAplicados = Boolean(
    filtrosAplicados.fechaInicio ||
    filtrosAplicados.horaInicio ||
    filtrosAplicados.fechaFin ||
    filtrosAplicados.horaFin
  );

  const handleFiltroChange = (event) => {
    const { name, value } = event.target;
    setFiltros((prev) => ({ ...prev, [name]: value }));
    if (errorFiltro) setErrorFiltro('');
  };

  const handleAplicarFiltros = (event) => {
    event.preventDefault();
    if (!idPacienteSeleccionado) return;

    const { fechaInicio, horaInicio, fechaFin, horaFin } = filtros;

    if (fechaInicio && fechaFin) {
      const inicioComparar = `${fechaInicio}T${horaInicio || '00:00'}`;
      const finComparar = `${fechaFin}T${horaFin || '23:59'}`;
      if (inicioComparar > finComparar) {
        setErrorFiltro('La fecha/hora "Desde" no puede ser mayor que "Hasta".');
        return;
      }
    } else if (!fechaInicio && !fechaFin && horaInicio && horaFin && horaInicio > horaFin) {
      setErrorFiltro('La hora "Desde" no puede ser mayor que la hora "Hasta".');
      return;
    }

    setErrorFiltro('');
    setFiltrosAplicados({ ...filtros });
  };

  const handleLimpiarFiltros = () => {
    setFiltros(FILTROS_INICIALES);
    setFiltrosAplicados(FILTROS_INICIALES);
    setErrorFiltro('');
  };

  const exportarHistorialXls = () => {
    if (!datos.length) return;

    const blob = generateHistorialXlsBlob(datos, usuarioInfo, nombreUsuario || "usuario", institucionInfo);
    const fechaReporte = new Date().toISOString().split("T")[0];
    const url = URL.createObjectURL(blob);
    const nombre = (nombreUsuario || "usuario").replace(/\s+/g, "_").toLowerCase();

    const link = document.createElement("a");
    link.href = url;
    link.download = `historial_${nombre}_${fechaReporte}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const obtenerDatos = useCallback(async () => {
    setLoading(true);
    try {
      if (!idPacienteSeleccionado) {
        setDatos([]);
        setNombreUsuario('Usuario');
        setUsuarioInfo({
          nombre: 'Usuario',
          apellido: 'No disponible',
          telefono: 'No disponible',
          cedula: 'No disponible',
          direccion: 'No disponible'
        });
        return;
      }

      const idInstitucion = localStorage.getItem('id_institucion');
      const { paciente, analisis } = await fetchFullHistorial(
        idPacienteSeleccionado,
        idInstitucion,
        filtrosAplicados
      );

      const pacienteObj = paciente || {};
      const nombreCompleto = `${pacienteObj.nombre || ''} ${pacienteObj.apellido || ''}`.trim();
      setNombreUsuario(nombreCompleto || 'Usuario');
      setUsuarioInfo({
        nombre: pacienteObj.nombre || 'Usuario',
        apellido: pacienteObj.apellido || 'No disponible',
        telefono: pacienteObj.telefono || 'No disponible',
        cedula: pacienteObj.cedula || 'No disponible',
        direccion: pacienteObj.direccion || 'No disponible'
      });

      const analisisData = Array.isArray(analisis) ? analisis : [];
      const formattedData = analisisData.map((usuarioData) => ({
        glucosa: usuarioData.glucosa,
        indice_de_masa_corporal: usuarioData.indice_de_masa_corporal,
        insulina: usuarioData.insulina,
        numero_de_embarazos: usuarioData.numero_de_embarazos,
        presion_arterial: usuarioData.presion_arterial,
        grosor_de_piel: usuarioData.grosor_de_piel,
        funcion_de_herencia: usuarioData.funcion_de_herencia,
        edad: usuarioData.edad,
        probabilidad_diabetes: usuarioData.probabilidad_diabetes,
        fecha_de_analisis: formatearFechaAnalisis(usuarioData.fecha_de_analisis)
      }));

      setDatos(formattedData);
      console.log('Datos del usuario:', formattedData);
    } catch (err) {
      console.error('Error al obtener los datos del usuario:', err);
      setDatos([]);
    } finally {
      setLoading(false);
    }
}, [idPacienteSeleccionado, filtrosAplicados])

useEffect(() => {
  obtenerDatos();
}, [obtenerDatos])

useEffect(() => {
  const handleClickFuera = (event) => {
    if (!contenedorBuscadorRef.current?.contains(event.target)) {
      setMostrarOpcionesPaciente(false);
    }
  };

  document.addEventListener('mousedown', handleClickFuera);
  return () => {
    document.removeEventListener('mousedown', handleClickFuera);
  };
}, []);

useEffect(() => {
  // Limpiar selección previa al cargar el módulo
  localStorage.removeItem('id_paciente_historial');
  const cargarDatosIniciales = async () => {
    try {
      const idInstitucion = localStorage.getItem('id_institucion');
      const [pacientesData, institucionData] = await Promise.all([
        getAllPacientes(idInstitucion),
        getInstitucionActual().catch(() => obtenerInstitucionCache())
      ]);
      setPacientes(pacientesData);
      if (institucionData) {
        setInstitucionInfo(institucionData);
      }
      // No seleccionar ningún paciente por defecto
      setIdPacienteSeleccionado('');
      setBusquedaPaciente('');
    } catch (error) {
      console.error('Error al cargar pacientes:', error);
      setPacientes([]);
    }
  };
  cargarDatosIniciales();
  // eslint-disable-next-line
}, []);

return (
  <div className="historial-page">
    <div className="historial-panel">
      <div className="historial-navbar">
        <Navbar />
      </div>
      <div className="historial-main">
        <div className="historial-title-wrap">
          <div className="historial-title-select-wrap">
            <h1>Historial de consultas del paciente:</h1>
            <div className="historial-paciente-buscador" ref={contenedorBuscadorRef}>
              <input
                type="text"
                value={busquedaPaciente}
                onChange={handleBusquedaPacienteChange}
                onFocus={() => setMostrarOpcionesPaciente(true)}
                className="historial-paciente-select"
                placeholder="Selecciona o busca un paciente"
                aria-label="Seleccionar paciente para historial"
                autoComplete="off"
              />
              {mostrarOpcionesPaciente && (
                <ul className="historial-paciente-opciones" role="listbox">
                  {pacientesFiltrados.length > 0 ? (
                    pacientesFiltrados.map((paciente) => {
                      const nombreCompleto = `${paciente.nombre || ''} ${paciente.apellido || ''}`.trim();
                      return (
                        <li
                          key={paciente.id_paciente}
                          role="option"
                          aria-selected={String(idPacienteSeleccionado) === String(paciente.id_paciente)}
                          tabIndex={0}
                          onMouseDown={() => seleccionarPaciente(paciente)}
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              seleccionarPaciente(paciente);
                            }
                          }}
                        >
                          {nombreCompleto || 'Paciente'}
                        </li>
                      );
                    })
                  ) : (
                    <li className="historial-paciente-sin-resultados" role="option" aria-selected="false" aria-disabled="true">
                      Sin resultados
                    </li>
                  )}
                </ul>
              )}
            </div>
          </div>
          <button
            type="button"
            className="btn-exportar-historial"
            onClick={exportarHistorialXls}
            disabled={loading || !datos.length}
          >
            Descargar reporte (.xls)
          </button>
        </div>
        <div className="historial-user-header">
          <div className="historial-user-item">
            <span className="label">Nombre</span>
            <span className="value">{usuarioInfo.nombre}</span>
          </div>
          <div className="historial-user-item">
            <span className="label">Apellido</span>
            <span className="value">{usuarioInfo.apellido}</span>
          </div>
          <div className="historial-user-item">
            <span className="label">Cedula</span>
            <span className="value">{usuarioInfo.cedula}</span>
          </div>
          <div className="historial-user-item">
            <span className="label">Telefono</span>
            <span className="value">{usuarioInfo.telefono}</span>
          </div>
          <div className="historial-user-item">
            <span className="label">Direccion</span>
            <span className="value">{usuarioInfo.direccion}</span>
          </div>
        </div>
        <form className="historial-filtros-form" onSubmit={handleAplicarFiltros}>
          <div className="historial-filtros-grid">
            <div className="historial-filtro-campo">
              <label htmlFor="filtro-fecha-inicio">Fecha desde</label>
              <input
                id="filtro-fecha-inicio"
                type="date"
                name="fechaInicio"
                value={filtros.fechaInicio}
                onChange={handleFiltroChange}
                disabled={!idPacienteSeleccionado || loading}
              />
            </div>
            <div className="historial-filtro-campo">
              <label htmlFor="filtro-hora-inicio">Hora desde</label>
              <input
                id="filtro-hora-inicio"
                type="time"
                name="horaInicio"
                value={filtros.horaInicio}
                onChange={handleFiltroChange}
                disabled={!idPacienteSeleccionado || loading}
              />
            </div>
            <div className="historial-filtro-campo">
              <label htmlFor="filtro-fecha-fin">Fecha hasta</label>
              <input
                id="filtro-fecha-fin"
                type="date"
                name="fechaFin"
                value={filtros.fechaFin}
                onChange={handleFiltroChange}
                disabled={!idPacienteSeleccionado || loading}
              />
            </div>
            <div className="historial-filtro-campo">
              <label htmlFor="filtro-hora-fin">Hora hasta</label>
              <input
                id="filtro-hora-fin"
                type="time"
                name="horaFin"
                value={filtros.horaFin}
                onChange={handleFiltroChange}
                disabled={!idPacienteSeleccionado || loading}
              />
            </div>
            <div className="historial-filtros-acciones">
              <button
                type="submit"
                className="btn-filtrar-historial"
                disabled={!idPacienteSeleccionado || loading}
              >
                Filtrar
              </button>
              <button
                type="button"
                className="btn-limpiar-filtros"
                onClick={handleLimpiarFiltros}
                disabled={loading || (!hayFiltrosEnFormulario && !hayFiltrosAplicados)}
              >
                Limpiar
              </button>
            </div>
          </div>
          {errorFiltro && (
            <p className="historial-filtro-error" role="alert">
              {errorFiltro}
            </p>
          )}
        </form>
        <div className="historial-table-wrap">
          {loading ? (
            <div className="historial-loader" role="status" aria-live="polite">
              <div className="spinner-celeste" aria-hidden="true"></div>
              <p>Cargando datos...</p>
            </div>
          ) : datos.length > 0 ? (
            <TablaHistorial data={datos} />
          ) : (
            <p className="mensaje-vacio">
              {hayFiltrosAplicados
                ? "No hay consultas que coincidan con el filtro de fecha y hora seleccionado"
                : "No hay consultas realizadas por parte del usuario"}
            </p>
          )}
        </div>
      </div>
    </div>
  </div>
)


}

export default Historial;