import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { IoClose, IoStorefrontOutline, IoAddCircleOutline, IoTrashOutline, IoCardOutline } from 'react-icons/io5';
import { Colors, Radius } from '../../theme';
import { Input } from './Input';
import { Button } from './Button';
import { showAlert } from './AlertModal';
import { updateStoreProfile } from '../../services/profile';
import type { StorePaymentAccount } from '../../types';

export interface EditStoreModalProps {
  visible: boolean;
  onClose: () => void;
  initialStoreName: string;
  initialPhone?: string | null;
  initialMerchantName?: string | null;
  initialAddress?: string | null;
  initialPaymentAccounts?: StorePaymentAccount[];
  onSaved: () => void;
}

export function EditStoreModal({
  visible,
  onClose,
  initialStoreName,
  initialPhone,
  initialMerchantName,
  initialAddress,
  initialPaymentAccounts,
  onSaved,
}: EditStoreModalProps) {
  const [storeName, setStoreName] = useState(initialStoreName || '');
  const [phone, setPhone] = useState(initialPhone || '');
  const [merchantName, setMerchantName] = useState(initialMerchantName || '');
  const [address, setAddress] = useState(initialAddress || '');
  const [paymentAccounts, setPaymentAccounts] = useState<StorePaymentAccount[]>(
    initialPaymentAccounts || [],
  );
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [accBank, setAccBank] = useState('');
  const [accType, setAccType] = useState('Ahorros');
  const [accNumber, setAccNumber] = useState('');
  const [accHolder, setAccHolder] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setStoreName(initialStoreName || '');
      setPhone(initialPhone || '');
      setMerchantName(initialMerchantName || '');
      setAddress(initialAddress || '');
      setPaymentAccounts(Array.isArray(initialPaymentAccounts) ? initialPaymentAccounts : []);
      setShowAddAccount(false);
      setAccBank('');
      setAccType('Ahorros');
      setAccNumber('');
      setAccHolder('');
      setError(null);
      setLoading(false);
    }
  }, [
    visible,
    initialStoreName,
    initialPhone,
    initialMerchantName,
    initialAddress,
    initialPaymentAccounts,
  ]);

  if (!visible) return null;

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanStoreName = storeName.trim();
    const cleanPhone = phone.trim().replace(/[^0-9]/g, '');

    if (!cleanStoreName) {
      setError('El nombre de la tienda es requerido');
      return;
    }
    if (!cleanPhone || cleanPhone.length < 7) {
      setError('Ingresa un teléfono de contacto válido (mínimo 7 dígitos)');
      return;
    }

    let nextAccounts = paymentAccounts;
    if (showAddAccount && (accBank.trim() || accNumber.trim())) {
      if (!accBank.trim() || !accNumber.trim()) {
        setError('Completa el banco/billetera y el número de cuenta antes de guardar.');
        return;
      }
      nextAccounts = [
        ...paymentAccounts,
        {
          id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          bank_name: accBank.trim(),
          account_type: accType.trim() || undefined,
          account_number: accNumber.trim(),
          holder_name: accHolder.trim() || undefined,
        },
      ];
    }

    setLoading(true);
    setError(null);

    const res = await updateStoreProfile({
      store_name: cleanStoreName,
      phone: cleanPhone,
      merchant_name: merchantName.trim() || null,
      address: address.trim() || null,
      payment_accounts: nextAccounts,
    });

    setLoading(false);

    if (res.success) {
      showAlert({
        title: 'Tienda actualizada',
        message: 'Los datos de tu tienda se guardaron correctamente.',
        type: 'success',
      });
      onSaved();
      onClose();
    } else {
      setError(res.error || 'No se pudieron guardar los cambios');
    }
  };

  return createPortal(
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
          maxWidth: 460,
          maxHeight: 'calc(100vh - 44px)',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
          overflow: 'hidden',
        }}>
        {/* Header del Modal (Fijo) */}
        <div
          style={{
            padding: '18px 20px',
            borderBottom: `1px solid ${Colors.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: Colors.primaryLight,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: Colors.primary,
              }}>
              <IoStorefrontOutline size={20} />
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 800, color: Colors.text, margin: 0 }}>
                Datos de tu tienda
              </h3>
              <p style={{ fontSize: 12, color: Colors.textSecondary, margin: 0 }}>
                Actualiza el nombre y contacto de tu negocio
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: Colors.textMuted,
              padding: 4,
            }}>
            <IoClose size={22} />
          </button>
        </div>

        {/* Formulario con cuerpo scrollable y footer fijo */}
        <form
          onSubmit={handleSave}
          style={{
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            flex: 1,
            minHeight: 0,
          }}>
          {/* Cuerpo scrollable interior */}
          <div
            style={{
              padding: '18px 20px 24px',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
              flex: 1,
              minHeight: 0,
            }}>
            {error && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: Radius.md,
                  backgroundColor: '#FEE2E2',
                  color: '#991B1B',
                  fontSize: 13,
                  fontWeight: 600,
                }}>
                {error}
              </div>
            )}

            <div>
              <Input
                label="Nombre de la tienda *"
                value={storeName}
                onChange={e => {
                  setStoreName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Ej: Tienda Villa Mercedes"
                disabled={loading}
              />
            </div>

            <div>
              <Input
                label="Teléfono de contacto *"
                type="tel"
                value={phone}
                onChange={e => {
                  setPhone(e.target.value.replace(/[^0-9]/g, ''));
                  if (error) setError(null);
                }}
                placeholder="Ej: 310 123 4567"
                disabled={loading}
              />
            </div>

            <div>
              <Input
                label="Tu nombre (Tendero)"
                value={merchantName}
                onChange={e => setMerchantName(e.target.value)}
                placeholder="Ej: Jorge González"
                disabled={loading}
              />
            </div>

            <div>
              <Input
                label="Dirección del local (opcional)"
                value={address}
                onChange={e => setAddress(e.target.value)}
                placeholder="Ej: Carrera 15 # 45-20"
                disabled={loading}
              />
            </div>

            {/* Cuentas bancarias / transferencias para recibir abonos */}
            <div
              style={{
                borderTop: `1px solid ${Colors.border}`,
                paddingTop: 14,
                marginTop: 4,
              }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: 8,
                }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <IoCardOutline size={17} color={Colors.primary} />
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: Colors.text }}>
                    Cuentas para transferencias
                  </span>
                </div>
                {!showAddAccount && (
                  <button
                    type="button"
                    onClick={() => setShowAddAccount(true)}
                    disabled={loading}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      border: 'none',
                      background: Colors.primaryLight,
                      color: Colors.primary,
                      padding: '5px 10px',
                      borderRadius: 99,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}>
                    <IoAddCircleOutline size={15} />
                    Agregar cuenta
                  </button>
                )}
              </div>

              <p style={{ margin: '0 0 10px', fontSize: 12, color: Colors.textSecondary }}>
                Tus clientes podrán ver estas cuentas para transferirte abonos y subir el comprobante.
              </p>

              {paymentAccounts.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 10 }}>
                  {paymentAccounts.map(acc => (
                    <div
                      key={acc.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '10px 12px',
                        borderRadius: 12,
                        border: `1px solid ${Colors.border}`,
                        backgroundColor: '#F8FAFC',
                      }}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontSize: 13, fontWeight: 700, color: Colors.text }}>
                          {acc.bank_name}
                          {acc.account_type ? ` · ${acc.account_type}` : ''}
                        </div>
                        <div
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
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
                        onClick={() =>
                          setPaymentAccounts(prev => prev.filter(item => item.id !== acc.id))
                        }
                        disabled={loading}
                        aria-label="Eliminar cuenta"
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 15,
                          border: 'none',
                          backgroundColor: '#FEE2E2',
                          color: Colors.destructive,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          flexShrink: 0,
                        }}>
                        <IoTrashOutline size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {showAddAccount && (
                <div
                  style={{
                    padding: 12,
                    borderRadius: 14,
                    backgroundColor: '#FFF7ED',
                    border: '1px solid #FED7AA',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 10,
                  }}>
                  <Input
                    label="Banco o billetera *"
                    value={accBank}
                    onChange={e => setAccBank(e.target.value)}
                    placeholder="Ej: Nequi, Daviplata, Bancolombia"
                    disabled={loading}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <Input
                        label="Tipo (opcional)"
                        value={accType}
                        onChange={e => setAccType(e.target.value)}
                        placeholder="Ahorros / Bre-B"
                        disabled={loading}
                      />
                    </div>
                    <div style={{ flex: 1.3 }}>
                      <Input
                        label="Número / Celular *"
                        value={accNumber}
                        onChange={e => setAccNumber(e.target.value)}
                        placeholder="Ej: 3001234567"
                        disabled={loading}
                      />
                    </div>
                  </div>
                  <Input
                    label="Nombre del titular (opcional)"
                    value={accHolder}
                    onChange={e => setAccHolder(e.target.value)}
                    placeholder="Ej: Jorge González"
                    disabled={loading}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                    <button
                      type="button"
                      onClick={() => {
                        setShowAddAccount(false);
                        setAccBank('');
                        setAccNumber('');
                        setAccHolder('');
                      }}
                      style={{
                        border: `1px solid ${Colors.border}`,
                        backgroundColor: '#FFFFFF',
                        color: Colors.textSecondary,
                        borderRadius: 10,
                        padding: '7px 12px',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}>
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!accBank.trim() || !accNumber.trim()) {
                          setError('Ingresa el banco/billetera y el número de cuenta.');
                          return;
                        }
                        setPaymentAccounts(prev => [
                          ...prev,
                          {
                            id: `acc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                            bank_name: accBank.trim(),
                            account_type: accType.trim() || undefined,
                            account_number: accNumber.trim(),
                            holder_name: accHolder.trim() || undefined,
                          },
                        ]);
                        setAccBank('');
                        setAccType('Ahorros');
                        setAccNumber('');
                        setAccHolder('');
                        setShowAddAccount(false);
                        setError(null);
                      }}
                      style={{
                        border: 'none',
                        backgroundColor: Colors.primary,
                        color: '#FFFFFF',
                        borderRadius: 10,
                        padding: '7px 14px',
                        fontSize: 12,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}>
                      Añadir a la lista
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Botones de acción siempre visibles al pie del modal sin necesidad de hacer scroll */}
          <div
            style={{
              padding: '14px 20px 18px',
              borderTop: `1px solid ${Colors.border}`,
              backgroundColor: '#FFFFFF',
              display: 'flex',
              gap: 10,
              flexShrink: 0,
            }}>
            <Button
              title="Cancelar"
              variant="secondary"
              disabled={loading}
              onPress={onClose}
              style={{ flex: 1 }}
            />
            <Button
              title={loading ? 'Guardando…' : 'Guardar cambios'}
              disabled={loading}
              onPress={handleSave}
              style={{ flex: 1 }}
            />
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
