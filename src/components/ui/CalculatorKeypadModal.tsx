import { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { IoBackspaceOutline, IoClose, IoCalculatorOutline } from 'react-icons/io5';
import { Colors, Radius } from '../../theme';
import { FormatMoney } from '../../utils/format';

interface CalculatorKeypadModalProps {
  visible: boolean;
  initialAmount?: number;
  onClose: () => void;
  onApply: (amount: number) => void;
}

const OPS = new Set(['+', '-', '×', '÷']);

function evaluateExpression(expr: string): number {
  const cleaned = expr.replace(/×/g, '*').replace(/÷/g, '/').trim();
  if (!cleaned) return 0;

  // Tokenize numbers and operators
  const tokens: string[] = [];
  let numBuf = '';
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      numBuf += ch;
    } else if (ch === '+' || ch === '-' || ch === '*' || ch === '/') {
      if (numBuf) {
        tokens.push(numBuf);
        numBuf = '';
      }
      if (tokens.length > 0 && !['+', '-', '*', '/'].includes(tokens[tokens.length - 1])) {
        tokens.push(ch);
      }
    }
  }
  if (numBuf) tokens.push(numBuf);

  // Drop trailing operator if user hasn't finished typing second operand
  while (tokens.length > 0 && ['+', '-', '*', '/'].includes(tokens[tokens.length - 1])) {
    tokens.pop();
  }
  if (tokens.length === 0) return 0;

  // Pass 1: * and /
  const pass1: (number | string)[] = [];
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i];
    if (t === '*' || t === '/') {
      const prev = Number(pass1.pop() ?? 0);
      const next = Number(tokens[i + 1] ?? 0);
      if (t === '*') {
        pass1.push(prev * next);
      } else {
        pass1.push(next === 0 ? 0 : prev / next);
      }
      i += 2;
    } else if (t === '+' || t === '-') {
      pass1.push(t);
      i += 1;
    } else {
      pass1.push(Number(t) || 0);
      i += 1;
    }
  }

  // Pass 2: + and -
  let total = Number(pass1[0] ?? 0);
  for (let j = 1; j < pass1.length; j += 2) {
    const op = pass1[j];
    const val = Number(pass1[j + 1] ?? 0);
    if (op === '+') total += val;
    else if (op === '-') total -= val;
  }

  if (!Number.isFinite(total) || total < 0) return 0;
  return Math.round(total);
}

const KEYS: string[][] = [
  ['1', '2', '3', '÷'],
  ['4', '5', '6', '×'],
  ['7', '8', '9', '-'],
  ['.', '0', 'BACKSPACE', '+'],
];

export function CalculatorKeypadModal({
  visible,
  initialAmount = 0,
  onClose,
  onApply,
}: CalculatorKeypadModalProps) {
  const [expr, setExpr] = useState('');

  useEffect(() => {
    if (visible) {
      setExpr(initialAmount > 0 ? String(Math.round(initialAmount)) : '');
    }
  }, [visible, initialAmount]);

  const result = useMemo(() => evaluateExpression(expr), [expr]);

  if (!visible) return null;

  const handlePress = (key: string) => {
    if (key === 'BACKSPACE') {
      setExpr(prev => prev.slice(0, -1));
      return;
    }
    if (OPS.has(key)) {
      setExpr(prev => {
        if (!prev) return '';
        const last = prev[prev.length - 1];
        if (OPS.has(last)) {
          return prev.slice(0, -1) + key;
        }
        if (last === '.') return prev.slice(0, -1) + key;
        return prev + key;
      });
      return;
    }
    if (key === '.') {
      setExpr(prev => {
        const parts = prev.split(/[+\-×÷]/);
        const currentNum = parts[parts.length - 1] || '';
        if (currentNum.includes('.')) return prev;
        return currentNum === '' ? prev + '0.' : prev + '.';
      });
      return;
    }
    setExpr(prev => (prev === '0' ? key : prev + key));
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
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        zIndex: 100050,
        padding: '16px 12px',
      }}>
      <div
        style={{
          width: '100%',
          maxWidth: 420,
          backgroundColor: '#14171D',
          borderRadius: 24,
          padding: 18,
          color: '#FFFFFF',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <IoCalculatorOutline size={20} color={Colors.primary} />
            <span style={{ fontSize: 16, fontWeight: 800 }}>Calculadora de monto</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              type="button"
              onClick={() => setExpr('')}
              style={{
                background: '#232833',
                border: 'none',
                borderRadius: 8,
                padding: '5px 10px',
                color: '#CBD5E1',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}>
              Limpiar
            </button>
            <button
              type="button"
              onClick={onClose}
              style={{
                background: 'none',
                border: 'none',
                color: '#94A3B8',
                cursor: 'pointer',
                padding: 4,
                display: 'flex',
              }}>
              <IoClose size={22} />
            </button>
          </div>
        </div>

        {/* Display */}
        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            gap: 12,
            padding: '10px 6px',
            borderBottom: '1px solid #262B36',
          }}>
          <div
            style={{
              fontSize: 16,
              color: '#94A3B8',
              fontWeight: 600,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              minHeight: 24,
            }}>
            {expr || '0'}
          </div>
          <div style={{ fontSize: 30, fontWeight: 900, color: '#FFFFFF', flexShrink: 0 }}>
            {FormatMoney(Math.round(result))}
          </div>
        </div>

        {/* Teclado */}
        <div
          style={{
            backgroundColor: '#1E222B',
            borderRadius: Radius.xl || 18,
            padding: 10,
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            gap: 8,
          }}>
          {KEYS.flat().map(key => {
            const isOp = OPS.has(key);
            return (
              <button
                key={key}
                type="button"
                onClick={() => handlePress(key)}
                style={{
                  height: 52,
                  borderRadius: 14,
                  border: 'none',
                  backgroundColor: isOp ? '#2B313E' : '#252A35',
                  color: isOp ? Colors.primary : '#FFFFFF',
                  fontSize: 22,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                {key === 'BACKSPACE' ? <IoBackspaceOutline size={22} /> : key}
              </button>
            );
          })}
        </div>

        {/* Botón aplicar */}
        <button
          type="button"
          onClick={() => {
            onApply(result);
            onClose();
          }}
          style={{
            height: 48,
            borderRadius: 14,
            border: 'none',
            backgroundColor: Colors.primary,
            color: '#FFFFFF',
            fontSize: 15,
            fontWeight: 800,
            cursor: 'pointer',
          }}>
          Aplicar {FormatMoney(Math.round(result))}
        </button>
      </div>
    </div>,
    document.body,
  );
}
