import { useState, useEffect, useMemo } from 'react';
import {
  IoAdd,
  IoCheckmark,
  IoClose,
  IoCreateOutline,
  IoListOutline,
  IoSearch,
  IoTrashOutline,
} from 'react-icons/io5';
import { Colors, Radius } from '../../theme';
import { FormatMoney, parseMoney } from '../../utils/format';
import {
  createCustomConcept,
  deleteCustomConcept,
  fetchCustomConcepts,
  getProductEmoji,
  updateCustomConcept,
  type CustomConceptItem,
} from '../../services/customConcepts';

export type { CustomConceptItem };

interface CustomConceptListModalProps {
  visible: boolean;
  storeId?: string | null;
  initialConcept?: string;
  onClose: () => void;
  onApply: (description: string, totalAmount: number) => void;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function CustomConceptListModal({
  visible,
  storeId,
  initialConcept,
  onClose,
  onApply,
}: CustomConceptListModalProps) {
  const [items, setItems] = useState<CustomConceptItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<Record<string, boolean>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Formulario de agregar / editar
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    setErrorMsg(null);
    setSearchQuery('');
    fetchCustomConcepts(storeId || undefined)
      .then(list => {
        if (!active) return;
        setItems(list);
        const tokens = new Set(
          (initialConcept || '')
            .split(',')
            .map(s => normalizeText(s))
            .filter(Boolean),
        );
        const preselected: Record<string, boolean> = {};
        for (const item of list) {
          if (tokens.has(normalizeText(item.name))) {
            preselected[item.id] = true;
          }
        }
        setSelectedIds(preselected);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    setFormOpen(false);
    setEditingId(null);
    setItemName('');
    setItemPrice('');
    return () => {
      active = false;
    };
  }, [visible, storeId, initialConcept]);

  const openAddForm = (prefillName = '') => {
    setEditingId(null);
    setItemName(prefillName);
    setItemPrice('');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const openEditForm = (item: CustomConceptItem) => {
    setEditingId(item.id);
    setItemName(item.name);
    setItemPrice(item.price && item.price > 0 ? FormatMoney(String(item.price)) : '');
    setErrorMsg(null);
    setFormOpen(true);
  };

  const handleSaveItem = async () => {
    const cleanName = itemName.trim();
    if (!cleanName || saving) return;
    const numericPrice = parseMoney(itemPrice);
    const priceVal = numericPrice > 0 ? numericPrice : undefined;

    setSaving(true);
    setErrorMsg(null);
    try {
      if (editingId) {
        const updated = await updateCustomConcept(
          editingId,
          cleanName,
          priceVal,
          storeId || undefined,
        );
        setItems(prev => prev.map(it => (it.id === editingId ? updated : it)));
      } else {
        const created = await createCustomConcept(
          cleanName,
          priceVal,
          storeId || undefined,
        );
        setItems(prev => [...prev, created]);
        setSelectedIds(prev => ({ ...prev, [created.id]: true }));
      }
      setFormOpen(false);
      setEditingId(null);
      setItemName('');
      setItemPrice('');
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo guardar en tu cuenta de tienda.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (id: string) => {
    setErrorMsg(null);
    try {
      await deleteCustomConcept(id, storeId || undefined);
      setItems(prev => prev.filter(it => it.id !== id));
      setSelectedIds(prev => {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'No se pudo eliminar el ítem.');
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredItems = useMemo(() => {
    const q = normalizeText(searchQuery);
    if (!q) return items;
    return items.filter(it => normalizeText(it.name).includes(q));
  }, [items, searchQuery]);

  const similarMatches = useMemo(() => {
    if (!formOpen || editingId) return [];
    const q = normalizeText(itemName);
    if (!q) return [];
    return items
      .filter(it => {
        const n = normalizeText(it.name);
        return n.includes(q) || q.includes(n);
      })
      .slice(0, 4);
  }, [formOpen, editingId, itemName, items]);

  const exactDuplicate = useMemo(() => {
    if (!formOpen || editingId) return null;
    const q = normalizeText(itemName);
    if (!q) return null;
    return items.find(it => normalizeText(it.name) === q) || null;
  }, [formOpen, editingId, itemName, items]);

  const selectedItems = useMemo(
    () => items.filter(it => selectedIds[it.id]),
    [items, selectedIds],
  );

  const selectedSum = useMemo(
    () => selectedItems.reduce((sum, it) => sum + (Number(it.price) || 0), 0),
    [selectedItems],
  );

  if (!visible) return null;

  return (
    <div
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.6)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 13000,
        padding: '24px 16px',
      }}>
      <div
        style={{
          width: '100%',
          maxWidth: 440,
          maxHeight: '85vh',
          backgroundColor: '#FFFFFF',
          borderRadius: 22,
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)',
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IoListOutline size={20} color={Colors.primary} />
            <span style={{ fontSize: 16, fontWeight: 800, color: Colors.text }}>
              Lista personalizada
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {!formOpen && (
              <button
                type="button"
                onClick={() => openAddForm()}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '6px 10px',
                  borderRadius: 10,
                  border: 'none',
                  backgroundColor: Colors.primaryLight,
                  color: Colors.primaryDark,
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}>
                <IoAdd size={16} />
                Agregar nuevo
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: Colors.textMuted,
                cursor: 'pointer',
                padding: 4,
                display: 'flex',
              }}>
              <IoClose size={22} />
            </button>
          </div>
        </div>

        {/* Formulario agregar / editar */}
        {formOpen && (
          <div
            style={{
              padding: 16,
              backgroundColor: '#FFF7ED',
              borderBottom: `1px solid ${Colors.primaryMid}`,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
            }}>
            <div style={{ fontSize: 13, fontWeight: 800, color: Colors.primaryDark }}>
              {editingId ? 'Editar ítem' : 'Nuevo ítem personalizado'}
            </div>
            <input
              type="text"
              value={itemName}
              onChange={e => setItemName(e.target.value)}
              placeholder="Nombre del producto o ítem *"
              style={{
                height: 40,
                borderRadius: 10,
                border: `1.5px solid ${exactDuplicate ? '#EF4444' : Colors.border}`,
                padding: '0 12px',
                fontSize: 13.5,
                outline: 'none',
              }}
            />
            {similarMatches.length > 0 && (
              <div
                style={{
                  backgroundColor: exactDuplicate ? '#FEF2F2' : '#FFFFFF',
                  border: `1px solid ${exactDuplicate ? '#FECACA' : Colors.primaryMid}`,
                  borderRadius: 10,
                  padding: '8px 10px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}>
                <div
                  style={{
                    fontSize: 11.5,
                    fontWeight: 700,
                    color: exactDuplicate ? '#B91C1C' : Colors.primaryDark,
                  }}>
                  {exactDuplicate
                    ? 'Ya existe un ítem con este nombre (edítalo para evitar duplicados):'
                    : 'Coincidencias ya registradas:'}
                </div>
                {similarMatches.map(match => (
                  <div
                    key={match.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '4px 6px',
                      borderRadius: 8,
                      backgroundColor: '#F8FAFC',
                    }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: Colors.text,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}>
                        {match.name}
                      </div>
                      <div style={{ fontSize: 11, color: Colors.textSecondary }}>
                        {match.price && match.price > 0
                          ? FormatMoney(Math.round(match.price))
                          : 'Sin valor fijo'}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedIds(prev => ({ ...prev, [match.id]: true }));
                          setFormOpen(false);
                          setEditingId(null);
                          setItemName('');
                          setItemPrice('');
                          setSearchQuery('');
                        }}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                          padding: '4px 8px',
                          borderRadius: 8,
                          border: 'none',
                          backgroundColor: Colors.primary,
                          color: '#FFFFFF',
                          fontSize: 11.5,
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}>
                        <IoAdd size={13} />
                        Agregar
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(match)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          padding: '4px 8px',
                          borderRadius: 8,
                          border: `1px solid ${Colors.primaryMid}`,
                          backgroundColor: Colors.primaryLight,
                          color: Colors.primaryDark,
                          fontSize: 11.5,
                          fontWeight: 800,
                          cursor: 'pointer',
                        }}>
                        <IoCreateOutline size={13} />
                        Editar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <input
              type="tel"
              inputMode="numeric"
              value={itemPrice}
              onChange={e => setItemPrice(FormatMoney(e.target.value))}
              placeholder="Valor opcional (ej. 5.000)"
              style={{
                height: 40,
                borderRadius: 10,
                border: `1.5px solid ${Colors.border}`,
                padding: '0 12px',
                fontSize: 13.5,
                outline: 'none',
              }}
            />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                style={{
                  padding: '7px 14px',
                  borderRadius: 10,
                  border: `1px solid ${Colors.border}`,
                  backgroundColor: '#FFFFFF',
                  color: Colors.textSecondary,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}>
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleSaveItem}
                disabled={!itemName.trim() || saving || Boolean(exactDuplicate)}
                style={{
                  padding: '7px 14px',
                  borderRadius: 10,
                  border: 'none',
                  backgroundColor: Colors.primary,
                  color: '#FFFFFF',
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: itemName.trim() && !saving && !exactDuplicate ? 'pointer' : 'not-allowed',
                  opacity: itemName.trim() && !saving && !exactDuplicate ? 1 : 0.5,
                }}>
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </div>
        )}

        {errorMsg && (
          <div
            style={{
              margin: '10px 16px 0',
              padding: '8px 12px',
              borderRadius: 10,
              backgroundColor: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#B91C1C',
              fontSize: 12,
              fontWeight: 600,
            }}>
            {errorMsg}
          </div>
        )}

        {/* Buscador de ítems (oculto mientras se crea/edita) */}
        {!formOpen && items.length > 0 && (
          <div
            style={{
              padding: '10px 14px 4px',
              display: 'flex',
              alignItems: 'center',
            }}>
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                height: 38,
                padding: '0 12px',
                borderRadius: 10,
                border: `1.5px solid ${Colors.border}`,
                backgroundColor: '#F8FAFC',
              }}>
              <IoSearch size={16} color={Colors.textMuted} />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Buscar ítem en tu lista..."
                style={{
                  flex: 1,
                  border: 'none',
                  background: 'transparent',
                  fontSize: 13,
                  color: Colors.text,
                  outline: 'none',
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  style={{
                    background: 'none',
                    border: 'none',
                    color: Colors.textMuted,
                    cursor: 'pointer',
                    padding: 2,
                    display: 'flex',
                  }}>
                  <IoClose size={16} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Lista de ítems y footer (ocultos mientras se crea/edita) */}
        {!formOpen && (
          <>
            <div
              style={{
                flex: 1,
                overflowY: 'auto',
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 8,
              }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '28px 12px', color: Colors.textSecondary, fontSize: 13 }}>
              Cargando lista de tu tienda...
            </div>
          ) : items.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 12px', color: Colors.textSecondary }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: Colors.text }}>
                Aún no tienes ítems guardados
              </div>
              <div style={{ fontSize: 12.5, marginTop: 4 }}>
                Toca "Agregar nuevo" para guardar tus productos frecuentes (con valor opcional).
              </div>
            </div>
          ) : filteredItems.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '24px 12px', color: Colors.textSecondary }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: Colors.text }}>
                No hay coincidencias para "{searchQuery.trim()}"
              </div>
              <button
                type="button"
                onClick={() => openAddForm(searchQuery.trim())}
                style={{
                  marginTop: 10,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '6px 12px',
                  borderRadius: 10,
                  border: 'none',
                  backgroundColor: Colors.primaryLight,
                  color: Colors.primaryDark,
                  fontSize: 12.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}>
                <IoAdd size={15} />
                Crear "{searchQuery.trim()}"
              </button>
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                gap: 8,
              }}>
              {filteredItems.map(item => {
                const checked = Boolean(selectedIds[item.id]);
                return (
                  <div
                    key={item.id}
                    onClick={() => toggleSelect(item.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '8px 6px 10px',
                      borderRadius: Radius.md || 12,
                      border: `1.5px solid ${checked ? Colors.primary : Colors.border}`,
                      backgroundColor: checked ? '#FFF7ED' : '#FFFFFF',
                      cursor: 'pointer',
                      textAlign: 'center',
                      position: 'relative',
                    }}>
                    {/* Top row: check + edit/delete */}
                    <div
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 6,
                      }}>
                      <div
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 9,
                          border: `1.5px solid ${checked ? Colors.primary : Colors.border}`,
                          backgroundColor: checked ? Colors.primary : '#FFFFFF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                        {checked && <IoCheckmark size={11} color="#FFFFFF" />}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            openEditForm(item);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: Colors.textSecondary,
                            cursor: 'pointer',
                            padding: 2,
                            display: 'flex',
                          }}
                          title="Editar">
                          <IoCreateOutline size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleDeleteItem(item.id);
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#EF4444',
                            cursor: 'pointer',
                            padding: 2,
                            display: 'flex',
                          }}
                          title="Eliminar">
                          <IoTrashOutline size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Icono central por similitud de producto */}
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 12,
                        backgroundColor: checked ? '#FFE4CC' : Colors.primaryLight,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        marginBottom: 6,
                        fontSize: 21,
                        lineHeight: 1,
                      }}>
                      {getProductEmoji(item.name)}
                    </div>

                    {/* Nombre y valor */}
                    <div style={{ width: '100%', minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 12,
                          fontWeight: 700,
                          color: Colors.text,
                          lineHeight: 1.25,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                          wordBreak: 'break-word',
                        }}>
                        {item.name}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: item.price && item.price > 0 ? 800 : 500,
                          color: item.price && item.price > 0 ? Colors.primaryDark : Colors.textMuted,
                          marginTop: 3,
                        }}>
                        {item.price && item.price > 0 ? FormatMoney(Math.round(item.price)) : 'Sin valor'}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 16px',
            borderTop: `1px solid ${Colors.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            backgroundColor: '#F8FAFC',
          }}>
          <div>
            <div style={{ fontSize: 12, color: Colors.textSecondary, fontWeight: 600 }}>
              {selectedItems.length} seleccionado{selectedItems.length === 1 ? '' : 's'}
            </div>
            {selectedSum > 0 && (
              <div style={{ fontSize: 14, fontWeight: 800, color: Colors.primaryDark }}>
                Suma: {FormatMoney(Math.round(selectedSum))}
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={selectedItems.length === 0}
            onClick={() => {
              const desc = selectedItems.map(i => i.name).join(', ');
              onApply(desc, selectedSum);
              onClose();
            }}
            style={{
              padding: '10px 18px',
              borderRadius: 12,
              border: 'none',
              backgroundColor: Colors.primary,
              color: '#FFFFFF',
              fontSize: 13.5,
              fontWeight: 800,
              cursor: 'pointer',
              opacity: selectedItems.length > 0 ? 1 : 0.45,
            }}>
            Aplicar selección
          </button>
        </div>
          </>
        )}
      </div>
    </div>
  );
}
