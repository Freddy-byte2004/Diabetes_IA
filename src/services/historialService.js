import { getById as getPacienteById } from "./pacienteService";
import { getByPaciente as getAnalisisByPaciente } from "./analisisService";

const escaparHtml = (valor) => String(valor ?? "")
  .replace(/&/g, "&amp;")
  .replace(/</g, "&lt;")
  .replace(/>/g, "&gt;")
  .replace(/"/g, "&quot;")
  .replace(/'/g, "&#39;");

  export function buildHistorialFilterPayload(filtros = {}) {
    const {
      fechaInicio = "",
      horaInicio = "",
      fechaFin = "",
      horaFin = "",
    } = filtros || {};

    const payload = {};

    if (fechaInicio) {
      payload.fecha_inicio = fechaInicio;
      payload.fecha_hora_inicio = `${fechaInicio}T${horaInicio || "00:00"}:00`;
    }
    if (horaInicio) {
      payload.hora_inicio = horaInicio;
    }

    if (fechaFin) {
      payload.fecha_fin = fechaFin;
      payload.fecha_hora_fin = `${fechaFin}T${horaFin || "23:59"}:59`;
    }
    if (horaFin) {
      payload.hora_fin = horaFin;
    }

    return payload;
  }

  export async function getHistorialByPaciente(idPaciente, filtros = {}) {
    if (!idPaciente) return [];
    const payload = buildHistorialFilterPayload(filtros);
    const res = await getAnalisisByPaciente(idPaciente, payload);
    // Normalizar respuesta: algunos servicios devuelven { data: [...] } y otros ya devuelven el array
    if (!res) return [];
    if (Array.isArray(res)) return res;
    if (res.data && Array.isArray(res.data)) return res.data;
    return [];
  }

  export async function getPacienteInfo(idPaciente, idInstitucion) {
    if (!idPaciente) return null;
    if (!idInstitucion) return null;
    const res = await getPacienteById(idPaciente, idInstitucion);
    if (!res) return null;
    if (Array.isArray(res)) return res[0] || null;
    return res;
  }

    export async function fetchFullHistorial(idPaciente, idInstitucion, filtros = {}) {
      const [pacienteRaw, analisisRaw] = await Promise.all([
        getPacienteInfo(idPaciente, idInstitucion),
        getHistorialByPaciente(idPaciente, filtros),
      ]);

      return {
        paciente: pacienteRaw || null,
        analisis: Array.isArray(analisisRaw) ? analisisRaw : [],
      };
    }

    export function generateHistorialXlsBlob(datos = [], usuarioInfo = {}, nombreUsuario = "usuario", institucionInfo = null) {
      const columnas = [
        { key: "fecha_de_analisis", label: "Fecha de análisis", minPx: 145, isText: true },
        { key: "glucosa", label: "Glucosa\n(mg/dL)", minPx: 105 },
        { key: "indice_de_masa_corporal", label: "IMC\n(kg/m²)", minPx: 95 },
        { key: "insulina", label: "Insulina\n(mu/mL)", minPx: 105 },
        { key: "numero_de_embarazos", label: "Embarazos", minPx: 95 },
        { key: "presion_arterial", label: "Presión arterial\n(mmHg)", minPx: 120 },
        { key: "grosor_de_piel", label: "Grosor de piel\n(mm)", minPx: 110 },
        { key: "funcion_de_herencia", label: "Función de\nherencia", minPx: 105 },
        { key: "edad", label: "Edad\n(años)", minPx: 80 },
        { key: "probabilidad_diabetes", label: "Probabilidad\ndiabetes", minPx: 115 },
        { key: "nivel_riesgo", label: "Nivel de riesgo", minPx: 125, isText: true },
      ];

      const filasNormalizadas = datos.map((historial) => {
        const probNum = Number(historial.probabilidad_diabetes);
        const probValida = !Number.isNaN(probNum);
        const probPct = probValida ? probNum * 100 : 0;
        const esAltoRiesgo = probValida && probPct >= 50;

        return {
          fecha_de_analisis: String(historial.fecha_de_analisis ?? "No disponible"),
          glucosa: historial.glucosa ?? "-",
          indice_de_masa_corporal: historial.indice_de_masa_corporal ?? "-",
          insulina: historial.insulina ?? "-",
          numero_de_embarazos: historial.numero_de_embarazos ?? "-",
          presion_arterial: historial.presion_arterial ?? "-",
          grosor_de_piel: historial.grosor_de_piel ?? "-",
          funcion_de_herencia: historial.funcion_de_herencia ?? "-",
          edad: historial.edad ?? "-",
          probabilidad_diabetes: probValida ? `${probPct.toFixed(2)}%` : "-",
          nivel_riesgo: probValida ? (esAltoRiesgo ? "Alto riesgo" : "Bajo riesgo") : "No disponible",
          _esAltoRiesgo: esAltoRiesgo,
          _probPct: probValida ? probPct : null,
        };
      });

      // Calcular ancho automático por columna según el contenido más largo
      const anchosPx = columnas.map((col) => {
        const maxHeaderLine = Math.max(...col.label.split("\n").map((l) => l.length));
        const maxDataLen = filasNormalizadas.reduce(
          (max, fila) => Math.max(max, String(fila[col.key] ?? "").length),
          0
        );
        const estimado = Math.max(maxHeaderLine, maxDataLen) * 8 + 26;
        return Math.min(260, Math.max(col.minPx, estimado));
      });

      const colgroupHtml = anchosPx
        .map((px) => {
          const pt = (px * 0.75).toFixed(1);
          return `<col width="${px}" style="mso-width-source:userset;width:${pt}pt;" />`;
        })
        .join("");

      const filasHtml = filasNormalizadas
        .map((fila, idx) => {
          const bgFila = idx % 2 === 0 ? "#ffffff" : "#f4f9fe";
          const riesgoBg = fila._esAltoRiesgo ? "#fdecec" : "#eaf7ef";
          const riesgoColor = fila._esAltoRiesgo ? "#b42318" : "#18794e";

          return `
            <tr height="24" style="height:18pt;">
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;white-space:nowrap;mso-number-format:'\\@';">${escaparHtml(fila.fecha_de_analisis)}</td>
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;">${escaparHtml(fila.glucosa)}</td>
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;">${escaparHtml(fila.indice_de_masa_corporal)}</td>
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;">${escaparHtml(fila.insulina)}</td>
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;">${escaparHtml(fila.numero_de_embarazos)}</td>
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;">${escaparHtml(fila.presion_arterial)}</td>
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;">${escaparHtml(fila.grosor_de_piel)}</td>
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;">${escaparHtml(fila.funcion_de_herencia)}</td>
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;">${escaparHtml(fila.edad)}</td>
              <td style="background:${bgFila};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;font-weight:bold;color:${riesgoColor};">${escaparHtml(fila.probabilidad_diabetes)}</td>
              <td style="background:${riesgoBg};border:1px solid #cbdceb;padding:5px 8px;text-align:center;vertical-align:middle;font-weight:bold;color:${riesgoColor};white-space:nowrap;">${escaparHtml(fila.nivel_riesgo)}</td>
            </tr>
          `;
        })
        .join("");

      const probabilidadesValidas = filasNormalizadas
        .map((f) => f._probPct)
        .filter((v) => v !== null);
      const promedioProb = probabilidadesValidas.length > 0
        ? `${(probabilidadesValidas.reduce((acc, v) => acc + v, 0) / probabilidadesValidas.length).toFixed(2)}%`
        : "N/A";

      const hoy = new Date();
      const pad = (n) => String(n).padStart(2, "0");
      const fechaReporte = `${pad(hoy.getDate())}/${pad(hoy.getMonth() + 1)}/${hoy.getFullYear()}`;

      const nombreInstitucion = (institucionInfo?.nombre || "").trim() || "Sistema Diabetes IA";
      const detallesInstitucion = [
        institucionInfo?.direccion ? `Dirección: ${institucionInfo.direccion}` : "",
        institucionInfo?.telefono ? `Teléfono: ${institucionInfo.telefono}` : "",
        institucionInfo?.correo ? `Correo: ${institucionInfo.correo}` : "",
      ].filter(Boolean);

      const totalCols = columnas.length;
      const nombrePacienteCompleto = `${usuarioInfo.nombre || nombreUsuario} ${usuarioInfo.apellido && usuarioInfo.apellido !== "No disponible" ? usuarioInfo.apellido : ""}`.trim();

      const filaContactoInstitucion = detallesInstitucion.length > 0
        ? `
          <tr height="22" style="height:16.5pt;">
            <td colspan="${totalCols}" style="background:#edf5fc;color:#2b5478;font-size:10pt;text-align:center;vertical-align:middle;border-left:1px solid #b8d3ea;border-right:1px solid #b8d3ea;border-bottom:1px solid #b8d3ea;mso-number-format:'\\@';">
              ${escaparHtml(detallesInstitucion.join("   |   "))}
            </td>
          </tr>
        `
        : "";

      const headersHtml = columnas
        .map((col, idx) => `
          <th width="${anchosPx[idx]}" style="background:#1f4f74;color:#ffffff;font-size:10pt;font-weight:bold;border:1px solid #163b57;padding:6px 8px;text-align:center;vertical-align:middle;white-space:normal;">
            ${escaparHtml(col.label).replace(/\n/g, "<br/>")}
          </th>
        `)
        .join("");

      const contenidoHtml = `
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:x="urn:schemas-microsoft-com:office:excel"
      xmlns="http://www.w3.org/TR/REC-html40">
  <head>
    <meta charset="UTF-8" />
    <!--[if gte mso 9]><xml>
      <x:ExcelWorkbook>
        <x:ExcelWorksheets>
          <x:ExcelWorksheet>
            <x:Name>Historial Clinico</x:Name>
            <x:WorksheetOptions>
              <x:DisplayGridlines/>
              <x:FitToPage/>
              <x:Print>
                <x:ValidPrinterInfo/>
                <x:FitWidth>1</x:FitWidth>
                <x:FitHeight>0</x:FitHeight>
              </x:Print>
            </x:WorksheetOptions>
          </x:ExcelWorksheet>
        </x:ExcelWorksheets>
      </x:ExcelWorkbook>
    </xml><![endif]-->
    <style>
      body { font-family: Calibri, Arial, sans-serif; color: #173a56; font-size: 10pt; }
      table { border-collapse: collapse; table-layout: fixed; }
      br { mso-data-placement: same-cell; }
    </style>
  </head>
  <body>
    <table border="0" cellpadding="0" cellspacing="0">
      <colgroup>
        ${colgroupHtml}
      </colgroup>
      <tbody>
        <tr height="34" style="height:25.5pt;">
          <td colspan="${totalCols}" style="background:#1f4f74;color:#ffffff;font-size:15pt;font-weight:bold;text-align:center;vertical-align:middle;border:1px solid #1f4f74;">
            ${escaparHtml(nombreInstitucion)}
          </td>
        </tr>
        <tr height="24" style="height:18pt;">
          <td colspan="${totalCols}" style="background:#2f7ec1;color:#ffffff;font-size:11pt;font-weight:bold;text-align:center;vertical-align:middle;border-left:1px solid #2f7ec1;border-right:1px solid #2f7ec1;">
            Reporte de Historial Clínico  —  Fecha de emisión: ${escaparHtml(fechaReporte)}
          </td>
        </tr>
        ${filaContactoInstitucion}
        <tr height="10" style="height:7.5pt;">
          <td colspan="${totalCols}"></td>
        </tr>
        <tr height="24" style="height:18pt;">
          <td colspan="2" style="background:#dcebfa;color:#1f4f74;font-weight:bold;border:1px solid #b8d3ea;padding:5px 8px;vertical-align:middle;">Paciente:</td>
          <td colspan="4" style="background:#ffffff;color:#173a56;border:1px solid #b8d3ea;padding:5px 8px;vertical-align:middle;mso-number-format:'\\@';">${escaparHtml(nombrePacienteCompleto)}</td>
          <td colspan="2" style="background:#dcebfa;color:#1f4f74;font-weight:bold;border:1px solid #b8d3ea;padding:5px 8px;vertical-align:middle;">Cédula:</td>
          <td colspan="3" style="background:#ffffff;color:#173a56;border:1px solid #b8d3ea;padding:5px 8px;vertical-align:middle;mso-number-format:'\\@';">${escaparHtml(usuarioInfo.cedula || "No disponible")}</td>
        </tr>
        <tr height="24" style="height:18pt;">
          <td colspan="2" style="background:#dcebfa;color:#1f4f74;font-weight:bold;border:1px solid #b8d3ea;padding:5px 8px;vertical-align:middle;">Teléfono:</td>
          <td colspan="4" style="background:#ffffff;color:#173a56;border:1px solid #b8d3ea;padding:5px 8px;vertical-align:middle;mso-number-format:'\\@';">${escaparHtml(usuarioInfo.telefono || "No disponible")}</td>
          <td colspan="2" style="background:#dcebfa;color:#1f4f74;font-weight:bold;border:1px solid #b8d3ea;padding:5px 8px;vertical-align:middle;">Dirección:</td>
          <td colspan="3" style="background:#ffffff;color:#173a56;border:1px solid #b8d3ea;padding:5px 8px;vertical-align:middle;mso-number-format:'\\@';">${escaparHtml(usuarioInfo.direccion || "No disponible")}</td>
        </tr>
        <tr height="12" style="height:9pt;">
          <td colspan="${totalCols}"></td>
        </tr>
        <tr height="34" style="height:25.5pt;">
          ${headersHtml}
        </tr>
        ${filasHtml}
        <tr height="26" style="height:19.5pt;">
          <td colspan="9" style="background:#e8f3fd;color:#1f4f74;font-weight:bold;border:1px solid #b8d3ea;padding:5px 10px;text-align:right;vertical-align:middle;">
            Total de análisis registrados: ${filasNormalizadas.length}  |  Probabilidad promedio:
          </td>
          <td colspan="2" style="background:#dcebfa;color:#1f4f74;font-weight:bold;border:1px solid #b8d3ea;padding:5px 8px;text-align:center;vertical-align:middle;">
            ${escaparHtml(promedioProb)}
          </td>
        </tr>
      </tbody>
    </table>
  </body>
</html>
      `;

      const blob = new Blob(["\ufeff", contenidoHtml], {
        type: "application/vnd.ms-excel;charset=utf-8;",
      });

      return blob;
    }

    const historialService = {
      buildHistorialFilterPayload,
      getHistorialByPaciente,
      getPacienteInfo,
      fetchFullHistorial,
      generateHistorialXlsBlob,
    };

    export default historialService;
