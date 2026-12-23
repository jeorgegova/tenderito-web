import { useState, useRef, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  IoStorefrontOutline,
  IoPersonOutline,
  IoShieldCheckmarkOutline,
  IoCloudOfflineOutline,
} from 'react-icons/io5';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { MagnetRoleSwitch } from '../components/ui/MagnetRoleSwitch';
import { showAlert } from '../components/ui/AlertModal';
import { supabase } from '../lib/supabase';
import { customerAuthEmail } from '../lib/customerAuth';
import {
  EXPLICIT_LOGOUT_STORAGE_KEY,
  markExplicitLogout,
  resolveUserType,
} from '../services/sessionPersistence';
import {
  isStoreInactive,
  resetInactiveStoreNotification,
  showInactiveStoreAlert,
} from '../services/storeStatus';
import { Colors, Radius } from '../theme';
import { getSupportWhatsApp } from '../services/plans';
import { getAppVersion } from '../services/deviceService';
import fondoLogin from '../assets/FondoLogin.png';
import nuevoLogo from '../assets/NuevoLogo.png';

export function LoginScreen() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialRole = (searchParams.get('role') as 'store' | 'customer') || 'customer';
  const initialDoc = searchParams.get('document') || '';
  const initialEmail = searchParams.get('email') || '';

  const [role, setRole] = useState<'store' | 'customer'>(initialRole);
  const [email, setEmail] = useState(initialEmail);
  const [document, setDocument] = useState(initialDoc);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const customerPasswordRef = useRef<HTMLInputElement>(null);
  const storePasswordRef = useRef<HTMLInputElement>(null);
  const pagerRef = useRef<HTMLDivElement>(null);
  const programmaticLockUntilRef = useRef(0);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const appVersion = getAppVersion();

  useEffect(() => {
    const el = pagerRef.current;
    if (el && initialRole === 'store') {
      el.scrollTo({ left: el.clientWidth, behavior: 'auto' });
    }
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    };
  }, [initialRole]);

  const handleRoleChange = (nextRole: 'store' | 'customer') => {
    setRole(nextRole);
    const el = pagerRef.current;
    if (el) {
      programmaticLockUntilRef.current = Date.now() + 500;
      el.scrollTo({
        left: nextRole === 'customer' ? 0 : el.clientWidth,
        behavior: 'smooth',
      });
    }
  };

  const handlePagerScroll = () => {
    if (Date.now() < programmaticLockUntilRef.current) return;
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      const el = pagerRef.current;
      if (!el || el.clientWidth === 0) return;
      const index = Math.round(el.scrollLeft / el.clientWidth);
      const nextRole: 'customer' | 'store' = index === 1 ? 'store' : 'customer';
      setRole(prev => (prev !== nextRole ? nextRole : prev));
    }, 80);
  };

  async function onLogin(targetRole: 'store' | 'customer' = role) {
    if ((!email && targetRole === 'store') || (!document && targetRole === 'customer') || !password) {
      return showAlert({
        title: 'Faltan datos',
        message: 'Completa tus datos para ingresar',
        type: 'warning',
      });
    }

    setLoading(true);
    resetInactiveStoreNotification();
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(EXPLICIT_LOGOUT_STORAGE_KEY, 'false');
      }
    } catch {}

    const { data, error } = await supabase.auth.signInWithPassword({
      email: targetRole === 'store' ? email.trim() : customerAuthEmail(document),
      password,
    });

    if (error) {
      setLoading(false);
      return showAlert({
        title: 'No pudimos entrar',
        message: 'Verifica tu correo y contraseña.',
        type: 'destructive',
      });
    }

    if (targetRole === 'store' && data?.user && resolveUserType(data.user) === 'store') {
      const inactive = await isStoreInactive(data.user.id);
      if (inactive) {
        await markExplicitLogout();
        await supabase.auth.signOut().catch(() => {});
        setLoading(false);
        showInactiveStoreAlert();
        return;
      }
    }

    setLoading(false);
  }

  const renderRoleCard = (cardRole: 'customer' | 'store') => {
    const isStore = cardRole === 'store';
    const passRef = isStore ? storePasswordRef : customerPasswordRef;

    return (
      <Card
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: '24px 20px',
          borderRadius: 24,
          boxShadow: '0 8px 30px rgba(20, 32, 51, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}>
        <div style={{ textAlign: 'center', marginBottom: 2 }}>
          <h2
            style={{
              fontSize: 19,
              fontWeight: 800,
              color: Colors.text,
              margin: 0,
              letterSpacing: '-0.3px',
            }}>
            {isStore ? 'Acceso para tenderos' : 'Acceso para clientes'}
          </h2>
          <p
            style={{
              fontSize: 13,
              color: Colors.textSecondary,
              margin: '5px 0 0',
              lineHeight: '18px',
              fontWeight: 500,
            }}>
            {isStore
              ? 'Administra tu tienda, tus clientes y tus cuentas por cobrar.'
              : 'Consulta tus fiados y movimientos de tu cuenta en tu tienda.'}
          </p>
        </div>

        {isStore ? (
          <Input
            label="Correo electrónico"
            value={email}
            onChange={e => setEmail(e.target.value)}
            type="email"
            placeholder="tutienda@mail.com"
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                passRef.current?.focus();
              }
            }}
          />
        ) : (
          <Input
            label="Número de identificación"
            type="tel"
            inputMode="numeric"
            pattern="[0-9]*"
            value={document}
            onChange={e => setDocument(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="Tu cédula"
            onKeyDown={e => {
              if (e.key === 'Enter') {
                e.preventDefault();
                passRef.current?.focus();
              }
            }}
          />
        )}

        <Input
          ref={passRef}
          label="Contraseña"
          value={password}
          onChange={e => setPassword(e.target.value)}
          type="password"
          placeholder="••••••••"
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onLogin(cardRole);
            }
          }}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: -6 }}>
          <button
            type="button"
            onClick={() =>
              navigate(
                `/forgot-password?role=${cardRole}${
                  !isStore && document.trim()
                    ? `&document=${encodeURIComponent(document.trim())}`
                    : isStore && email.trim()
                    ? `&email=${encodeURIComponent(email.trim())}`
                    : ''
                }`,
              )
            }
            style={{
              background: 'none',
              border: 'none',
              padding: '4px 0',
              color: Colors.primary,
              fontSize: 13,
              fontWeight: 600,
              cursor: 'pointer',
              textAlign: 'right',
            }}>
            ¿Olvidaste tu contraseña?
          </button>
        </div>

        <Button
          title={
            loading
              ? 'Entrando…'
              : isStore
              ? 'Entrar a mi tienda'
              : 'Ver mis fiados'
          }
          onPress={() => onLogin(cardRole)}
          disabled={loading}
          leftElement={
            loading ? (
              <div
                className="spinner"
                style={{
                  width: 18,
                  height: 18,
                  border: '2.5px solid rgba(255, 255, 255, 0.35)',
                  borderTopColor: '#FFFFFF',
                  borderRadius: '50%',
                  animation: 'spin 0.8s linear infinite',
                }}
              />
            ) : undefined
          }
        />

        {/* Divisor */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            margin: '8px 0',
          }}>
          <div style={{ flex: 1, height: 1, backgroundColor: Colors.border }} />
          <span style={{ fontSize: 12, color: Colors.textMuted, fontWeight: 600 }}>
            ¿Primera vez?
          </span>
          <div style={{ flex: 1, height: 1, backgroundColor: Colors.border }} />
        </div>

        <Button
          title={
            isStore
              ? 'Crear mi tienda gratis'
              : 'Activar mi cuenta de cliente'
          }
          variant="secondary"
          onPress={() =>
            navigate(isStore ? '/register' : '/customer-register')
          }
        />
      </Card>
    );
  };

  return (
    <div
      style={{
        position: 'relative',
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        backgroundImage: `url(${fondoLogin})`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        padding: '32px 20px 24px',
        boxSizing: 'border-box',
      }}>
      {/* Contenido principal */}
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}>
        {/* Logo */}
        <div style={{ marginBottom: 24, textAlign: 'center' }}>
          <img
            src={nuevoLogo}
            alt="Tenderito"
            style={{ width: 170, height: 'auto', display: 'block', margin: '0 auto' }}
          />
        </div>

        {/* Selector de Rol con efecto Magnet */}
        <MagnetRoleSwitch role={role} onChange={handleRoleChange} />

        {/* Tarjetas con scroll horizontal entre Cliente y Tendero */}
        <style>{`.login-role-pager::-webkit-scrollbar { display: none; }`}</style>
        <div
          ref={pagerRef}
          onScroll={handlePagerScroll}
          className="login-role-pager"
          style={{
            width: 'calc(100% + 40px)',
            margin: '-12px -20px -28px',
            display: 'flex',
            overflowX: 'auto',
            scrollSnapType: 'x mandatory',
            WebkitOverflowScrolling: 'touch',
            scrollbarWidth: 'none',
            msOverflowStyle: 'none',
            backgroundColor: 'transparent',
          }}>
          <div
            style={{
              flex: '0 0 100%',
              width: '100%',
              scrollSnapAlign: 'start',
              scrollSnapStop: 'always',
              padding: '12px 20px 28px',
              boxSizing: 'border-box',
            }}>
            {renderRoleCard('customer')}
          </div>
          <div
            style={{
              flex: '0 0 100%',
              width: '100%',
              scrollSnapAlign: 'start',
              scrollSnapStop: 'always',
              padding: '12px 20px 28px',
              boxSizing: 'border-box',
            }}>
            {renderRoleCard('store')}
          </div>
        </div>
      </div>

      {/* Footer de confianza y versión */}
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          margin: '24px auto 0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
        }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 16,
          }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <IoShieldCheckmarkOutline size={14} color={Colors.textMuted} />
            <span style={{ fontSize: 12, color: Colors.textMuted, fontWeight: 500 }}>
              Tus datos siempre seguros
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <IoCloudOfflineOutline size={14} color={Colors.textMuted} />
            <span style={{ fontSize: 12, color: Colors.textMuted, fontWeight: 500 }}>
              Funciona sin internet
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            const phone = await getSupportWhatsApp();
            const msg = encodeURIComponent('Hola, necesito ayuda para ingresar a Tenderito.');
            window.open(`https://wa.me/${phone}?text=${msg}`, '_blank', 'noopener,noreferrer');
          }}
          style={{
            background: 'none',
            border: 'none',
            color: Colors.primary,
            fontSize: 12.5,
            fontWeight: 700,
            cursor: 'pointer',
            padding: '4px 8px',
            textDecoration: 'underline',
          }}>
          ¿Necesitas ayuda? Contactar con soporte
        </button>
        <span style={{ fontSize: 11, color: Colors.textMuted, fontWeight: 600 }}>
          Versión {appVersion}
        </span>
      </div>
    </div>
  );
}
