import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Colors } from '../theme';
import nuevoLogo from '../assets/NuevoLogo.png';

// Reemplaza esta URL por el enlace oficial de Tenderito en Google Play Store
export const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.tenderito';

export function QrRedirectScreen() {
  const navigate = useNavigate();

  useEffect(() => {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isAndroid = /android/i.test(ua);

    if (isAndroid) {
      window.location.replace(PLAY_STORE_URL);
    } else {
      navigate('/', { replace: true });
    }
  }, [navigate]);

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: Colors.background,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        textAlign: 'center',
        gap: 16,
      }}>
      <img
        src={nuevoLogo}
        alt="Tenderito"
        style={{ width: 160, height: 'auto', display: 'block' }}
      />
      <p style={{ fontSize: 15, fontWeight: 600, color: Colors.textSecondary, margin: 0 }}>
        Redirigiendo a Tenderito…
      </p>
    </div>
  );
}
