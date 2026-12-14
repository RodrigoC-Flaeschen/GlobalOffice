import { InputHTMLAttributes } from 'react';
import { inputCls } from '../../styles/form';
import { X } from 'lucide-react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'>;

/**
 * Campo de data com abertura de calendário ao clicar e botão × para limpar.
 * Largura padrão w-28 (proporcional a "dd/mm/aaaa").
 * Usar este componente em todo campo de data do sistema.
 */
export function DateInput({ className, onClick, value, onChange, disabled, readOnly, style, ...props }: Props) {
  const rawCls = className ?? inputCls;
  const hasFlex1 = rawCls.includes('flex-1');
  const wrapperCls = hasFlex1 ? 'relative flex-1' : 'relative inline-block';
  const fieldCls = rawCls.replace('w-full', 'w-28').replace('flex-1', '').trim();

  const handleClear = () => {
    if (onChange) {
      onChange({ target: { value: '' } } as React.ChangeEvent<HTMLInputElement>);
    }
  };

  return (
    <div className={wrapperCls}>
      <input
        type="date"
        className={fieldCls}
        value={value}
        onChange={onChange}
        disabled={disabled}
        readOnly={readOnly}
        style={style}
        onClick={(e) => {
          if (!disabled && !readOnly) {
            (e.currentTarget as HTMLInputElement).showPicker?.();
          }
          onClick?.(e);
        }}
        {...props}
      />
      {value && !disabled && !readOnly && onChange && (
        <button aria-label="Remover"
          type="button"
          tabIndex={-1}
          onClick={handleClear}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
        >
          <X size={11} />
        </button>
      )}
    </div>
  );
}
