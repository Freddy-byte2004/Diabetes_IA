import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import '../css/screeningDemoModal.css';

const EJEMPLOS = {
  bajo: {
    edad: '26',
    glucosa: '88',
    imc: '21.8',
    presion: '70',
    antecedentes: 'Sin antecedentes',
    antecedentesKey: 'ninguno',
  },
  moderado: {
    edad: '44',
    glucosa: '126',
    imc: '28.5',
    presion: '84',
    antecedentes: 'Abuelos o tíos',
    antecedentesKey: 'segundo',
  },
  alto: {
    edad: '55',
    glucosa: '162',
    imc: '33.5',
    presion: '92',
    antecedentes: 'Padres o hermanos',
    antecedentesKey: 'primero',
  },
};

function calcularRiesgoDemo({ edad, glucosa, imc, presion, antecedentesKey }) {
  const edadNum = Number(edad);
  const glucosaNum = Number(glucosa);
  const imcNum = Number(imc);
  const presionNum = Number(presion);

  const pesoAntecedentes = {
    ninguno: 0,
    segundo: 0.55,
    primero: 1.05,
  }[antecedentesKey] ?? 0;

  const z =
    -1.4 +
    (glucosaNum - 110) * 0.028 +
    (imcNum - 26) * 0.09 +
    (edadNum - 38) * 0.025 +
    (presionNum - 78) * 0.012 +
    pesoAntecedentes;

  const probabilidad = 1 / (1 + Math.exp(-z));
  const porcentaje = Math.round(Math.min(95, Math.max(5, probabilidad * 100)));

  if (porcentaje >= 65) {
    return {
      porcentaje,
      nivel: 'Alto riesgo',
      clase: 'is-high',
      nota: 'Se recomienda acudir a una evaluación médica y realizar exámenes de laboratorio.',
    };
  }

  if (porcentaje >= 35) {
    return {
      porcentaje,
      nivel: 'Riesgo moderado',
      clase: 'is-moderate',
      nota: 'Conviene hacer seguimiento preventivo y consultar con un profesional de salud.',
    };
  }

  return {
    porcentaje,
    nivel: 'Bajo riesgo',
    clase: 'is-low',
    nota: 'Valores dentro de un rango favorable. Mantén controles periódicos.',
  };
}

function ScreeningDemoModal({ isOpen, onClose, onResult }) {
  const [ejemploActivo, setEjemploActivo] = useState('moderado');
  const [resultado, setResultado] = useState(null);
  const tieneSesion = Boolean(typeof window !== 'undefined' && localStorage.getItem('token'));
  const datos = EJEMPLOS[ejemploActivo];

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const seleccionarEjemplo = (clave) => {
    setEjemploActivo(clave);
    setResultado(null);
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const res = calcularRiesgoDemo(datos);
    setResultado(res);
    if (onResult) {
      onResult(res);
    }
  };

  return createPortal(
    <div className="demo-modal-overlay" onClick={onClose}>
      <div
        className="demo-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="demo-modal-header">
          <h2 id="demo-modal-title">Prueba de tamizaje</h2>
          <button type="button" className="demo-modal-close" onClick={onClose} aria-label="Cerrar">
            ×
          </button>
        </div>

        <div className="demo-presets">
          <span>Ejemplos:</span>
          <div className="demo-presets-list">
            <button
              type="button"
              className={`demo-preset-btn${ejemploActivo === 'bajo' ? ' is-active' : ''}`}
              onClick={() => seleccionarEjemplo('bajo')}
            >
              Bajo
            </button>
            <button
              type="button"
              className={`demo-preset-btn${ejemploActivo === 'moderado' ? ' is-active' : ''}`}
              onClick={() => seleccionarEjemplo('moderado')}
            >
              Moderado
            </button>
            <button
              type="button"
              className={`demo-preset-btn${ejemploActivo === 'alto' ? ' is-active' : ''}`}
              onClick={() => seleccionarEjemplo('alto')}
            >
              Alto
            </button>
          </div>
        </div>

        <form className="demo-form" onSubmit={handleSubmit}>
          <div className="demo-form-grid">
            <label className="demo-field">
              <span>Edad (años)</span>
              <input type="text" value={datos.edad} readOnly aria-readonly="true" />
            </label>

            <label className="demo-field">
              <span>Glucosa (mg/dL)</span>
              <input type="text" value={datos.glucosa} readOnly aria-readonly="true" />
            </label>

            <label className="demo-field">
              <span>IMC (kg/m²)</span>
              <input type="text" value={datos.imc} readOnly aria-readonly="true" />
            </label>

            <label className="demo-field">
              <span>Presión diastólica (mmHg)</span>
              <input type="text" value={datos.presion} readOnly aria-readonly="true" />
            </label>

            <label className="demo-field demo-field-full">
              <span>Antecedentes familiares</span>
              <input type="text" value={datos.antecedentes} readOnly aria-readonly="true" />
            </label>
          </div>

          {resultado && (
            <div className={`demo-result ${resultado.clase}`} role="status" aria-live="polite">
              <div className="demo-result-row">
                <strong>{resultado.nivel}</strong>
                <span className="demo-result-pct">{resultado.porcentaje}%</span>
              </div>
              <p>{resultado.nota}</p>
            </div>
          )}

          <p className="demo-disclaimer">
            Casos de demostración bloqueados. Inicia sesión para evaluar pacientes reales.
          </p>

          <div className="demo-modal-actions">
            <Link
              to={tieneSesion ? '/dashboard' : '/registro'}
              className="demo-secondary-btn"
              onClick={onClose}
            >
              {tieneSesion ? 'Ir al panel' : 'Crear cuenta'}
            </Link>
            <button type="submit" className="demo-primary-btn">
              Calcular
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default ScreeningDemoModal;
