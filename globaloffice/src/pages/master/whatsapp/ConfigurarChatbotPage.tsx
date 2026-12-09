/*
 * ConfigurarChatbotPage — configuração de chatbot
 * Rota: /whatsapp/chatbot
 * Exibe aviso de serviço não contratado
 */

import React from "react";
import { ServicoNaoContratado } from "../../../components/master/ServicoNaoContratado";

const ConfigurarChatbotPage: React.FC = () => (
  <ServicoNaoContratado titulo="Configuração de Chatbot" />
);

export default ConfigurarChatbotPage;
