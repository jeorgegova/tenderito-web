import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  IoClose,
  IoCheckmarkCircleOutline,
  IoCloseCircleOutline,
  IoImageOutline,
  IoTimeOutline,
  IoCardOutline,
  IoSearchOutline,
  IoCalendarOutline,
} from 'react-icons/io5';
import { useQueryClient } from '@tanstack/react-query';
import { Colors } from '../../theme';
import { FormatMoney } from '../../utils/format';
import { showAlert } from './AlertModal';
import {
  fetchStoreTransferPayments,
  fetchPendingTransferCount,
  reviewTransferPayment,
} from '../../services/transferPayments';
import { getActiveStoreId } from '../../services/storeContext';
import type { TransferPaymentItem } from '../../types';

export interface PendingTransfersModalProps {
  visible: boolean;
  onClose: () => void;
}

function formatRelativeTime(iso?: string | null): string {
  if (!iso) return '';
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Hace un momento';
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} ${days === 1 ? 'día' : 'días'}`;
}

const PAGE_SIZE = 25;

export function PendingTransfersModal({ visible, onClose }: PendingTransfersModalProps) {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'pending_confirmation' | 'completed' | 'rejected'>(
    'pending_confirmation',
  );
  const [items, setItems] = useState<TransferPaymentItem[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectingItem, setRejectingItem] = useState<TransferPaymentItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [previewReceiptUrl, setPreviewReceiptUrl] = useState<string | null>(null);

  const loadItems = async (offset = 0, append = false) => {
    if (append) setLoadingMore(true);
    else setLoading(true);

    const storeId = await getActiveStoreId();
    const [list, count] = await Promise.all([
      fetchStoreTransferPayments(storeId, tab, {
        search,
        date: dateFilter || undefined,
        limit: PAGE_SIZE,
        offset,
      }),
      offset === 0 ? fetchPendingTransferCount(storeId) : Promise.resolve(pendingCount),
    ]);

    if (offset === 0) setPendingCount(count);
    setHasMore(list.length === PAGE_SIZE);
    setItems(prev => (append ? [...prev, ...list] : list));

    if (append) setLoadingMore(false);
    else setLoading(false);
  };

  useEffect(() => {
    if (visible) {
      setTab('pending_confirmation');
      setSearch('');
      setDateFilter('');
      setRejectingItem(null);
      setRejectionReason('');
      setPreviewReceiptUrl(null);
    }
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => {
      loadItems(0, false);
    }, 220);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, tab, search, dateFilter]);

  if (!visible) return null;

  const filtered = items;

  const handleConfirm = async (item: TransferPaymentItem) => {
    setProcessingId(item.id);
    const res = await reviewTransferPayment({
      paymentId: item.id,
      action: 'confirm',
      storeId: item.store_id,
      customerId: item.customer_id,
      amount: item.amount,
    });
    setProcessingId(null);

    if (res.success) {
      showAlert({
        title: 'Abono confirmado',
        message: `Se confirmó el abono de ${item.customer_alias || item.customer_name} por ${FormatMoney(item.amount)}.`,
        type: 'success',
      });
      await loadItems();
      queryClient.invalidateQueries({ queryKey: ['pending-transfers-count'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
      queryClient.invalidateQueries({ queryKey: ['credits'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    } else {
      showAlert({
        title: 'Error',
        message: res.error || 'No se pudo confirmar el abono.',
        type: 'destructive',
      });
    }
  };

  const handleRejectSubmit = async () => {
    if (!rejectingItem) return;
    setProcessingId(rejectingItem.id);
    const res = await reviewTransferPayment({
      paymentId: rejectingItem.id,
      action: 'reject',
      rejectionReason,
      storeId: rejectingItem.store_id,
      customerId: rejectingItem.customer_id,
      amount: rejectingItem.amount,
    });
    setProcessingId(null);

    if (res.success) {
      setRejectingItem(null);
      setRejectionReason('');
      showAlert({
        title: 'Abono rechazado',
        message: 'Se notificó al cliente que el abono no pudo ser confirmado.',
        type: 'info',
      });
      await loadItems();
      queryClient.invalidateQueries({ queryKey: ['pending-transfers-count'] });
      queryClient.invalidateQueries({ queryKey: ['customers'] });
      queryClient.invalidateQueries({ queryKey: ['customer'] });
      queryClient.invalidateQueries({ queryKey: ['payments'] });
    } else {
      showAlert({
        title: 'Error',
        message: res.error || 'No se pudo rechazar el abono.',
        type: 'destructive',
      });
    }
  };

  return createPortal(
    <>
      <div
        onClick={e => {
          if (e.target === e.currentTarget) onClose();
        }}
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: 'rgba(15, 23, 42, 0.65)',
          backdropFilter: 'blur(5px)',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          zIndex: 99999,
          padding: '20px 16px 24px',
          boxSizing: 'border-box',
          overflowY: 'auto',
        }}>
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 24,
            width: '100%',
            maxWidth: 540,
            maxHeight: 'calc(100vh - 44px)',
            display: 'flex',
            flexDirection: 'column',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.35)',
            overflow: 'hidden',
          }}>
          {/* Header */}
          <div
            style={{
              padding: '16px 20px',
              borderBottom: `1px solid ${Colors.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: '#FEF3C7',
                  color: '#D97706',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <IoCardOutline size={20} />
              </div>
              <div>
                <div style={{ fontSize: 16, fontWeight: 800, color: Colors.text }}>
                  Abonos por transferencia
                </div>
                <div style={{ fontSize: 12, color: Colors.textSecondary }}>
                  {pendingCount > 0
                    ? `${pendingCount} ${pendingCount === 1 ? 'pendiente' : 'pendientes'} por validar`
                    : 'No tienes abonos pendientes'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                width: 34,
                height: 34,
                borderRadius: 17,
                border: 'none',
                backgroundColor: '#F1F5F9',
                color: Colors.textSecondary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}>
              <IoClose size={20} />
            </button>
          </div>

          {/* Tabs */}
          <div
            style={{
              display: 'flex',
              gap: 6,
              padding: '10px 16px',
              borderBottom: `1px solid ${Colors.border}`,
              backgroundColor: '#F8FAFC',
            }}>
            {[
              { id: 'pending_confirmation' as const, label: `Por confirmar (${pendingCount})` },
              { id: 'completed' as const, label: 'Confirmados' },
              { id: 'rejected' as const, label: 'Rechazados' },
            ].map(t => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  style={{
                    flex: 1,
                    padding: '8px 10px',
                    borderRadius: 10,
                    border: 'none',
                    backgroundColor: active ? Colors.primary : '#FFFFFF',
                    color: active ? '#FFFFFF' : Colors.textSecondary,
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                    boxShadow: active ? 'none' : '0 1px 2px rgba(0,0,0,0.05)',
                  }}>
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Filtros: búsqueda por usuario y fecha */}
          <div
            style={{
              display: 'flex',
              gap: 8,
              padding: '10px 16px',
              borderBottom: `1px solid ${Colors.border}`,
              backgroundColor: '#FFFFFF',
              flexWrap: 'wrap',
            }}>
            <div
              style={{
                flex: '1 1 180px',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 10px',
                borderRadius: 10,
                border: `1px solid ${Colors.border}`,
                backgroundColor: '#F8FAFC',
              }}>
              <IoSearchOutline size={15} color={Colors.textMuted} />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar cliente, alias o tel..."
                style={{
                  border: 'none',
                  outline: 'none',
                  backgroundColor: 'transparent',
                  fontSize: 12.5,
                  color: Colors.text,
                  width: '100%',
                }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: Colors.textMuted,
                    cursor: 'pointer',
                    padding: 0,
                    display: 'flex',
                  }}>
                  <IoClose size={15} />
                </button>
              )}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 10px',
                borderRadius: 10,
                border: `1px solid ${Colors.border}`,
                backgroundColor: '#F8FAFC',
              }}>
              <IoCalendarOutline size={15} color={Colors.textMuted} />
              <input
                type="date"
                value={dateFilter}
                onChange={e => setDateFilter(e.target.value)}
                style={{
                  border: 'none',
                  outline: 'none',
                  backgroundColor: 'transparent',
                  fontSize: 12.5,
                  color: Colors.text,
                }}
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  style={{
                    border: 'none',
                    background: 'transparent',
                    color: Colors.textMuted,
                    cursor: 'pointer',
                    padding: 0,
                    display: 'flex',
                  }}>
                  <IoClose size={15} />
                </button>
              )}
            </div>
          </div>

          {/* Lista */}
          <div
            style={{
              padding: 16,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
              flex: 1,
            }}>
            {loading ? (
              <div style={{ textAlign: 'center', padding: 32, color: Colors.textSecondary, fontSize: 13 }}>
                Cargando abonos…
              </div>
            ) : filtered.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 36, color: Colors.textSecondary, fontSize: 13.5 }}>
                {tab === 'pending_confirmation'
                  ? 'No hay abonos pendientes por confirmar.'
                  : tab === 'completed'
                  ? 'Aún no hay abonos por transferencia confirmados.'
                  : 'No hay abonos rechazados.'}
              </div>
            ) : (
              filtered.map(item => {
                const isBusy = processingId === item.id;
                const displayName = item.customer_alias
                  ? `${item.customer_alias} (${item.customer_name})`
                  : item.customer_name;
                return (
                  <div
                    key={item.id}
                    style={{
                      border: `1px solid ${Colors.border}`,
                      borderRadius: 16,
                      padding: 14,
                      backgroundColor: '#FFFFFF',
                      boxShadow: '0 2px 6px rgba(15,23,42,0.04)',
                    }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 14.5, fontWeight: 800, color: Colors.text }}>
                          {displayName}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            color: Colors.textSecondary,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 4,
                            marginTop: 2,
                          }}>
                          <IoTimeOutline size={13} />
                          {formatRelativeTime(item.created_at)}
                        </div>
                        {item.transfer_account && (
                          <div style={{ fontSize: 12.5, color: Colors.text, marginTop: 6 }}>
                            Cuenta:{' '}
                            <strong>
                              {item.transfer_account.bank_name} · {item.transfer_account.account_number}
                            </strong>
                          </div>
                        )}
                        {item.notes && (
                          <div style={{ fontSize: 12, color: Colors.textSecondary, marginTop: 4 }}>
                            Nota: {item.notes}
                          </div>
                        )}
                        {item.rejection_reason && (
                          <div style={{ fontSize: 12, color: Colors.destructive, marginTop: 4, fontWeight: 600 }}>
                            Motivo rechazo: {item.rejection_reason}
                          </div>
                        )}
                      </div>

                      <div style={{ textAlign: 'right', flexShrink: 0 }}>
                        <div style={{ fontSize: 17, fontWeight: 900, color: Colors.primary }}>
                          {FormatMoney(item.amount)}
                        </div>
                        {item.receipt_url && (
                          <button
                            type="button"
                            onClick={() => setPreviewReceiptUrl(item.receipt_url)}
                            style={{
                              marginTop: 6,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              padding: '5px 9px',
                              borderRadius: 8,
                              border: `1px solid ${Colors.border}`,
                              backgroundColor: '#F8FAFC',
                              color: Colors.text,
                              fontSize: 11.5,
                              fontWeight: 700,
                              cursor: 'pointer',
                            }}>
                            <IoImageOutline size={14} color={Colors.primary} />
                            Ver comprobante
                          </button>
                        )}
                      </div>
                    </div>

                    {item.status === 'pending_confirmation' && (
                      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setRejectingItem(item);
                            setRejectionReason('');
                          }}
                          style={{
                            flex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                            padding: '9px 12px',
                            borderRadius: 10,
                            border: '1px solid #FECACA',
                            backgroundColor: '#FEF2F2',
                            color: Colors.destructive,
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}>
                          <IoCloseCircleOutline size={16} />
                          Rechazar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleConfirm(item)}
                          style={{
                            flex: 1.4,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 5,
                            padding: '9px 12px',
                            borderRadius: 10,
                            border: 'none',
                            backgroundColor: '#16A34A',
                            color: '#FFFFFF',
                            fontSize: 12.5,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}>
                          <IoCheckmarkCircleOutline size={16} />
                          {isBusy ? 'Confirmando…' : 'Confirmar abono'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}

            {!loading && hasMore && (
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => loadItems(items.length, true)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: 12,
                  border: `1px solid ${Colors.border}`,
                  backgroundColor: '#F8FAFC',
                  color: Colors.primary,
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}>
                {loadingMore ? 'Cargando más…' : 'Cargar más abonos'}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Modal motivo de rechazo */}
      {rejectingItem && (
        <div
          onClick={e => {
            if (e.target === e.currentTarget) setRejectingItem(null);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15,23,42,0.72)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100020,
            padding: 16,
          }}>
          <div
            style={{
              backgroundColor: '#FFFFFF',
              borderRadius: 20,
              padding: 20,
              width: '100%',
              maxWidth: 400,
            }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: Colors.text, marginBottom: 6 }}>
              Rechazar abono
            </div>
            <div style={{ fontSize: 13, color: Colors.textSecondary, marginBottom: 12 }}>
              Indica opcionalmente el motivo por el que no se confirma este abono de {FormatMoney(rejectingItem.amount)}:
            </div>
            <input
              type="text"
              value={rejectionReason}
              onChange={e => setRejectionReason(e.target.value)}
              placeholder="Ej: No llegó a la cuenta / valor diferente"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '10px 12px',
                borderRadius: 10,
                border: `1px solid ${Colors.border}`,
                fontSize: 13.5,
                marginBottom: 14,
              }}
            />
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                onClick={() => setRejectingItem(null)}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: 10,
                  border: `1px solid ${Colors.border}`,
                  backgroundColor: '#FFFFFF',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}>
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleRejectSubmit}
                style={{
                  flex: 1,
                  padding: '10px',
                  borderRadius: 10,
                  border: 'none',
                  backgroundColor: Colors.destructive,
                  color: '#FFFFFF',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}>
                Confirmar rechazo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Visor de comprobante en pantalla completa */}
      {previewReceiptUrl && (
        <div
          onClick={() => setPreviewReceiptUrl(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.88)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100050,
            padding: 20,
          }}>
          <button
            type="button"
            onClick={() => setPreviewReceiptUrl(null)}
            style={{
              position: 'absolute',
              top: 20,
              right: 20,
              width: 40,
              height: 40,
              borderRadius: 20,
              border: 'none',
              backgroundColor: 'rgba(255,255,255,0.2)',
              color: '#FFFFFF',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}>
            <IoClose size={24} />
          </button>
          <img
            src={previewReceiptUrl}
            alt="Comprobante de transferencia"
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: '100%',
              maxHeight: '88vh',
              borderRadius: 14,
              objectFit: 'contain',
            }}
          />
        </div>
      )}
    </>,
    document.body,
  );
}
