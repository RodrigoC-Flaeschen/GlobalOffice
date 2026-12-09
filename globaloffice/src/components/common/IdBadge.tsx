import React from 'react';

interface IdBadgeProps {
  id: string | number;
}

const isUuid = (id: string | number) =>
  typeof id === 'string' && id.length === 36 && id.includes('-');

export const IdBadge: React.FC<IdBadgeProps> = ({ id }) => {
  const str = String(id);
  const display = isUuid(id) ? str.slice(0, 8) : str;
  return (
    <span
      title={str}
      className="text-xs font-mono text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-1.5 py-0.5 rounded tracking-wide cursor-default select-none whitespace-nowrap"
    >
      {display}
    </span>
  );
};
