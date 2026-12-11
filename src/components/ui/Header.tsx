import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  IoPersonOutline,
  IoSyncOutline,
  IoChevronDown,
  IoChevronForward,
  IoPersonCircleOutline,
  IoLogOutOutline,
  IoCardOutline,
} from 'react-icons/io5';
import { useStore } from '../../store/useStore';
import { Colors } from '../../theme';
import { useSync } from '../../hooks/useSync';
import { confirmLogout } from '../../lib/session';
import { calculateSubscriptionStatus } from '../../services/plans';
import { fetchPendingTransferCount } from '../../services/transferPayments';
import { PendingTransfersModal } from './PendingTransfersModal';

export interface HeaderProps {
  title: string;
  subtitle?: string;
  showCurve?: boolean;
  curveVariant?: 'default' | 'profile';
  rightElement?: React.ReactNode;
  sessionName?: string;
  sessionRole?: string;
  showSyncButton?: boolean;
  isPro?: boolean;
}

export function Header({
  title,
  subtitle,
  showCurve = false,
  curveVariant = 'default',
  rightElement,
  sessionName,
  sessionRole,
  showSyncButton = true,
  isPro: isProProp,
}: HeaderProps) {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pendingTransfersOpen, setPendingTransfersOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const { data: pendingTransfersCount = 0 } = useQuery({
    queryKey: ['pending-transfers-count'],
    queryFn: () => fetchPendingTransferCount(),
    refetchInterval: 45000,
  });

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('openPendingTransfers') === '1') {
        setPendingTransfersOpen(true);
        params.delete('openPendingTransfers');
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ''}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch (_e) {}

    const handleOpenPending = () => setPendingTransfersOpen(true);
    window.addEventListener('tenderito:open-pending-transfers', handleOpenPending);
    return () => {
      window.removeEventListener('tenderito:open-pending-transfers', handleOpenPending);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [menuOpen]);

  const profile = useStore(s => s.profile);
  const activeName = sessionName || profile?.merchant_name || 'Tendero';
  const activeRole = sessionRole || (profile ? 'Tendero' : '');

  // Detectar si la suscripción es de pago activa (Todo plan de pago es PRO)
  const subStatus = profile ? calculateSubscriptionStatus(profile) : null;
  const isPaidActive = subStatus
    ? subStatus.effectivePlan.toLowerCase() !== 'free' && !subStatus.isExpired
    : Boolean(profile?.subscription_plan && profile.subscription_plan.toLowerCase() !== 'free');
  const isPro = isProProp !== undefined ? isProProp : isPaidActive;

  const { sync, isSyncing, isOnline } = useSync();

  const handleManualSync = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isSyncing) return;
    try {
      await sync({ force: true });
    } catch (err) {
      console.warn('[Header] Error en sincronización manual:', err);
    }
  };
  return (
    <div
      style={{
        padding: '18px 20px 16px',
        backgroundColor: '#FFFFFF',
        borderBottomLeftRadius: 24,
        borderBottomRightRadius: 24,
        borderBottom: '1px solid #F1F5F9',
        boxShadow: '0 4px 14px rgba(0, 0, 0, 0.05)',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        overflow: 'visible',
        width: '100%',
        boxSizing: 'border-box',
      }}>
      {showCurve && (
        curveVariant === 'profile' ? (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderBottomLeftRadius: 24,
              borderBottomRightRadius: 24,
              overflow: 'hidden',
              pointerEvents: 'none',
              zIndex: 0,
            }}>
            {/* Cresta de ola secundaria (crea el efecto ondulado con doble curva) */}
            <div
              style={{
                position: 'absolute',
                top: -16,
                right: 76,
                width: 68,
                height: 68,
                borderRadius: 34,
                backgroundColor: '#FFE4D0',
                transform: 'rotate(8deg)',
              }}
            />
            {/* Cresta de ola principal exterior */}
            <div
              style={{
                position: 'absolute',
                top: -32,
                right: -15,
                width: 175,
                height: 108,
                borderBottomLeftRadius: 105,
                borderBottomRightRadius: 45,
                borderTopLeftRadius: 40,
                backgroundColor: '#FFE4D0',
                transform: 'rotate(-12deg)',
              }}
            />
            {/* Cresta interior secundaria naranja */}
            <div
              style={{
                position: 'absolute',
                top: -22,
                right: 80,
                width: 54,
                height: 54,
                borderRadius: 27,
                backgroundColor: Colors.primary,
                transform: 'rotate(6deg)',
              }}
            />
            {/* Cresta interior principal naranja */}
            <div
              style={{
                position: 'absolute',
                top: -40,
                right: -18,
                width: 145,
                height: 92,
                borderBottomLeftRadius: 90,
                borderBottomRightRadius: 38,
                borderTopLeftRadius: 32,
                backgroundColor: Colors.primary,
                transform: 'rotate(-10deg)',
              }}
            />
            {/* Gotitas orgánicas del ondulado contenidas dentro del header */}
            <div
              style={{
                position: 'absolute',
                top: 50,
                right: 125,
                width: 7,
                height: 7,
                borderRadius: 3.5,
                backgroundColor: '#FFE4D0',
                opacity: 0.9,
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: 60,
                right: 105,
                width: 5,
                height: 5,
                borderRadius: 2.5,
                backgroundColor: Colors.primary,
                opacity: 0.85,
              }}
            />
          </div>
        ) : (
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderBottomLeftRadius: 24,
              borderBottomRightRadius: 24,
              overflow: 'hidden',
              pointerEvents: 'none',
              zIndex: 0,
            }}>
            <div
              style={{
                position: 'absolute',
                top: -38,
                right: -18,
                width: 175,
                height: 110,
                borderBottomLeftRadius: 92,
                borderTopLeftRadius: 32,
                backgroundColor: '#FFE4D0',
                transform: 'rotate(-8deg)',
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: -46,
                right: -22,
                width: 142,
                height: 92,
                borderBottomLeftRadius: 78,
                borderTopLeftRadius: 24,
                backgroundColor: Colors.primary,
                transform: 'rotate(-6deg)',
              }}
            />
          </div>
        )
      )}

      <div
        style={{
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          position: 'relative',
          zIndex: 1,
        }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              gap: 6,
              marginBottom: 4,
            }}>
            <div
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: Colors.primary,
              }}
            />
            <span
              style={{
                fontSize: 11,
                fontWeight: 800,
                letterSpacing: 1.8,
                color: Colors.primary,
              }}>
              TENDERITO
            </span>
          </div>
          <h1
            style={{
              fontSize: 'clamp(20px, 3.8vw, 26px)',
              fontWeight: 800,
              color: Colors.text,
              letterSpacing: -0.6,
              lineHeight: 1.2,
              margin: 0,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
            {title}
          </h1>
        </div>
        <div
          style={{
            marginLeft: 8,
            alignSelf: 'flex-start',
            flexShrink: 0,
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            position: 'relative',
            zIndex: 2,
          }}>
          {showSyncButton && (
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              title={
                !isOnline
                  ? 'Sin conexión a internet (modo sin conexión)'
                  : isSyncing
                  ? 'Sincronizando con el servidor...'
                  : 'Sincronizar ahora (forzar actualización)'
              }
              aria-label={isSyncing ? 'Sincronizando datos' : 'Sincronizar datos manualmente'}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                backgroundColor: isSyncing ? '#FFF1E5' : '#FFFFFF',
                border: `1.5px solid ${isSyncing ? Colors.primary : Colors.border}`,
                color: isSyncing ? Colors.primary : isOnline ? Colors.textSecondary : Colors.textMuted,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: isSyncing ? 'not-allowed' : 'pointer',
                boxShadow: '0 2px 10px rgba(0, 0, 0, 0.05)',
                transition: 'all 0.2s ease',
                padding: 0,
                outline: 'none',
              }}>
              <IoSyncOutline
                size={18}
                className={isSyncing ? 'spin' : ''}
                style={{
                  transition: 'transform 0.2s ease',
                }}
              />
            </button>
          )}

          {rightElement ? (
            rightElement
          ) : activeName ? (
            <div ref={menuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setMenuOpen(prev => !prev)}
                title={`Usuario: ${activeName}${isPro ? ' (Plan Pro)' : ''}. Clic para abrir opciones`}
                aria-haspopup="true"
                aria-expanded={menuOpen}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  backgroundColor: menuOpen ? '#FFF7F2' : '#FFFFFF',
                  border: `1.5px solid ${menuOpen ? Colors.primary : isPro ? '#FED7AA' : Colors.border}`,
                  padding: '6px 12px',
                  borderRadius: 24,
                  boxShadow: menuOpen
                    ? '0 4px 14px rgba(249, 115, 22, 0.15)'
                    : isPro
                    ? '0 2px 10px rgba(249, 115, 22, 0.08)'
                    : '0 2px 10px rgba(0, 0, 0, 0.05)',
                  maxWidth: 165,
                  cursor: 'pointer',
                  outline: 'none',
                  transition: 'all 0.2s ease',
                  textAlign: 'left',
                }}>
                <div
                  style={{
                    position: 'relative',
                    width: 26,
                    height: 26,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                  <div
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      backgroundColor: isPro ? '#FFF7ED' : Colors.primaryLight,
                      color: Colors.primary,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: isPro ? `2px solid ${Colors.primary}` : 'none',
                      boxSizing: 'border-box',
                    }}>
                    <IoPersonOutline size={13} />
                  </div>
                  {pendingTransfersCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -4,
                        right: -4,
                        minWidth: 16,
                        height: 16,
                        padding: '0 4px',
                        borderRadius: 8,
                        backgroundColor: '#EF4444',
                        color: '#FFFFFF',
                        fontSize: 9.5,
                        fontWeight: 900,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1.5px solid #FFFFFF',
                        zIndex: 3,
                        pointerEvents: 'none',
                      }}>
                      {pendingTransfersCount > 9 ? '9+' : pendingTransfersCount}
                    </span>
                  )}
                  {isPro && (
                    <span
                      style={{
                        position: 'absolute',
                        bottom: -4,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        backgroundColor: Colors.primary,
                        color: '#FFFFFF',
                        fontSize: 7,
                        fontWeight: 900,
                        letterSpacing: 0.5,
                        padding: '1px 3.5px',
                        borderRadius: 6,
                        lineHeight: 1,
                        border: '1.2px solid #FFFFFF',
                        boxShadow: '0 1px 3px rgba(249, 115, 22, 0.4)',
                        zIndex: 2,
                        pointerEvents: 'none',
                      }}>
                      PRO
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                  {activeRole && (
                    <span
                      style={{
                        fontSize: 9,
                        fontWeight: 800,
                        color: Colors.primary,
                        lineHeight: 1,
                        textTransform: 'uppercase',
                        letterSpacing: 0.5,
                      }}>
                      {activeRole}
                    </span>
                  )}
                  <span
                    style={{
                      fontSize: 12,
                      fontWeight: 800,
                      color: Colors.text,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      lineHeight: 1.2,
                      marginTop: activeRole ? 2 : 0,
                    }}>
                    {activeName}
                  </span>
                </div>
                <IoChevronDown
                  size={12}
                  color={menuOpen ? Colors.primary : Colors.textMuted}
                  style={{
                    marginLeft: 2,
                    flexShrink: 0,
                    transform: menuOpen ? 'rotate(180deg)' : 'none',
                    transition: 'transform 0.2s ease',
                  }}
                />
              </button>

              {/* Popover Dropdown Menu */}
              {menuOpen && (
                <div
                  role="menu"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 8px)',
                    right: 0,
                    width: 220,
                    backgroundColor: '#FFFFFF',
                    borderRadius: 16,
                    padding: 8,
                    boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                    border: `1px solid ${Colors.border}`,
                    zIndex: 1000,
                  }}>
                  {/* Encabezado */}
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '8px 10px 10px',
                    }}>
                    <div
                      style={{
                        position: 'relative',
                        width: 32,
                        height: 32,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                      <div
                        style={{
                          width: 32,
                          height: 32,
                          borderRadius: 16,
                          backgroundColor: isPro ? '#FFF7ED' : Colors.primaryLight,
                          color: Colors.primary,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          border: isPro ? `2px solid ${Colors.primary}` : 'none',
                          boxSizing: 'border-box',
                        }}>
                        <IoPersonOutline size={16} />
                      </div>
                      {pendingTransfersCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -4,
                        right: -4,
                        minWidth: 16,
                        height: 16,
                        padding: '0 4px',
                        borderRadius: 8,
                        backgroundColor: '#EF4444',
                        color: '#FFFFFF',
                        fontSize: 9.5,
                        fontWeight: 900,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1.5px solid #FFFFFF',
                        zIndex: 3,
                        pointerEvents: 'none',
                      }}>
                      {pendingTransfersCount > 9 ? '9+' : pendingTransfersCount}
                    </span>
                  )}
                  {isPro && (
                        <span
                          style={{
                            position: 'absolute',
                            bottom: -4,
                            left: '50%',
                            transform: 'translateX(-50%)',
                            backgroundColor: Colors.primary,
                            color: '#FFFFFF',
                            fontSize: 7.5,
                            fontWeight: 900,
                            letterSpacing: 0.5,
                            padding: '1px 4px',
                            borderRadius: 6,
                            lineHeight: 1,
                            border: '1.2px solid #FFFFFF',
                            boxShadow: '0 1px 3px rgba(249, 115, 22, 0.4)',
                            zIndex: 2,
                            pointerEvents: 'none',
                          }}>
                          PRO
                        </span>
                      )}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 800,
                          color: Colors.text,
                          whiteSpace: 'nowrap',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                        }}>
                        {activeName}
                      </div>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          marginTop: 2,
                        }}>
                        <span
                          style={{
                            fontSize: 10,
                            fontWeight: 600,
                            color: Colors.textSecondary,
                          }}>
                          {activeRole || 'Sesión activa'}
                        </span>
                        {pendingTransfersCount > 0 && (
                    <span
                      style={{
                        position: 'absolute',
                        top: -4,
                        right: -4,
                        minWidth: 16,
                        height: 16,
                        padding: '0 4px',
                        borderRadius: 8,
                        backgroundColor: '#EF4444',
                        color: '#FFFFFF',
                        fontSize: 9.5,
                        fontWeight: 900,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        border: '1.5px solid #FFFFFF',
                        zIndex: 3,
                        pointerEvents: 'none',
                      }}>
                      {pendingTransfersCount > 9 ? '9+' : pendingTransfersCount}
                    </span>
                  )}
                  {isPro && (
                          <span
                            style={{
                              fontSize: 9.5,
                              fontWeight: 800,
                              color: Colors.primary,
                              backgroundColor: '#FFEDD5',
                              padding: '1px 6px',
                              borderRadius: 8,
                            }}>
                            Plan Pro
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ height: 1, backgroundColor: '#F1F5F9', margin: '4px 0' }} />

                  {/* Opción 1: Perfil */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      navigate('/profile');
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 10px',
                      borderRadius: 10,
                      border: 'none',
                      backgroundColor: 'transparent',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 0.15s ease',
                      outline: 'none',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#F8FAFC')}
                    onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: Colors.primaryLight,
                        color: Colors.primary,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                      <IoPersonCircleOutline size={18} />
                    </div>
                    <span
                      style={{
                        flex: 1,
                        fontSize: 13,
                        fontWeight: 700,
                        color: Colors.text,
                      }}>
                      Perfil
                    </span>
                    <IoChevronForward size={14} color={Colors.textMuted} />
                  </button>

                  <div style={{ height: 1, backgroundColor: '#F1F5F9', margin: '4px 0' }} />

                  {/* Opción 2: Abonos por confirmar */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setPendingTransfersOpen(true);
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 10px',
                      borderRadius: 10,
                      border: 'none',
                      backgroundColor: 'transparent',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 0.15s ease',
                      outline: 'none',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#FFF7ED')}
                    onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: '#FEF3C7',
                        color: '#D97706',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                      <IoCardOutline size={17} />
                    </div>
                    <span
                      style={{
                        flex: 1,
                        fontSize: 13,
                        fontWeight: 700,
                        color: Colors.text,
                      }}>
                      Abonos por confirmar
                    </span>
                    {pendingTransfersCount > 0 ? (
                      <span
                        style={{
                          minWidth: 20,
                          height: 20,
                          padding: '0 6px',
                          borderRadius: 10,
                          backgroundColor: '#EF4444',
                          color: '#FFFFFF',
                          fontSize: 11,
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        {pendingTransfersCount}
                      </span>
                    ) : (
                      <IoChevronForward size={14} color={Colors.textMuted} />
                    )}
                  </button>

                  <div style={{ height: 1, backgroundColor: '#F1F5F9', margin: '4px 0' }} />

                  {/* Opción 3: Cerrar sesión */}
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      confirmLogout();
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: '10px 10px',
                      borderRadius: 10,
                      border: 'none',
                      backgroundColor: 'transparent',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'background-color 0.15s ease',
                      outline: 'none',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.backgroundColor = '#FEF2F2')}
                    onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}>
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        backgroundColor: '#FEE2E2',
                        color: Colors.destructive,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}>
                      <IoLogOutOutline size={18} />
                    </div>
                    <span
                      style={{
                        flex: 1,
                        fontSize: 13,
                        fontWeight: 700,
                        color: Colors.destructive,
                      }}>
                      Cerrar sesión
                    </span>
                  </button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
      {subtitle && (
        <p
          style={{
            fontSize: 13.5,
            color: Colors.textSecondary,
            marginTop: 4,
            fontWeight: 500,
            letterSpacing: -0.1,
            margin: '4px 0 0 0',
            position: 'relative',
            zIndex: 1,
          }}>
          {subtitle}
        </p>
      )}
      <PendingTransfersModal
        visible={pendingTransfersOpen}
        onClose={() => setPendingTransfersOpen(false)}
      />
    </div>
  );
}
