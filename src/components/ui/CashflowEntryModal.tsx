import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  IoClose,
  IoCashOutline,
  IoCardOutline,
  IoCalculatorOutline,
  IoInformationCircleOutline,
  IoSettingsOutline,
} from 'react-icons/io5';
import { Colors } from '../../theme';
import { FormatMoney, getBogotaTodayYMD } from '../../utils/format';
import { CalculatorKeypadModal } from './CalculatorKeypadModal';
import { showAlert } from './AlertModal';
import {
  createCashflowEntry,
  updateCashflowEntry,
  fetchConfirmedPaymentsReference,
  type ConfirmedPaymentsReference,
} from '../../services/finances';
import type { CashflowEntry, CashflowEntryType, ExpenseCategory } from '../../types';

export interface CashflowEntryModalProps {
  visible: boolean;
  onClose: () => void;
  entryType: CashflowEntryType;
  editingEntry?: CashflowEntry | null;
  categories: ExpenseCategory[];
  onOpenCategories: () => void;
  onSaved: () => void;
}

export function CashflowEntryModal({
  visible,
  onClose,
  entryType,
  editingEntry,
  categories,
  onOpenCategories,
  onSaved,
}: CashflowEntryModalProps) {
  const [entryDate, setEntryDate] = useState(getBogotaTodayYMD());
  const [categoryId, setCategoryId] = useState<string>('');
  const [cashAmount, setCashAmount] = useState(0);
  const [transferAmount, setTransferAmount] = useState(0);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [calcTarget, setCalcTarget] = useState<'cash' | 'transfer' | null>(null);
  const [paymentsRef, setPaymentsRef] = useState<ConfirmedPaymentsReference | null>(null);

  useEffect(() => {
    if (!visible) return;
    if (editingEntry) {
      setEntryDate(editingEntry.entry_date);
      setCategoryId(editingEntry.category_id || '');
      setCashAmount(Number(editingEntry.cash_amount || 0));
      setTransferAmount(Number(editingEntry.transfer_amount || 0));
      setNotes(editingEntry.notes || '');
    } else {
      setEntryDate(getBogotaTodayYMD());
      const firstCat = categories[0];
      setCategoryId(entryType === 'expense' ? firstCat?.id || '' : '');
      setCashAmount(0);
      setTransferAmount(0);
      setNotes('');
    }
    setSaving(false);
    setCalcTarget(null);
  }, [visible, editingEntry, entryType, categories]);

  useEffect(() => {
    if (!visible || entryType !== 'income' || !entryDate) {
      setPaymentsRef(null);
      return;
    }
    let cancelled = false;
    fetchConfirmedPaymentsReference({ startDate: entryDate, endDate: entryDate }).then(ref => {
      if (!cancelled) setPaymentsRef(ref);
    });
    return () => {
      cancelled = true;
    };
  }, [visible, entryType, entryDate]);

  if (!visible) return null;

  const total = cashAmount + transferAmount;
  const isIncome = entryType === 'income';
  const selectedCategory = categories.find(c => c.id === categoryId) || null;

  const handleCategoryChange = (nextId: string) => {
    setCategoryId(nextId);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (total <= 0) {
      showAlert('Valor requerido', 'Ingresa un valor en efectivo o transferencia mayor a cero.');
      return;
    }
    if (!isIncome && !selectedCategory) {
      showAlert('Categoría requerida', 'Selecciona o crea una categoría para este gasto.');
      return;
    }

    setSaving(true);
    const payload = {
      entry_type: entryType,
      category_id: !isIncome ? selectedCategory?.id || null : null,
      category_name: !isIncome ? selectedCategory?.name || null : null,
      cash_amount: cashAmount,
      transfer_amount: transferAmount,
      entry_date: entryDate,
      notes,
    };

    const res = editingEntry
      ? await updateCashflowEntry(editingEntry.id, payload)
      : await createCashflowEntry(payload);

    setSaving(false);

    if (!res.success) {
      showAlert('Error', res.error || 'No se pudo guardar el registro.');
      return;
    }

    onSaved();
    onClose();
  };

  return createPortal(
    <>
      <div
        onClick={e => {
          if (e.target === e.currentTarget && !saving) onClose();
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
            boxShadow: '0 25px 50px -12px rgba(0,0,0,0.35)',
            overflow: 'hidden',
          }}>
          <div
            style={{
              padding: '16px 20px',
              borderBottom: `1px solid ${Colors.border}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, color: Colors.text }}>
                {editingEntry
                  ? isIncome
                    ? 'Editar ingreso del día'
                    : 'Editar gasto'
                  : isIncome
                  ? 'Cuadre de caja (Ingreso del día)'
                  : 'Registrar gasto'}
              </div>
              <div style={{ fontSize: 12, color: Colors.textSecondary }}>
                {isIncome
                  ? 'Registra cuánto ingresó en efectivo y transferencias'
                  : 'Registra un gasto usando tus categorías'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => !saving && onClose()}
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

          <form
            onSubmit={handleSubmit}
            style={{
              padding: 18,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}>
            {/* Fecha */}
            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: Colors.text, marginBottom: 6 }}>
                Fecha del registro *
              </label>
              <input
                type="date"
                value={entryDate}
                onChange={e => setEntryDate(e.target.value)}
                required
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: `1px solid ${Colors.border}`,
                  fontSize: 13.5,
                  color: Colors.text,
                  backgroundColor: '#F8FAFC',
                }}
              />
            </div>

            {/* Referencia informativa de abonos de fiados del día */}
            {isIncome && paymentsRef && (
              <div
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  backgroundColor: '#EFF6FF',
                  border: '1px solid #BFDBFE',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 8,
                }}>
                <IoInformationCircleOutline size={18} color="#2563EB" style={{ flexShrink: 0, marginTop: 1 }} />
                <div style={{ fontSize: 12, color: '#1E40AF', lineHeight: '17px' }}>
                  <strong>Referencia abonos de fiados ({entryDate}):</strong>{' '}
                  {paymentsRef.total > 0 ? (
                    <>
                      Ingresaron <strong>{FormatMoney(paymentsRef.total)}</strong> en{' '}
                      {paymentsRef.count} {paymentsRef.count === 1 ? 'abono' : 'abonos'} (Efectivo:{' '}
                      {FormatMoney(paymentsRef.cashTotal)} · Transf.:{' '}
                      {FormatMoney(paymentsRef.transferTotal)}).
                    </>
                  ) : (
                    'No hay abonos de fiados confirmados en esta fecha.'
                  )}
                </div>
              </div>
            )}

            {/* Categoría parametrizable para gastos */}
            {!isIncome && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 12.5, fontWeight: 700, color: Colors.text }}>
                    Categoría de gasto *
                  </label>
                  <button
                    type="button"
                    onClick={onOpenCategories}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      border: 'none',
                      background: 'transparent',
                      color: Colors.primary,
                      fontSize: 12,
                      fontWeight: 700,
                      cursor: 'pointer',
                      padding: 0,
                    }}>
                    <IoSettingsOutline size={14} />
                    Parametrizar
                  </button>
                </div>
                <select
                  value={categoryId}
                  onChange={e => handleCategoryChange(e.target.value)}
                  style={{
                    width: '100%',
                    boxSizing: 'border-box',
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: `1px solid ${Colors.border}`,
                    fontSize: 13.5,
                    color: Colors.text,
                    backgroundColor: '#F8FAFC',
                  }}>
                  {categories.length === 0 ? (
                    <option value="">Sin categorías (crea una en Parametrizar)</option>
                  ) : (
                    categories.map(cat => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            )}

            {/* Campo Efectivo con Calculadora */}
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: Colors.text, marginBottom: 6 }}>
                <IoCashOutline size={15} color="#16A34A" />
                Efectivo
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  inputMode="numeric"
                  value={cashAmount > 0 ? FormatMoney(cashAmount).replace(/^\$\s*/, '') : ''}
                  onChange={e => setCashAmount(Number(e.target.value.replace(/[^0-9]/g, '') || 0))}
                  placeholder="0"
                  style={{
                    flex: 1,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: `1px solid ${Colors.border}`,
                    fontSize: 15,
                    fontWeight: 800,
                    color: Colors.text,
                    backgroundColor: '#F8FAFC',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setCalcTarget('cash')}
                  title="Abrir calculadora"
                  style={{
                    padding: '0 14px',
                    borderRadius: 12,
                    border: `1.5px solid ${Colors.primary}`,
                    backgroundColor: Colors.primaryLight,
                    color: Colors.primary,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}>
                  <IoCalculatorOutline size={18} />
                  Calc.
                </button>
              </div>
            </div>

            {/* Campo Transferencia con Calculadora */}
            <div>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: Colors.text, marginBottom: 6 }}>
                <IoCardOutline size={15} color={Colors.primary} />
                Transferencia
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  type="text"
                  inputMode="numeric"
                  value={transferAmount > 0 ? FormatMoney(transferAmount).replace(/^\$\s*/, '') : ''}
                  onChange={e => setTransferAmount(Number(e.target.value.replace(/[^0-9]/g, '') || 0))}
                  placeholder="0"
                  style={{
                    flex: 1,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: `1px solid ${Colors.border}`,
                    fontSize: 15,
                    fontWeight: 800,
                    color: Colors.text,
                    backgroundColor: '#F8FAFC',
                  }}
                />
                <button
                  type="button"
                  onClick={() => setCalcTarget('transfer')}
                  title="Abrir calculadora"
                  style={{
                    padding: '0 14px',
                    borderRadius: 12,
                    border: `1.5px solid ${Colors.primary}`,
                    backgroundColor: Colors.primaryLight,
                    color: Colors.primary,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: 'pointer',
                  }}>
                  <IoCalculatorOutline size={18} />
                  Calc.
                </button>
              </div>
            </div>

            {/* Total automático */}
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 14,
                backgroundColor: isIncome ? '#F0FDF4' : '#FEF2F2',
                border: `1px solid ${isIncome ? '#BBF7D0' : '#FECACA'}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: isIncome ? '#166534' : '#991B1B' }}>
                Total {isIncome ? 'ingreso' : 'gasto'}:
              </span>
              <span style={{ fontSize: 18, fontWeight: 900, color: isIncome ? '#15803D' : Colors.destructive }}>
                {FormatMoney(total)}
              </span>
            </div>

            {/* Nota opcional */}
            <div>
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 700, color: Colors.textSecondary, marginBottom: 6 }}>
                Nota o detalle (opcional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={e => setNotes(e.target.value)}
                placeholder={isIncome ? 'Ej: Cuadre cierre del día' : 'Ej: Compra de pan y leche'}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: `1px solid ${Colors.border}`,
                  fontSize: 13.5,
                  color: Colors.text,
                }}
              />
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
              <button
                type="button"
                disabled={saving}
                onClick={onClose}
                style={{
                  flex: 1,
                  padding: '11px 14px',
                  borderRadius: 12,
                  border: `1px solid ${Colors.border}`,
                  backgroundColor: '#FFFFFF',
                  color: Colors.textSecondary,
                  fontSize: 13.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}>
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{
                  flex: 1.4,
                  padding: '11px 14px',
                  borderRadius: 12,
                  border: 'none',
                  backgroundColor: isIncome ? '#16A34A' : Colors.primary,
                  color: '#FFFFFF',
                  fontSize: 13.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}>
                {saving ? 'Guardando…' : editingEntry ? 'Guardar cambios' : isIncome ? 'Guardar ingreso' : 'Guardar gasto'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <CalculatorKeypadModal
        visible={calcTarget !== null}
        initialAmount={calcTarget === 'cash' ? cashAmount : transferAmount}
        onClose={() => setCalcTarget(null)}
        onApply={val => {
          if (calcTarget === 'cash') setCashAmount(val);
          else if (calcTarget === 'transfer') setTransferAmount(val);
          setCalcTarget(null);
        }}
      />
    </>,
    document.body,
  );
}
