/*
 * ConfigPontoPage — Controle de Ponto > Configurações.
 * Local do escritório (GPS) com o raio permitido e o que fazer com a batida feita fora
 * da grade ou longe do escritório. Rota: /administrativo/ponto/configuracoes.
 */
import { useCallback, useEffect, useState } from "react";
import { LocateFixed } from "lucide-react";
import { checkLabelCls, inputCls, labelCls, radioCls, sectionTitleCls } from "../../../styles/form";
import { api, getErrorMessage } from "../../../services/api";
import { useToast } from "../../../hooks/useToast";
import { usePermission } from "../../../hooks/usePermission";
import { Toast } from "../../../components/common/Toast";
import { Botao } from "../../../components/ui/Botao";
import { EsqueletoFormulario } from "../../../components/ui/Esqueleto";
import { ErroCarregamento } from "../../../components/ui/ErroCarregamento";
import { corpo } from "./comum";

type Regra = "permite" | "bloqueia" | "autorizacao";

interface Config {
  latitude: number | null;
  longitude: number | null;
  raioMetros: number;
  regraFora: Regra;
}

const REGRAS: { valor: Regra; rotulo: string; ajuda: string }[] = [
  { valor: "permite", rotulo: "Registrar normalmente", ajuda: "A batida vale e fica marcada com o motivo." },
  { valor: "autorizacao", rotulo: "Registrar e pedir autorização do gestor", ajuda: "A batida só conta na folha depois de autorizada em Ajustes e Abonos." },
  { valor: "bloqueia", rotulo: "Não deixar registrar", ajuda: "O usuário vê o motivo e precisa falar com o gestor." },
];

/** Campo de coordenada: texto vazio vira null. */
const numeroOuNulo = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));

export default function ConfigPontoPage() {
  const pode = usePermission("ponto-config");
  const { toast, showToast } = useToast();
  const [form, setForm] = useState({ latitude: "", longitude: "", raioMetros: "200", regraFora: "permite" as Regra });
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState(false);
  const [gravando, setGravando] = useState(false);
  const [localizando, setLocalizando] = useState(false);
  const [erro, setErro] = useState("");

  const carregar = useCallback(async () => {
    setCarregando(true);
    setErroCarga(false);
    try {
      const c = corpo<Config>(await api.get("/v1/ponto/config"));
      setForm({
        latitude: c.latitude === null ? "" : String(c.latitude),
        longitude: c.longitude === null ? "" : String(c.longitude),
        raioMetros: String(c.raioMetros),
        regraFora: c.regraFora,
      });
    } catch {
      setErroCarga(true);
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => { void carregar(); }, [carregar]);

  const usarMinhaLocalizacao = () => {
    if (!navigator.geolocation) {
      setErro("Este navegador não informa a localização.");
      return;
    }
    setLocalizando(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, latitude: pos.coords.latitude.toFixed(7), longitude: pos.coords.longitude.toFixed(7) }));
        setLocalizando(false);
      },
      () => {
        setErro("Não foi possível pegar a localização. Confira se o navegador tem permissão.");
        setLocalizando(false);
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };

  const gravar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    setGravando(true);
    try {
      await api.put("/v1/ponto/config", {
        latitude: numeroOuNulo(form.latitude),
        longitude: numeroOuNulo(form.longitude),
        raioMetros: Number(form.raioMetros),
        regraFora: form.regraFora,
      });
      showToast("success", "Configurações gravadas.");
    } catch (err) {
      setErro(getErrorMessage(err));
    } finally {
      setGravando(false);
    }
  };

  const bloqueado = !pode.canEdit;

  return (
    <div className="space-y-4 max-w-3xl">
      {toast && <Toast type={toast.type} msg={toast.msg} />}
      <div>
        <h1 className="text-xl font-semibold text-gray-800 dark:text-white">Configurações de Ponto</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
          De onde o ponto pode ser registrado e o que fazer com a batida fora da grade de horários.
        </p>
      </div>

      {carregando ? (
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6"><EsqueletoFormulario campos={4} /></div>
      ) : erroCarga ? (
        <ErroCarregamento oQue="as configurações de ponto" aoTentarDeNovo={carregar} />
      ) : (
        <form onSubmit={gravar} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-6">
          <fieldset disabled={bloqueado} className="space-y-3">
            <legend className={sectionTitleCls}>Local do escritório (GPS)</legend>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Deixe em branco para aceitar o ponto de qualquer lugar. Com o local preenchido, a batida feita
              longe do escritório (ou sem a localização do aparelho) segue a regra abaixo.
            </p>
            <div className="flex flex-wrap items-end gap-4">
              <div className="w-44">
                <label htmlFor="ponto-latitude" className={`${labelCls} block mb-1`}>Latitude</label>
                <input id="ponto-latitude" inputMode="decimal" value={form.latitude} onChange={(e) => setForm({ ...form, latitude: e.target.value })} className={inputCls} placeholder="-23.5505200" />
              </div>
              <div className="w-44">
                <label htmlFor="ponto-longitude" className={`${labelCls} block mb-1`}>Longitude</label>
                <input id="ponto-longitude" inputMode="decimal" value={form.longitude} onChange={(e) => setForm({ ...form, longitude: e.target.value })} className={inputCls} placeholder="-46.6333090" />
              </div>
              <div className="w-36">
                <label htmlFor="ponto-raio" className={`${labelCls} block mb-1`}>Raio (metros)</label>
                <input id="ponto-raio" type="number" min={10} max={100000} value={form.raioMetros} onChange={(e) => setForm({ ...form, raioMetros: e.target.value })} className={inputCls} />
              </div>
              <Botao variante="secundario" icone={<LocateFixed size={16} />} carregando={localizando} onClick={usarMinhaLocalizacao}>
                Usar minha localização
              </Botao>
            </div>
          </fieldset>

          <fieldset disabled={bloqueado} className="space-y-2">
            <legend className={sectionTitleCls}>Batida fora da grade ou longe do escritório</legend>
            {REGRAS.map((r) => (
              <label key={r.valor} className={`${checkLabelCls} items-start`}>
                <input type="radio" name="ponto-regra" checked={form.regraFora === r.valor} onChange={() => setForm({ ...form, regraFora: r.valor })} className={`${radioCls} mt-1`} />
                <span>
                  <span className="block text-gray-800 dark:text-gray-100">{r.rotulo}</span>
                  <span className="block text-2xs text-gray-500">{r.ajuda}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {erro && <p role="alert" className="text-sm text-red-600">{erro}</p>}
          {!bloqueado && (
            <div className="flex justify-end">
              <Botao type="submit" carregando={gravando}>Gravar</Botao>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
