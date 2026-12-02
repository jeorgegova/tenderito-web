import { useState } from 'react';
import { IoCheckmark, IoShieldCheckmarkOutline, IoClose, IoOpenOutline } from 'react-icons/io5';
import { Colors, Radius } from '../../theme';

export const PRIVACY_POLICY_URL = 'https://gogireservas.com/politicas';

interface PrivacyPolicyConsentProps {
  accepted: boolean;
  onToggle: (next: boolean) => void;
  error?: string;
}

export function PrivacyPolicyConsent({ accepted, onToggle, error }: PrivacyPolicyConsentProps) {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            padding: '6px 2px',
          }}>
          <button
            type="button"
            role="checkbox"
            aria-checked={accepted}
            onClick={() => onToggle(!accepted)}
            style={{
              width: 22,
              height: 22,
              minWidth: 22,
              borderRadius: 6,
              border: `2px solid ${accepted ? Colors.primary : error ? '#DC2626' : Colors.border}`,
              backgroundColor: accepted ? Colors.primary : '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
              padding: 0,
            }}>
            {accepted && <IoCheckmark size={15} color="#FFFFFF" />}
          </button>

          <span style={{ fontSize: 13, color: Colors.textSecondary, lineHeight: '18px' }}>
            Acepto las{' '}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: Colors.primary,
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                textDecoration: 'underline',
              }}>
              Políticas de privacidad
            </button>
          </span>
        </div>

        {error && (
          <span style={{ fontSize: 12, color: '#DC2626', fontWeight: 600 }}>{error}</span>
        )}
      </div>

      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            zIndex: 1000,
          }}>
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: 440,
              backgroundColor: '#FFFFFF',
              borderRadius: Radius.xl || 20,
              padding: 22,
              boxShadow: '0 20px 40px rgba(15, 23, 42, 0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              maxHeight: '85vh',
              overflowY: 'auto',
            }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <IoShieldCheckmarkOutline size={22} color={Colors.primary} />
                <span style={{ fontSize: 17, fontWeight: 800, color: Colors.text }}>
                  Políticas de privacidad
                </span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: Colors.textSecondary,
                  padding: 4,
                  display: 'flex',
                }}>
                <IoClose size={20} />
              </button>
            </div>

            <div style={{ fontSize: 13.5, color: Colors.textSecondary, lineHeight: '20px', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <strong style={{ color: Colors.text }}>¿Para qué usamos tus datos?</strong>
                <p style={{ margin: '4px 0 0' }}>
                  Utilizamos tu información (nombre, documento, teléfono o correo) únicamente para
                  administrar tus fiados y abonos, calcular tu historial de cumplimiento, enviar
                  recordatorios y verificar tu identidad al recuperar tu contraseña.
                </p>
              </div>

              <div>
                <strong style={{ color: Colors.text }}>¿Cómo los protegemos?</strong>
                <p style={{ margin: '4px 0 0' }}>
                  Tus datos viajan y se almacenan cifrados bajo estándares de seguridad modernos.
                  Nunca vendemos ni compartimos tu información personal con terceros con fines
                  comerciales.
                </p>
              </div>

              <a
                href={PRIVACY_POLICY_URL}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  color: Colors.primary,
                  fontWeight: 700,
                  fontSize: 13,
                  textDecoration: 'none',
                  marginTop: 2,
                }}>
                <span>Ver políticas completas en gogireservas.com/politicas</span>
                <IoOpenOutline size={15} />
              </a>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 6 }}>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 12,
                  border: `1.5px solid ${Colors.border}`,
                  backgroundColor: '#FFFFFF',
                  color: Colors.text,
                  fontWeight: 700,
                  fontSize: 13.5,
                  cursor: 'pointer',
                }}>
                Cerrar
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggle(true);
                  setModalOpen(false);
                }}
                style={{
                  flex: 1,
                  height: 42,
                  borderRadius: 12,
                  border: 'none',
                  backgroundColor: Colors.primary,
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: 13.5,
                  cursor: 'pointer',
                }}>
                Aceptar y continuar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
