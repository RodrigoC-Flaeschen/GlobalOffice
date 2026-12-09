import { useRef, useState } from "react";
import { Paperclip, X } from "lucide-react";

interface Props {
  file: File | null;
  onChange: (file: File | null) => void;
  maxSizeMB?: number;
  accept?: string;
}

export function FileDropZone({ file, onChange, maxSizeMB = 20, accept }: Props) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className={`relative rounded-xl border-2 border-dashed transition-all cursor-pointer
        ${isDragging
          ? "border-brand-500 bg-brand-50 dark:bg-brand-900/20"
          : "border-gray-300 dark:border-gray-600 hover:border-brand-400 hover:bg-gray-50 dark:hover:bg-gray-700/40"
        }`}
      onDragOver={e => { e.preventDefault(); setIsDragging(true); }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={e => {
        e.preventDefault();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        if (f) onChange(f);
      }}
      onClick={() => inputRef.current?.click()}
    >
      <input
        type="file"
        ref={inputRef}
        className="hidden"
        accept={accept}
        onChange={e => onChange(e.target.files?.[0] || null)}
      />
      <div className="flex flex-col items-center justify-center py-5 gap-1.5 select-none">
        <Paperclip size={20} className={isDragging ? "text-brand-500" : "text-gray-400"} />
        {file ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-brand-600 dark:text-brand-400 font-medium">{file.name}</span>
            <button
              type="button"
              onClick={e => { e.stopPropagation(); onChange(null); if (inputRef.current) inputRef.current.value = ""; }}
              className="text-red-400 hover:text-red-600"
            >
              <X size={14} />
            </button>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              <span className="text-brand-600 dark:text-brand-400 font-medium">Clique para selecionar</span> ou arraste o arquivo aqui
            </p>
            <p className="text-xs text-gray-400">Tamanho máximo: {maxSizeMB} MB</p>
          </>
        )}
      </div>
    </div>
  );
}
