import React from 'react';

interface AmountInputProps {
  value: string;
  onChange: (rawNumericString: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  id?: string;
}

function formatDigitsWithCommas(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  return Number(digits).toLocaleString('en-US');
}

export const AmountInput: React.FC<AmountInputProps> = ({
  value,
  onChange,
  placeholder,
  required,
  className = 'w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-blue-500 focus:outline-none tabular-nums',
  id,
}) => {
  const displayValue = formatDigitsWithCommas(value);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitsOnly = e.target.value.replace(/\D/g, '');
    onChange(digitsOnly);
  };

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      required={required}
      value={displayValue}
      onChange={handleChange}
      placeholder={placeholder}
      className={className}
    />
  );
};
