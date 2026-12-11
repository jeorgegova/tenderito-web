import React, { useState, useEffect, useRef } from 'react';
import {
  IoClose,
  IoCardOutline,
  IoCopyOutline,
  IoCheckmarkCircle,
  IoCloudUploadOutline,
  IoImageOutline,
  IoSendOutline,
} from 'react-icons/io5';
import { Colors } from '../../theme';
import { FormatMoney, parseMoney } from '../../utils/format';
import { Button } from './Button';
import { showAlert } from './AlertModal';
import { submitCustomerTransferPayment } from '../../services/transferPayments';
import type { StorePaymentAccount } from '../../types';

export interface CustomerTransferModalProps {
  visible: boolean;
  onClose: () => void;
  storeId: string;
  storeName: string;
  customerId: string;
  customerName: string;
  currentBalance: number;
  maxTransferAmount?: number;
  paymentAccounts: StorePaymentAccount[];
  onSuccess: () => void;
}

export function CustomerTransferModal({
  visible,
  onClose,
  storeId,
  storeName,
  customerId,
  customerName,
  currentBalance,
  maxTransferAmount,
  paymentAccounts,
  onSuccess,
}: CustomerTransferModalProps) {
  const [selectedAccountId, setSelectedAccountId] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [amountText, setAmountText] = useState('');
  const [notes, setNotes] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (visible) {
      setSelectedAccountId(paymentAccounts[0]?.id || '');
      setCopiedId(null);
      setAmountText('');
      setNotes('');
      setReceiptFile(null);
      setPreviewUrl(prev => {
        if (prev) URL.revokeObjectURL(prev);
        return null;
      });
      setLoading(false);
      setError(null);
    }
  }, [visible, paymentAccounts]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  if (!visible) return null;

  const selectedAccount =
    paymentAccounts.find(a => a.id === selectedAccountId) || paymentAccounts[0] || null;

  const handleCopyAccount = async (acc: StorePaymentAccount, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(acc.account_number);
      setCopiedId(acc.id);
      setTimeout(() => setCopiedId(prev => (prev === acc.id ? null : prev)), 2200);
    } catch (_e) {
      showAlert({
        title: 'No se pudo copiar',
        message: `Número de cuenta: ${acc.account_number}`,
        type: 'info',
      });
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Selecciona una imagen válida (JPG, PNG o WebP).');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setReceiptFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError(null);
  };

  const effectiveMaxAmount =
    maxTransferAmount !== undefined ? Math.max(0, maxTransferAmount) : currentBalance;

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedAccount) {
      setError('Esta tienda aún no tiene cuentas configuradas para transferencias.');
      return;
    }

    const numericAmount = parseMoney(amountText);
    if (!numericAmount || numericAmount <= 0) {
      setError('Ingresa el valor del abono que transferiste.');
      return;
    }
    if (numericAmount > effectiveMaxAmount) {
      setError(
        effectiveMaxAmount < currentBalance
          ? `El abono no puede superar tu saldo disponible por abonar (${FormatMoney(effectiveMaxAmount)}), descontando abonos pendientes por confirmar.`
          : `El abono no puede ser mayor a tu deuda actual (${FormatMoney(effectiveMaxAmount)}).`,
      );
      return;
    }
    if (!receiptFile) {
      setError('Debes adjuntar el pantallazo del comprobante de transferencia.');
      return;
    }

    setLoading(true);
    setError(null);

    const res = await submitCustomerTransferPayment({
      storeId,
      customerId,
      customerName,
      amount: numericAmount,
      account: selectedAccount,
      file: receiptFile,
      notes,
    });

    setLoading(false);

    if (res.success) {
      showAlert({
        title: '¡Abono enviado!',
        message: `Tu abono por ${FormatMoney(numericAmount)} fue enviado a ${storeName}. La tienda lo validará pronto.`,
        type: 'success',
      });
      onSuccess();
      onClose();
    } else {
      setError(res.error || 'No se pudo enviar el abono.');
    }
  };

  return (
    <div
      onClick={e => {
        if (e.target === e.currentTarget && !loading) onClose();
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
          maxWidth: 480,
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
                backgroundColor: Colors.primaryLight,
                color: Colors.primary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <IoCardOutline size={20} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: Colors.text }}>
                Abonar por transferencia
              </div>
              <div style={{ fontSize: 12, color: Colors.textSecondary }}>
                {storeName} · Saldo: {FormatMoney(currentBalance)}
                {effectiveMaxAmount < currentBalance
                  ? ` · Disp.: ${FormatMoney(effectiveMaxAmount)}`
                  : ''}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !loading && onClose()}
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

        <form
          onSubmit={handleSubmit}
          style={{
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            overflow: 'hidden',
          }}>
          <div
            style={{
              padding: '16px 20px 20px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 16,
              flex: 1,
            }}>
            {error && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  backgroundColor: '#FEE2E2',
                  color: '#991B1B',
                  fontSize: 13,
                  fontWeight: 600,
                }}>
                {error}
              </div>
            )}

            {/* Paso 1: Cuentas del tendero */}
            <div>
              <div style={{ fontSize: 13, fontWeight: 800, color: Colors.text, marginBottom: 8 }}>
                1. Elige la cuenta y copia el número
              </div>
              {paymentAccounts.length === 0 ? (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    backgroundColor: '#FEF3C7',
                    border: '1px solid #FDE68A',
                    color: '#92400E',
                    fontSize: 13,
                    fontWeight: 600,
                  }}>
                  Esta tienda aún no ha registrado cuentas bancarias o billeteras. Comunícate con la tienda para realizar tu abono.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {paymentAccounts.map(acc => {
                    const isSelected = selectedAccount?.id === acc.id;
                    const isCopied = copiedId === acc.id;
                    return (
                      <div
                        key={acc.id}
                        onClick={() => setSelectedAccountId(acc.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: '11px 13px',
                          borderRadius: 14,
                          border: `2px solid ${isSelected ? Colors.primary : Colors.border}`,
                          backgroundColor: isSelected ? '#FFF7ED' : '#F8FAFC',
                          cursor: 'pointer',
                        }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 800, color: Colors.text }}>
                            {acc.bank_name}
                            {acc.account_type ? ` · ${acc.account_type}` : ''}
                          </div>
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: 700,
                              color: Colors.primary,
                              marginTop: 2,
                            }}>
                            {acc.account_number}
                          </div>
                          {acc.holder_name && (
                            <div style={{ fontSize: 11.5, color: Colors.textSecondary }}>
                              Titular: {acc.holder_name}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={e => handleCopyAccount(acc, e)}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            padding: '7px 11px',
                            borderRadius: 10,
                            border: 'none',
                            backgroundColor: isCopied ? '#DCFCE7' : '#FFFFFF',
                            color: isCopied ? '#15803D' : Colors.text,
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.06)',
                            flexShrink: 0,
                          }}>
                          {isCopied ? <IoCheckmarkCircle size={15} /> : <IoCopyOutline size={15} />}
                          {isCopied ? 'Copiado' : 'Copiar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {paymentAccounts.length > 0 && (
              <>
                {/* Paso 2: Valor */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <label style={{ fontSize: 13, fontWeight: 800, color: Colors.text }}>
                      2. Valor transferido *
                    </label>
                    <button
                      type="button"
                      onClick={() => setAmountText(FormatMoney(effectiveMaxAmount).replace(/^\$\s*/, ''))}
                      style={{
                        border: 'none',
                        background: 'transparent',
                        color: Colors.primary,
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                        padding: 0,
                      }}>
                      Pagar total ({FormatMoney(effectiveMaxAmount)})
                    </button>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      border: `1.5px solid ${Colors.border}`,
                      borderRadius: 12,
                      padding: '10px 14px',
                      backgroundColor: '#F8FAFC',
                    }}>
                    <span style={{ fontSize: 16, fontWeight: 800, color: Colors.textSecondary, marginRight: 6 }}>
                      $
                    </span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={amountText}
                      onChange={e => {
                        const raw = e.target.value.replace(/[^0-9]/g, '');
                        setAmountText(
                          raw ? FormatMoney(Number(raw)).replace(/^\$\s*/, '') : '',
                        );
                        if (error) setError(null);
                      }}
                      placeholder="Ej: 20.000"
                      disabled={loading}
                      style={{
                        border: 'none',
                        outline: 'none',
                        backgroundColor: 'transparent',
                        fontSize: 16,
                        fontWeight: 700,
                        color: Colors.text,
                        width: '100%',
                      }}
                    />
                  </div>
                </div>

                {/* Paso 3: Comprobante */}
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: 13,
                      fontWeight: 800,
                      color: Colors.text,
                      marginBottom: 6,
                    }}>
                    3. Adjuntar comprobante (pantallazo) *
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />
                  {previewUrl ? (
                    <div
                      style={{
                        border: `1.5px solid ${Colors.primary}`,
                        borderRadius: 14,
                        padding: 10,
                        backgroundColor: '#FFF7ED',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                      }}>
                      <img
                        src={previewUrl}
                        alt="Comprobante"
                        style={{
                          width: 68,
                          height: 68,
                          objectFit: 'cover',
                          borderRadius: 10,
                          border: `1px solid ${Colors.border}`,
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: Colors.text }}>
                          Comprobante adjuntado
                        </div>
                        <div style={{ fontSize: 11.5, color: Colors.textSecondary }}>
                          Se enviará comprimido y legible para validación.
                        </div>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={loading}
                          style={{
                            marginTop: 6,
                            border: 'none',
                            background: '#FFFFFF',
                            color: Colors.primary,
                            padding: '4px 10px',
                            borderRadius: 8,
                            fontSize: 12,
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}>
                          Cambiar imagen
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={loading}
                      style={{
                        width: '100%',
                        padding: '18px 14px',
                        borderRadius: 14,
                        border: `2px dashed ${Colors.primary}`,
                        backgroundColor: '#FFF7ED',
                        color: Colors.primary,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 6,
                        cursor: 'pointer',
                      }}>
                      <IoCloudUploadOutline size={26} />
                      <span style={{ fontSize: 13, fontWeight: 700 }}>
                        Subir pantallazo de la transferencia
                      </span>
                      <span style={{ fontSize: 11.5, color: Colors.textSecondary, display: 'flex', alignItems: 'center', gap: 4 }}>
                        <IoImageOutline size={13} /> JPG, PNG o WebP
                      </span>
                    </button>
                  )}
                </div>

                {/* Nota opcional */}
                <div>
                  <label
                    style={{
                      display: 'block',
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: Colors.textSecondary,
                      marginBottom: 6,
                    }}>
                    Nota opcional (ej: número de referencia)
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={e => setNotes(e.target.value)}
                    placeholder="Ej: Transferencia desde mi Nequi"
                    disabled={loading}
                    style={{
                      width: '100%',
                      boxSizing: 'border-box',
                      padding: '10px 12px',
                      borderRadius: 12,
                      border: `1px solid ${Colors.border}`,
                      fontSize: 13.5,
                      color: Colors.text,
                      outline: 'none',
                    }}
                  />
                </div>
              </>
            )}
          </div>

          <div
            style={{
              padding: '14px 20px 18px',
              borderTop: `1px solid ${Colors.border}`,
              display: 'flex',
              gap: 10,
              backgroundColor: '#FFFFFF',
            }}>
            <Button
              title="Cancelar"
              variant="secondary"
              disabled={loading}
              onPress={onClose}
              style={{ flex: 1 }}
            />
            {paymentAccounts.length > 0 && (
              <Button
                title={loading ? 'Enviando…' : 'Finalizar abono'}
                icon={<IoSendOutline size={16} />}
                disabled={loading}
                onPress={handleSubmit}
                style={{ flex: 1.3 }}
              />
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
