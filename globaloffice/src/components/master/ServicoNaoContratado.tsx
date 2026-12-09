/*
 * ServicoNaoContratado — componente de aviso para serviços não contratados
 * Exibe mensagem de contato com o departamento comercial da Qualidata
 */

import React from "react";
import { AlertTriangle, MessageCircle } from "lucide-react";

interface Props {
  titulo?: string;
}

export const ServicoNaoContratado: React.FC<Props> = ({ titulo }) => {
  return (
    <div>
      {titulo && (
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white">{titulo}</h1>
        </div>
      )}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-10 flex flex-col items-center justify-center text-center max-w-lg mx-auto mt-8">
        <div className="w-16 h-16 bg-yellow-100 dark:bg-yellow-900/20 rounded-2xl flex items-center justify-center mb-5">
          <AlertTriangle size={32} className="text-yellow-500" />
        </div>
        <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-3">
          Serviço não disponível
        </h2>
        <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed mb-6">
          Esse serviço não está disponível. Por favor, entre em contato com o departamento
          comercial da Qualidata pelo telefone{" "}
          <span className="font-semibold text-gray-700 dark:text-gray-300">(61) 98502-2112</span>{" "}
          ou envie uma mensagem pelo WhatsApp para verificar as condições de contratação!
        </p>
        <a
          href="https://wa.me/556198502-2112"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-6 py-3 bg-green-600 hover:bg-green-700 text-white rounded-xl transition text-sm font-medium"
        >
          <MessageCircle size={18} />
          Falar no WhatsApp
        </a>
      </div>
    </div>
  );
};

export default ServicoNaoContratado;
