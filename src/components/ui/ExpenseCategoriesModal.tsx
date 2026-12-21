import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  IoClose,
  IoPricetagOutline,
  IoAddCircleOutline,
  IoTrashOutline,
  IoPencilOutline,
} from 'react-icons/io5';
import { Colors } from '../../theme';
import { showAlert } from './AlertModal';
import {
  createExpenseCategory,
  updateExpenseCategory,
  deleteExpenseCategory,
} from '../../services/finances';
import type { ExpenseCategory } from '../../types';

export interface ExpenseCategoriesModalProps {
  visible: boolean;
  onClose: () => void;
  categories: ExpenseCategory[];
  onUpdated: () => void;
}

export function ExpenseCategoriesModal({
  visible,
  onClose,
  categories,
  onUpdated,
}: ExpenseCategoriesModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setEditingId(null);
      setName('');
      setSaving(false);
    }
  }, [visible]);

  if (!visible) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showAlert('Campo requerido', 'Ingresa el nombre de la categoría de gasto.');
      return;
    }
    setSaving(true);
    const res = editingId
      ? await updateExpenseCategory(editingId, name, null)
      : await createExpenseCategory(name, null);
    setSaving(false);

    if (!res.success) {
      showAlert('Error', res.error || 'No se pudo guardar la categoría.');
      return;
    }

    setEditingId(null);
    setName('');
    onUpdated();
  };

  const handleDelete = (cat: ExpenseCategory) => {
    showAlert({
      title: 'Eliminar categoría',
      message: `¿Seguro que deseas quitar "${cat.name}" de tus categorías de gasto? Los gastos ya registrados se conservarán.`,
      type: 'warning',
      buttons: [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteExpenseCategory(cat.id);
            if (res.success) {
              if (editingId === cat.id) {
                setEditingId(null);
                setName('');
              }
              onUpdated();
            } else {
              showAlert('Error', res.error || 'No se pudo eliminar.');
            }
          },
        },
      ],
    });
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
        zIndex: 100020,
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 18,
                backgroundColor: Colors.primaryLight,
                color: Colors.primary,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <IoPricetagOutline size={19} />
            </div>
            <div>
              <div style={{ fontSize: 15.5, fontWeight: 800, color: Colors.text }}>
                Categorías de gastos
              </div>
              <div style={{ fontSize: 12, color: Colors.textSecondary }}>
                Parametriza los conceptos de gasto de tu tienda
              </div>
            </div>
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

        <form
          onSubmit={handleSave}
          style={{
            padding: 16,
            borderBottom: `1px solid ${Colors.border}`,
            backgroundColor: '#FFF7ED',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}>
          <div style={{ fontSize: 12.5, fontWeight: 800, color: Colors.primary }}>
            {editingId ? 'Editar categoría de gasto' : 'Nueva categoría de gasto'}
          </div>
          <div>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Ej: Surtido, Arriendo, Luz..."
              disabled={saving}
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '9px 12px',
                borderRadius: 10,
                border: `1px solid ${Colors.border}`,
                fontSize: 13,
                backgroundColor: '#FFFFFF',
                outline: 'none',
              }}
            />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setName('');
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
            )}
            <button
              type="submit"
              disabled={saving}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                border: 'none',
                backgroundColor: Colors.primary,
                color: '#FFFFFF',
                borderRadius: 10,
                padding: '8px 14px',
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}>
              <IoAddCircleOutline size={16} />
              {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Agregar categoría'}
            </button>
          </div>
        </form>

        <div style={{ padding: 16, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {categories.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 24, color: Colors.textSecondary, fontSize: 13 }}>
              Aún no tienes categorías registradas.
            </div>
          ) : (
            categories.map(cat => (
              <div
                key={cat.id}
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
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: Colors.text }}>
                    {cat.name}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(cat.id);
                      setName(cat.name);
                    }}
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      border: 'none',
                      backgroundColor: '#E0F2FE',
                      color: '#0284C7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                    }}>
                    <IoPencilOutline size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(cat)}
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
                    }}>
                    <IoTrashOutline size={15} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
