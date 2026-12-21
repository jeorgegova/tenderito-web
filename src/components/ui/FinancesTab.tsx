import React, { useState, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  IoAddCircleOutline,
  IoSettingsOutline,
  IoTrendingUpOutline,
  IoTrendingDownOutline,
  IoWalletOutline,
  IoTrashOutline,
  IoPencilOutline,
  IoInformationCircleOutline,
  IoSearchOutline,
  IoCloseCircle,
} from 'react-icons/io5';
import { Card } from './Card';
import { MagnetFilterBar } from './MagnetFilterBar';
import { showAlert } from './AlertModal';
import { Colors } from '../../theme';
import {
  FormatMoney,
  getBogotaCurrentMonthKey,
  getBogotaTodayYMD,
} from '../../utils/format';
import {
  fetchExpenseCategories,
  fetchCashflowEntries,
  deleteCashflowEntry,
  fetchConfirmedPaymentsReference,
} from '../../services/finances';
import { CashflowEntryModal } from './CashflowEntryModal';
import { ExpenseCategoriesModal } from './ExpenseCategoriesModal';
import type { CashflowEntry, CashflowEntryType } from '../../types';

type PeriodMode = 'today' | 'day' | 'month' | 'range';

function getMonthBounds(monthKey: string) {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  const lastDay = new Date(y, m, 0).getDate();
  return {
    startDate: `${yStr}-${mStr}-01`,
    endDate: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function FinancesTab() {
  const queryClient = useQueryClient();
  const today = getBogotaTodayYMD();

  const [periodMode, setPeriodMode] = useState<PeriodMode>('month');
  const [selectedDay, setSelectedDay] = useState(today);
  const [selectedMonth, setSelectedMonth] = useState(getBogotaCurrentMonthKey());
  const [rangeStart, setRangeStart] = useState(getMonthBounds(getBogotaCurrentMonthKey()).startDate);
  const [rangeEnd, setRangeEnd] = useState(today);

  const [typeFilter, setTypeFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [search, setSearch] = useState('');

  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [entryModalType, setEntryModalType] = useState<CashflowEntryType>('income');
  const [editingEntry, setEditingEntry] = useState<CashflowEntry | null>(null);
  const [categoriesModalOpen, setCategoriesModalOpen] = useState(false);

  const { startDate, endDate } = useMemo(() => {
    if (periodMode === 'today') return { startDate: today, endDate: today };
    if (periodMode === 'day') return { startDate: selectedDay || today, endDate: selectedDay || today };
    if (periodMode === 'range') {
      const s = rangeStart || today;
      const e = rangeEnd && rangeEnd >= s ? rangeEnd : s;
      return { startDate: s, endDate: e };
    }
    return getMonthBounds(selectedMonth || getBogotaCurrentMonthKey());
  }, [periodMode, today, selectedDay, selectedMonth, rangeStart, rangeEnd]);

  const { data: categories = [], refetch: refetchCategories } = useQuery({
    queryKey: ['finances-categories'],
    queryFn: fetchExpenseCategories,
  });

  const { data: entries = [], isLoading, refetch: refetchEntries } = useQuery({
    queryKey: ['finances-entries', startDate, endDate],
    queryFn: () => fetchCashflowEntries({ startDate, endDate }),
  });

  const { data: paymentsRef } = useQuery({
    queryKey: ['finances-payments-ref', startDate, endDate],
    queryFn: () => fetchConfirmedPaymentsReference({ startDate, endDate }),
  });

  const summary = useMemo(() => {
    let incomeTotal = 0;
    let incomeCash = 0;
    let incomeTransfer = 0;
    let expenseTotal = 0;
    let expenseCash = 0;
    let expenseTransfer = 0;
    const byCategory: Record<string, number> = {};

    for (const e of entries) {
      if (e.entry_type === 'income') {
        incomeTotal += e.amount;
        incomeCash += e.cash_amount;
        incomeTransfer += e.transfer_amount;
      } else {
        expenseTotal += e.amount;
        expenseCash += e.cash_amount;
        expenseTransfer += e.transfer_amount;
        const catLabel = e.category_name || 'Sin categoría';
        byCategory[catLabel] = (byCategory[catLabel] || 0) + e.amount;
      }
    }

    const categoryBreakdown = Object.entries(byCategory)
      .map(([name, total]) => ({
        name,
        total,
        pct: expenseTotal > 0 ? Math.round((total / expenseTotal) * 100) : 0,
      }))
      .sort((a, b) => b.total - a.total);

    return {
      incomeTotal,
      incomeCash,
      incomeTransfer,
      expenseTotal,
      expenseCash,
      expenseTransfer,
      netBalance: incomeTotal - expenseTotal,
      categoryBreakdown,
    };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const term = search.trim().toLowerCase();
    return entries.filter(e => {
      if (typeFilter !== 'all' && e.entry_type !== typeFilter) return false;
      if (!term) return true;
      return (
        (e.category_name || '').toLowerCase().includes(term) ||
        (e.notes || '').toLowerCase().includes(term) ||
        e.entry_date.includes(term)
      );
    });
  }, [entries, typeFilter, search]);

  const handleDelete = (entry: CashflowEntry) => {
    showAlert({
      title: 'Eliminar registro',
      message: `¿Deseas eliminar este ${entry.entry_type === 'income' ? 'ingreso' : 'gasto'} por ${FormatMoney(entry.amount)}?`,
      type: 'warning',
      buttons: [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteCashflowEntry(entry.id);
            if (res.success) {
              refetchEntries();
              queryClient.invalidateQueries({ queryKey: ['finances-entries'] });
            } else {
              showAlert('Error', res.error || 'No se pudo eliminar.');
            }
          },
        },
      ],
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Acciones rápidas */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={() => {
            setEditingEntry(null);
            setEntryModalType('income');
            setEntryModalOpen(true);
          }}
          style={{
            flex: '1 1 150px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '11px 14px',
            borderRadius: 14,
            border: 'none',
            backgroundColor: '#16A34A',
            color: '#FFFFFF',
            fontSize: 13.5,
            fontWeight: 800,
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(22,163,74,0.22)',
          }}>
          <IoAddCircleOutline size={18} />
          Ingreso del día
        </button>

        <button
          type="button"
          onClick={() => {
            setEditingEntry(null);
            setEntryModalType('expense');
            setEntryModalOpen(true);
          }}
          style={{
            flex: '1 1 150px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '11px 14px',
            borderRadius: 14,
            border: 'none',
            backgroundColor: Colors.primary,
            color: '#FFFFFF',
            fontSize: 13.5,
            fontWeight: 800,
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(234,88,12,0.22)',
          }}>
          <IoAddCircleOutline size={18} />
          Registrar gasto
        </button>

        <button
          type="button"
          onClick={() => setCategoriesModalOpen(true)}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            padding: '11px 14px',
            borderRadius: 14,
            border: `1.5px solid ${Colors.border}`,
            backgroundColor: '#FFFFFF',
            color: Colors.text,
            fontSize: 13,
            fontWeight: 700,
            cursor: 'pointer',
          }}>
          <IoSettingsOutline size={17} color={Colors.primary} />
          Categorías
        </button>
      </div>

      {/* Selector de período */}
      <Card style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <MagnetFilterBar
          options={[
            { key: 'today', label: 'Hoy' },
            { key: 'day', label: 'Fecha' },
            { key: 'month', label: 'Mes' },
            { key: 'range', label: 'Rango' },
          ]}
          selectedKey={periodMode}
          onSelect={k => setPeriodMode(k as PeriodMode)}
        />

        {periodMode === 'day' && (
          <input
            type="date"
            value={selectedDay}
            onChange={e => setSelectedDay(e.target.value)}
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              border: `1px solid ${Colors.border}`,
              fontSize: 13,
              backgroundColor: '#F8FAFC',
            }}
          />
        )}

        {periodMode === 'month' && (
          <input
            type="month"
            value={selectedMonth}
            onChange={e => setSelectedMonth(e.target.value)}
            style={{
              padding: '9px 12px',
              borderRadius: 10,
              border: `1px solid ${Colors.border}`,
              fontSize: 13,
              backgroundColor: '#F8FAFC',
            }}
          />
        )}

        {periodMode === 'range' && (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              type="date"
              value={rangeStart}
              onChange={e => setRangeStart(e.target.value)}
              style={{
                flex: 1,
                padding: '9px 10px',
                borderRadius: 10,
                border: `1px solid ${Colors.border}`,
                fontSize: 12.5,
                backgroundColor: '#F8FAFC',
              }}
            />
            <input
              type="date"
              value={rangeEnd}
              onChange={e => setRangeEnd(e.target.value)}
              style={{
                flex: 1,
                padding: '9px 10px',
                borderRadius: 10,
                border: `1px solid ${Colors.border}`,
                fontSize: 12.5,
                backgroundColor: '#F8FAFC',
              }}
            />
          </div>
        )}
      </Card>

      {/* Referencia de abonos confirmados de fiados */}
      {paymentsRef && (
        <div
          style={{
            padding: '10px 14px',
            borderRadius: 14,
            backgroundColor: '#EFF6FF',
            border: '1px solid #BFDBFE',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 12.5,
            color: '#1E40AF',
          }}>
          <IoInformationCircleOutline size={18} color="#2563EB" style={{ flexShrink: 0 }} />
          <div>
            <strong>Abonos de fiados en el período:</strong> {FormatMoney(paymentsRef.total)} (
            {paymentsRef.count} {paymentsRef.count === 1 ? 'abono' : 'abonos'} · Efectivo:{' '}
            {FormatMoney(paymentsRef.cashTotal)} · Transf.: {FormatMoney(paymentsRef.transferTotal)})
          </div>
        </div>
      )}

      {/* KPIs principales */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10 }}>
        <Card style={{ padding: 14, backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#15803D', fontSize: 12, fontWeight: 700 }}>
            <IoTrendingUpOutline size={16} />
            INGRESOS
          </div>
          <div style={{ fontSize: 20, fontWeight: 900, color: '#15803D', marginTop: 4 }}>
            {FormatMoney(summary.incomeTotal)}
          </div>
          <div style={{ fontSize: 11, color: '#166534', marginTop: 4 }}>
            Efec: {FormatMoney(summary.incomeCash)} · Transf: {FormatMoney(summary.incomeTransfer)}
          </div>
        </Card>

        <Card style={{ padding: 14, backgroundColor: '#FEF2F2', border: '1px solid #FECACA' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: Colors.destructive, fontSize: 12, fontWeight: 700 }}>
            <IoTrendingDownOutline size={16} />
            GASTOS
          </div>
          <div style={{ fontSize: 20, fontWeight: 900, color: Colors.destructive, marginTop: 4 }}>
            {FormatMoney(summary.expenseTotal)}
          </div>
          <div style={{ fontSize: 11, color: '#991B1B', marginTop: 4 }}>
            Efec: {FormatMoney(summary.expenseCash)} · Transf: {FormatMoney(summary.expenseTransfer)}
          </div>
        </Card>

        <Card
          style={{
            padding: 14,
            backgroundColor: summary.netBalance >= 0 ? '#FFF7ED' : '#FEF2F2',
            border: `1px solid ${summary.netBalance >= 0 ? '#FED7AA' : '#FECACA'}`,
          }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: Colors.text, fontSize: 12, fontWeight: 700 }}>
            <IoWalletOutline size={16} color={Colors.primary} />
            BALANCE NETO
          </div>
          <div
            style={{
              fontSize: 20,
              fontWeight: 900,
              color: summary.netBalance >= 0 ? '#15803D' : Colors.destructive,
              marginTop: 4,
            }}>
            {FormatMoney(summary.netBalance)}
          </div>
          <div style={{ fontSize: 11, color: Colors.textSecondary, marginTop: 4 }}>
            Ingresos menos gastos
          </div>
        </Card>
      </div>

      {/* Gastos por categoría */}
      {summary.categoryBreakdown.length > 0 && (
        <Card style={{ padding: 16 }}>
          <div style={{ fontSize: 14, fontWeight: 800, color: Colors.text, marginBottom: 10 }}>
            Gastos por categoría
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {summary.categoryBreakdown.map(cat => (
              <div key={cat.name}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>
                  <span style={{ color: Colors.text }}>{cat.name}</span>
                  <span style={{ color: Colors.destructive }}>
                    {FormatMoney(cat.total)} ({cat.pct}%)
                  </span>
                </div>
                <div style={{ height: 7, borderRadius: 4, backgroundColor: '#F1F5F9', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${Math.min(100, Math.max(4, cat.pct))}%`,
                      height: '100%',
                      backgroundColor: Colors.primary,
                      borderRadius: 4,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Listado de movimientos */}
      <Card style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 14, fontWeight: 800, color: Colors.text }}>
            Movimientos de caja ({filteredEntries.length})
          </span>
        </div>

        <MagnetFilterBar
          options={[
            { key: 'all', label: 'Todos' },
            { key: 'income', label: 'Ingresos' },
            { key: 'expense', label: 'Gastos' },
          ]}
          selectedKey={typeFilter}
          onSelect={k => setTypeFilter(k as any)}
        />

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '8px 12px',
            borderRadius: 10,
            border: `1px solid ${Colors.border}`,
            backgroundColor: '#F8FAFC',
          }}>
          <IoSearchOutline size={15} color={Colors.textMuted} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por categoría, nota o fecha..."
            style={{
              border: 'none',
              outline: 'none',
              backgroundColor: 'transparent',
              fontSize: 13,
              color: Colors.text,
              width: '100%',
            }}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              style={{ border: 'none', background: 'transparent', color: Colors.textMuted, cursor: 'pointer', display: 'flex', padding: 0 }}>
              <IoCloseCircle size={16} />
            </button>
          )}
        </div>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: 24, color: Colors.textSecondary, fontSize: 13 }}>
            Cargando movimientos…
          </div>
        ) : filteredEntries.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 28, color: Colors.textSecondary, fontSize: 13 }}>
            No hay ingresos o gastos registrados en este período.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {filteredEntries.map(item => {
              const isInc = item.entry_type === 'income';
              return (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: `1px solid ${Colors.border}`,
                    backgroundColor: '#FFFFFF',
                  }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <span
                        style={{
                          fontSize: 10.5,
                          fontWeight: 800,
                          padding: '2px 7px',
                          borderRadius: 6,
                          backgroundColor: isInc ? '#DCFCE7' : '#FEE2E2',
                          color: isInc ? '#15803D' : Colors.destructive,
                        }}>
                        {isInc ? 'INGRESO' : item.category_name || 'GASTO'}
                      </span>
                      <span style={{ fontSize: 11.5, fontWeight: 600, color: Colors.textSecondary }}>
                        {item.entry_date}
                      </span>
                    </div>
                    {item.notes && (
                      <div style={{ fontSize: 12.5, fontWeight: 600, color: Colors.text, marginTop: 4 }}>
                        {item.notes}
                      </div>
                    )}
                    <div style={{ fontSize: 11, color: Colors.textMuted, marginTop: 2 }}>
                      Efectivo: {FormatMoney(item.cash_amount)} · Transf.: {FormatMoney(item.transfer_amount)}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    <span
                      style={{
                        fontSize: 14.5,
                        fontWeight: 900,
                        color: isInc ? '#15803D' : Colors.destructive,
                      }}>
                      {isInc ? '+' : '-'}{FormatMoney(item.amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingEntry(item);
                        setEntryModalType(item.entry_type);
                        setEntryModalOpen(true);
                      }}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        border: 'none',
                        backgroundColor: '#F1F5F9',
                        color: Colors.textSecondary,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}>
                      <IoPencilOutline size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item)}
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 14,
                        border: 'none',
                        backgroundColor: '#FEE2E2',
                        color: Colors.destructive,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}>
                      <IoTrashOutline size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <CashflowEntryModal
        visible={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
        entryType={entryModalType}
        editingEntry={editingEntry}
        categories={categories}
        onOpenCategories={() => setCategoriesModalOpen(true)}
        onSaved={() => {
          refetchEntries();
          queryClient.invalidateQueries({ queryKey: ['finances-entries'] });
        }}
      />

      <ExpenseCategoriesModal
        visible={categoriesModalOpen}
        onClose={() => setCategoriesModalOpen(false)}
        categories={categories}
        onUpdated={() => {
          refetchCategories();
          queryClient.invalidateQueries({ queryKey: ['finances-categories'] });
        }}
      />
    </div>
  );
}
