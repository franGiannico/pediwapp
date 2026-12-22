import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEmployee } from '../context/EmployeeContext.jsx';
import { api } from '../api/client.js';
import coniferalLogo from '../assets/coniferal-tienda-logo.png';

// Número al que se pide el código de acceso (WhatsApp, formato internacional sin "+").
const ACCESS_REQUEST_PHONE = '5493515193175';
const ACCESS_REQUEST_URL = `https://wa.me/${ACCESS_REQUEST_PHONE}?text=${encodeURIComponent(
  'Hola, quiero solicitar un código de acceso a Pediwapp.'
)}`;

// Página comercial de Pediwapp.
// TODO: cambiar a 'https://pediwapp.com.ar' cuando el dominio esté funcionando.
const PEDIWAPP_URL = 'https://pediwapp.netlify.app';

export default function Login() {
  const [legajo, setLegajo] = useState('');
  const [dni, setDni] = useState('');
  const [showDni, setShowDni] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { setEmployee } = useEmployee();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    const legajoTrim = legajo.trim();
    const dniTrim = dni.trim();
    if (!dniTrim) return; // el legajo es opcional: sin legajo se ingresa como socio/a

    setError('');
    setLoading(true);
    try {
      const { employee } = await api.employeeLogin({ legajo: legajoTrim, dni: dniTrim });
      setEmployee(employee);
      navigate('/catalogo');
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-screen">
      <div className="login-card">
        <img className="login-logo" src={coniferalLogo} alt="Coniferal Tienda" />
        <h1>Pediwapp Coni</h1>
        <p>
          Ingresá tu número de legajo y tu DNI para empezar a armar tu pedido. Si sos socio/a, ingresá solo tu
          DNI.
        </p>

        <form onSubmit={handleSubmit}>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Legajo (solo empleados)"
            value={legajo}
            onChange={(e) => setLegajo(e.target.value)}
          />
          <div className="dni-field">
            <input
              type={showDni ? 'text' : 'password'}
              inputMode="numeric"
              autoComplete="off"
              placeholder="DNI (sin puntos)"
              value={dni}
              onChange={(e) => setDni(e.target.value)}
              required
            />
            <button
              type="button"
              className="dni-toggle"
              onClick={() => setShowDni((v) => !v)}
              tabIndex={-1}
              aria-label={showDni ? 'Ocultar DNI' : 'Mostrar DNI'}
              aria-pressed={showDni}
            >
              👁️
            </button>
          </div>
          <button type="submit" disabled={!dni.trim() || loading}>
            {loading ? 'Entrando...' : 'Entrar'}
          </button>
        </form>

        {error && <p className="error">{error}</p>}

        <div className="login-notice" role="note">
          <p>
            <strong>¿No tenés usuario y contraseña?</strong> Solicitá un código de acceso.
          </p>
          <a href={ACCESS_REQUEST_URL} target="_blank" rel="noopener noreferrer">
            Solicitar código de acceso
          </a>
        </div>

        <a className="login-promo" href={PEDIWAPP_URL} target="_blank" rel="noopener noreferrer">
          Solicitá tu propia tienda Pediwapp
        </a>
      </div>
    </div>
  );
}
