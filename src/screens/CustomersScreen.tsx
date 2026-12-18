import { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { resetScroll } from '../components/ui/ScrollToTop';
import {
  IoSearchOutline,
  IoCloseCircle,
  IoPeopleOutline,
  IoCall,
  IoChevronForward,
  IoAddCircle,
} from 'react-icons/io5';
import { Card } from '../components/ui/Card';
import { Header } from '../components/ui/Header';
import { Input } from '../components/ui/Input';
import { SyncBadge } from '../components/ui/Badge';
import { MagnetFilterBar } from '../components/ui/MagnetFilterBar';
import { fetchCustomers } from '../services/customers';
import { DynamicBrandCurves } from '../components/ui/DynamicBrandCurves';
import { Colors, formatCOP } from '../theme';
import { CreateCustomerModal } from '../components/CreateCustomerModal';
import { MagnetTabBar } from '../components/ui/MagnetTabBar';

export function CustomersScreen() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'owing' | 'clear'>('all');
  const [modal, setModal] = useState(false);

  useEffect(() => {
    const handleOpen = () => setModal(true);
    window.addEventListener('tenderito-open-create-customer', handleOpen);
    return () => window.removeEventListener('tenderito-open-create-customer', handleOpen);
  }, []);

  const { data, refetch, isLoading } = useQuery({
    queryKey: ['customers'],
    queryFn: () => fetchCustomers(),
    placeholderData: keepPreviousData,
  });

  const visibleCustomers = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('es-CO');
    return (data ?? []).filter(customer => {
      const matchesSearch =
        !query ||
        customer.name.toLocaleLowerCase('es-CO').includes(query) ||
        (customer.alias ?? '').toLocaleLowerCase('es-CO').includes(query) ||
        (customer.document_number ?? '').includes(query) ||
        (customer.phone ?? '').includes(query);
      const hasBalance = Number(customer.current_balance) > 0;
      return (
        matchesSearch &&
        (balanceFilter === 'all' ||
          (balanceFilter === 'owing' ? hasBalance : !hasBalance))
      );
    });
  }, [data, search, balanceFilter]);

  useLayoutEffect(() => {
    resetScroll();
  }, []);

  return (
    <div
      style={{
        minHeight: '100vh',
        backgroundColor: Colors.background,
        position: 'relative',
        paddingBottom: 'calc(140px + env(safe-area-inset-bottom, 0px))',
        overflowX: 'clip',
      }}>
      <DynamicBrandCurves position="bottom-right" />

      <Header title="Clientes" subtitle="Busca y gestiona tus fiados" />

      {/* Buscador */}
      <div style={{ padding: '4px 20px 8px', position: 'relative', zIndex: 1 }}>
        <div style={{ position: 'relative' }}>
          <Input
            placeholder="Buscar nombre o teléfono"
            value={search}
            onChange={e => setSearch(e.target.value)}
            leadingIcon="search"
            pill
            style={search ? { paddingRight: 38 } : undefined}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Limpiar búsqueda"
              style={{
                position: 'absolute',
                right: 12,
                top: '50%',
                transform: 'translateY(-50%)',
                border: 'none',
                background: 'transparent',
                color: Colors.textMuted,
                cursor: 'pointer',
                padding: 4,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              <IoCloseCircle size={19} />
            </button>
          )}
        </div>
      </div>

      {/* Barra de Filtros */}
      <div style={{ padding: '0 20px 14px', position: 'relative', zIndex: 1 }}>
        <MagnetFilterBar
          options={[
            { key: 'all', label: `Todos (${data?.length ?? 0})` },
            {
              key: 'owing',
              label: `Con deuda (${(data ?? []).filter(c => Number(c.current_balance) > 0).length})`,
            },
            {
              key: 'clear',
              label: `Al día (${(data ?? []).filter(c => Number(c.current_balance) === 0).length})`,
            },
          ]}
          selectedKey={balanceFilter}
          onSelect={key => setBalanceFilter(key as any)}
        />
      </div>

      {/* Listado de clientes */}
      <div
        style={{
          padding: '0 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
          position: 'relative',
          zIndex: 1,
        }}>
        {visibleCustomers.length === 0 && !isLoading ? (
          <Card style={{ textAlign: 'center', padding: '36px 20px' }}>
            <div style={{ color: Colors.textMuted, marginBottom: 12 }}>
              {search ? <IoSearchOutline size={38} /> : <IoPeopleOutline size={38} />}
            </div>
            <h3 style={{ fontSize: 16, fontWeight: 800, color: Colors.text, marginBottom: 6 }}>
              {search
                ? 'Sin coincidencias'
                : balanceFilter === 'owing'
                  ? 'Sin clientes con deuda'
                  : balanceFilter === 'clear'
                    ? 'Sin clientes al día'
                    : 'Sin clientes registrados'}
            </h3>
            <p style={{ fontSize: 13, color: Colors.textSecondary, margin: 0, lineHeight: 1.4 }}>
              {search
                ? 'No encontramos clientes con esa búsqueda. Revisa el nombre o escribe la cédula.'
                : balanceFilter === 'owing'
                  ? 'Ninguno de tus clientes tiene saldo pendiente en este momento.'
                  : balanceFilter === 'clear'
                    ? 'Todos tus clientes tienen saldo pendiente en este momento.'
                    : 'Toca el botón "+ Nuevo cliente" abajo para registrar tu primer cliente.'}
            </p>
          </Card>
        ) : (
          visibleCustomers.map(item => {
            const balance = Number(item.current_balance || 0);
            const isOwing = balance > 0;

            return (
              <Card
                key={item.id}
                onClick={() => {
                  resetScroll();
                  navigate(`/customers/${item.id}`);
                }}
                style={{
                  padding: 16,
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 12,
                  }}>
                  {/* Avatar */}
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 22,
                      backgroundColor: isOwing ? Colors.primaryLight : Colors.successAlt,
                      color: isOwing ? Colors.primary : Colors.success,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 18,
                      fontWeight: 800,
                      flexShrink: 0,
                    }}>
                    {(item.alias || item.name).charAt(0).toUpperCase()}
                  </div>

                  {/* Info cliente */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span
                        style={{
                          fontSize: 16,
                          fontWeight: 700,
                          color: Colors.text,
                          wordBreak: 'break-word',
                          lineHeight: 1.25,
                        }}>
                        {item.alias || item.name}
                      </span>
                      <SyncBadge estadoServidor={item.estadoServidor} />
                    </div>

                    {item.alias && (
                      <div style={{ fontSize: 12, color: Colors.textSecondary }}>
                        {item.name}
                      </div>
                    )}

                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 2 }}>
                      <IoCall size={12} color={Colors.textSecondary} />
                      <span style={{ fontSize: 12, color: Colors.textSecondary }}>
                        {item.phone || 'Sin teléfono'}
                      </span>
                    </div>
                  </div>

                  {/* Saldo / Estado */}
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div
                      style={{
                        fontSize: 10,
                        fontWeight: 800,
                        letterSpacing: 0.8,
                        color: isOwing ? Colors.destructive : Colors.success,
                      }}>
                      {isOwing ? 'TE DEBE' : 'AL DÍA'}
                    </div>
                    <div
                      style={{
                        fontSize: 16,
                        fontWeight: 800,
                        color: isOwing ? Colors.text : Colors.success,
                      }}>
                      {formatCOP(balance)}
                    </div>
                  </div>
                </div>

                {/* Footer de la tarjeta */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: 8,
                    borderTop: `1px solid ${Colors.border}`,
                  }}>
                  <span style={{ fontSize: 12, color: Colors.primary, fontWeight: 700 }}>
                    Ver libreta de cuentas
                  </span>
                  <IoChevronForward size={16} color={Colors.primary} />
                </div>
              </Card>
            );
          })
        )}
      </div>

      <CreateCustomerModal
        visible={modal}
        onClose={() => setModal(false)}
        existingCustomers={data}
        onCustomerCreated={() => {
          setModal(false);
          refetch();
        }}
      />
    </div>
  );
}
