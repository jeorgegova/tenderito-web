import React, { useState, useEffect } from 'react';
import {
  IoClose,
  IoImageOutline,
  IoCardOutline,
  IoNotificationsOutline,
  IoCalendarOutline,
  IoReceiptOutline,
} from 'react-icons/io5';
import { Colors } from '../../theme';
import { FormatMoney } from '../../utils/format';
import { showAlert } from './AlertModal';
import { supabase } from '../../lib/supabase';
import { remindPendingTransferPayment } from '../../services/transferPayments';
import type { PaymentStatus, StorePaymentAccount } from '../../types';

export interface MovementDetailItem {
  id: string;
  type: 'credit' | 'payment';
  title: string;
  amount: number;
  date: string;
  status?: string;
  dueDate?: string | null;
  notes?: string | null;
  payment_method?: 'cash' | 'transfer';
  transfer_account?: StorePaymentAccount | null;
  receipt_url?: string | null;
  rejection_reason?: string | null;
  reminded_at?: string | null;
  store_id?: string;
  customer_id?: string;
}

export interface MovementDetailModalProps {
  visible: boolean;
  onClose: () => void;
  movement: MovementDetailItem | null;
  role: 'customer' | 'merchant';
  customerName?: string;
  onReminded?: () => void;
  onCreateNewTransfer?: () => void;
}

function getPaymentStatusBadge(status?: PaymentStatus | string) {
  if (status === 'pending_confirmation') {
    return { label: 'Por confirmar', bg: '#FEF3C7', color: '#B45309' };
  }
  if (status === 'rejected') {
    return { label: 'Rechazado', bg: '#FEE2E2', color: '#B91C1C' };
  }
  if (status === 'cancelled') {
    return { label: 'Anulado', bg: '#F1F5F9', color: '#64748B' };
  }
  return { label: 'Confirmado', bg: '#DCFCE7', color: '#15803D' };
}

export function MovementDetailModal({
  visible,
  onClose,
  movement,
  role,
  customerName,
  onReminded,
  onCreateNewTransfer,
}: MovementDetailModalProps) {
  const [showReceipt, setShowReceipt] = useState(false);
  const [reminding, setReminding] = useState(false);
  const [remoteDetails, setRemoteDetails] = useState<{
    payment_method?: 'cash' | 'transfer';
    transfer_account?: StorePaymentAccount | null;
    receipt_url?: string | null;
    rejection_reason?: string | null;
  } | null>(null);

  useEffect(() => {
    setRemoteDetails(null);
    setShowReceipt(false);
    if (!visible || !movement || movement.type !== 'payment') return;
    if (movement.receipt_url) return;

    let cancelled = false;
    supabase
      .from('payments')
      .select('payment_method, transfer_account, receipt_url, rejection_reason')
      .eq('id', movement.id)
      .maybeSingle()
      .then(({ data }) => {
        if (!cancelled && data) {
          setRemoteDetails(data as any);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [visible, movement?.id, movement?.type, movement?.receipt_url]);

  if (!visible || !movement) return null;

  const effectiveMethod = remoteDetails?.payment_method || movement.payment_method;
  const effectiveAccount = remoteDetails?.transfer_account ?? movement.transfer_account;
  const effectiveReceiptUrl = remoteDetails?.receipt_url ?? movement.receipt_url;
  const effectiveRejectionReason = remoteDetails?.rejection_reason ?? movement.rejection_reason;

  const isCredit = movement.type === 'credit';
  const isTransfer =
    !isCredit &&
    (effectiveMethod === 'transfer' ||
      Boolean(effectiveReceiptUrl) ||
      movement.status === 'pending_confirmation' ||
      movement.status === 'rejected');
  const badge = !isCredit ? getPaymentStatusBadge(movement.status) : null;

  const formattedDate = (() => {
    try {
      return new Intl.DateTimeFormat('es-CO', {
        timeZone: 'America/Bogota',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(movement.date));
    } catch (_e) {
      return movement.date;
    }
  })();

  const handleRemind = async () => {
    if (!movement.store_id || !movement.customer_id) return;
    setReminding(true);
    const res = await remindPendingTransferPayment({
      paymentId: movement.id,
      storeId: movement.store_id,
      customerId: movement.customer_id,
      customerName: customerName || 'Tu cliente',
      amount: movement.amount,
      bankName: movement.transfer_account?.bank_name,
    });
    setReminding(false);

    if (res.success) {
      showAlert({
        title: 'Recordatorio enviado',
        message: 'Se notificó nuevamente a la tienda para validar tu abono.',
        type: 'success',
      });
      onReminded?.();
    } else {
      showAlert({
        title: 'Aviso',
        message: res.error || 'No se pudo enviar el recordatorio.',
        type: 'info',
      });
    }
  };

  return (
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
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 99999,
          padding: 16,
        }}>
        <div
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: 22,
            width: '100%',
            maxWidth: 420,
            overflow: 'hidden',
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.35)',
          }}>
          {/* Header */}
          <div
            style={{
              padding: '16px 18px',
              borderBottom: `1px solid ${Colors.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  backgroundColor: Colors.primaryLight,
                  color: Colors.primary,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                <IoReceiptOutline size={18} />
              </div>
              <span style={{ fontSize: 15.5, fontWeight: 800, color: Colors.text }}>
                Detalle del movimiento
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                border: 'none',
                backgroundColor: '#F1F5F9',
                color: Colors.textSecondary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}>
              <IoClose size={19} />
            </button>
          </div>

          {/* Body */}
          <div style={{ padding: 18, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                textAlign: 'center',
                padding: '14px 12px',
                borderRadius: 16,
                backgroundColor: '#F8FAFC',
                border: `1px solid ${Colors.border}`,
              }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: Colors.textSecondary }}>
                {isCredit ? 'COMPRA FIADA' : 'ABONO'}
              </div>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 900,
                  color: isCredit ? Colors.destructive : '#15803D',
                  marginTop: 4,
                }}>
                {isCredit ? '+' : '-'}{FormatMoney(movement.amount)}
              </div>
              {badge && (
                <span
                  style={{
                    display: 'inline-block',
                    marginTop: 6,
                    padding: '3px 10px',
                    borderRadius: 99,
                    fontSize: 11.5,
                    fontWeight: 800,
                    backgroundColor: badge.bg,
                    color: badge.color,
                  }}>
                  {badge.label}
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: 13 }}>
              <div>
                <span style={{ color: Colors.textSecondary, fontWeight: 600 }}>Concepto: </span>
                <span style={{ color: Colors.text, fontWeight: 700 }}>{movement.title}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: Colors.textSecondary }}>
                <IoCalendarOutline size={15} />
                <span>{formattedDate}</span>
              </div>

              {!isCredit && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IoCardOutline size={15} color={Colors.primary} />
                  <span style={{ color: Colors.textSecondary, fontWeight: 600 }}>Método: </span>
                  <span style={{ color: Colors.text, fontWeight: 700 }}>
                    {isTransfer ? 'Transferencia' : 'Efectivo / Caja'}
                  </span>
                </div>
              )}

              {isTransfer && effectiveAccount && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    backgroundColor: '#FFF7ED',
                    border: '1px solid #FED7AA',
                    fontSize: 12.5,
                  }}>
                  <div style={{ fontWeight: 700, color: Colors.text }}>
                    Cuenta destino: {effectiveAccount.bank_name}
                    {effectiveAccount.account_type
                      ? ` (${effectiveAccount.account_type})`
                      : ''}
                  </div>
                  <div style={{ color: Colors.primary, fontWeight: 700, marginTop: 2 }}>
                    {effectiveAccount.account_number}
                  </div>
                </div>
              )}

              {isTransfer && movement.status === 'rejected' && effectiveRejectionReason && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    backgroundColor: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#991B1B',
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}>
                  Motivo de rechazo: {effectiveRejectionReason}
                </div>
              )}
            </div>

            {isTransfer && effectiveReceiptUrl && (
              <button
                type="button"
                onClick={() => setShowReceipt(true)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  padding: '11px 14px',
                  borderRadius: 12,
                  border: `1.5px solid ${Colors.primary}`,
                  backgroundColor: '#FFF7ED',
                  color: Colors.primary,
                  fontSize: 13.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}>
                <IoImageOutline size={18} />
                Ver evidencia / comprobante
              </button>
            )}

            {role === 'customer' &&
              isTransfer &&
              movement.status === 'pending_confirmation' && (
                <button
                  type="button"
                  disabled={reminding}
                  onClick={handleRemind}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    padding: '11px 14px',
                    borderRadius: 12,
                    border: 'none',
                    backgroundColor: Colors.primary,
                    color: '#FFFFFF',
                    fontSize: 13.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}>
                  <IoNotificationsOutline size={17} />
                  {reminding ? 'Enviando recordatorio…' : 'Recordar a la tienda'}
                </button>
              )}

            {role === 'customer' &&
              isTransfer &&
              movement.status === 'rejected' &&
              onCreateNewTransfer && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onCreateNewTransfer();
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    padding: '11px 14px',
                    borderRadius: 12,
                    border: 'none',
                    backgroundColor: Colors.primary,
                    color: '#FFFFFF',
                    fontSize: 13.5,
                    fontWeight: 800,
                    cursor: 'pointer',
                  }}>
                  <IoCardOutline size={17} />
                  Crear nuevo abono
                </button>
              )}
          </div>
        </div>
      </div>

      {showReceipt && effectiveReceiptUrl && (
        <div
          onClick={() => setShowReceipt(false)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.88)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 100000,
            padding: 20,
          }}>
          <button
            type="button"
            onClick={() => setShowReceipt(false)}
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
            src={effectiveReceiptUrl}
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
    </>
  );
}
