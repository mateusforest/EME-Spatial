import { useEffect, useState } from 'react';
import { Eye, EyeOff, RefreshCw } from 'lucide-react';
import { Dialog } from '../ui';
import { supabase } from './cloud';

async function request(options?: RequestInit) {
  const response = await fetch('/api/vitrine', { cache: 'no-store', ...options });
  if (!response.ok)
    throw Error(
      response.status === 403
        ? 'Acesso restrito à equipe do portal.'
        : response.status === 409
          ? 'A vitrine mudou. Atualize a página para revisar.'
          : 'Não foi possível confirmar a publicação. Tente novamente.',
    );
  const data = await response.json();
  if (!Array.isArray(data.visible)) throw Error('Vitrine indisponível.');
  return data.visible as string[];
}
export function usePublication() {
  const [visible, setVisible] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function refresh() {
    setFailed(false);
    try {
      setVisible(await request());
    } catch {
      setFailed(true);
    }
  }
  useEffect(() => {
    void refresh();
    const onShow = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener('visibilitychange', onShow);
    return () => document.removeEventListener('visibilitychange', onShow);
  }, []);
  async function change(slug: string, publish: boolean) {
    setBusy(true);
    setMessage('');
    try {
      const session = (await supabase?.auth.getSession())?.data.session;
      if (!session) throw Error('Entre novamente para alterar a vitrine.');
      const result = await request({
        method: 'POST',
        headers: { Authorization: 'Bearer ' + session.access_token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug, visible: publish }),
      });
      setVisible(result);
      if (result.includes(slug) !== publish) throw Error('A alteração não foi confirmada.');
      return true;
    } catch (e) {
      setMessage((e as Error).message);
      await refresh();
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { visible, failed, busy, message, setMessage, refresh, change };
}
export function Publication({
  slug,
  name,
  state,
}: {
  slug: string;
  name: string;
  state: ReturnType<typeof usePublication>;
}) {
  const [open, setOpen] = useState(false);
  const shown = state.visible?.includes(slug);
  const action = shown ? 'Retirar da vitrine' : 'Publicar no site';
  return (
    <>
      {state.failed ? (
        <button className="publication" onClick={() => void state.refresh()}>
          <RefreshCw size={14} />
          Recarregar vitrine
        </button>
      ) : (
        <button
          className="publication"
          data-shown={shown}
          disabled={shown === undefined || state.busy}
          title={action}
          onClick={() => {
            state.setMessage('');
            setOpen(true);
          }}
        >
          {shown ? <Eye size={15} /> : <EyeOff size={15} />}
          {shown === undefined ? 'Consultando…' : shown ? 'No site' : 'Fora do site'}
        </button>
      )}
      {open && (
        <Dialog
          title={action + '?'}
          onClose={() => {
            if (!state.busy) setOpen(false);
          }}
        >
          <div className="publication-confirm">
            <strong>{name}</strong>
            <p>
              {shown
                ? 'O projeto vai sair da página inicial. Quem tiver o link direto ainda poderá abrir a visita. Você pode republicar quando quiser.'
                : 'O projeto vai aparecer na página inicial para todos os visitantes.'}
            </p>
            <small>O contrato, o estoque e o financeiro permanecem no portal.</small>
            {state.message && <p role="alert">{state.message}</p>}
            <div>
              <button className="secondary" disabled={state.busy} onClick={() => setOpen(false)}>
                Cancelar
              </button>
              <button
                className="primary"
                disabled={state.busy || state.failed}
                onClick={async () => {
                  if (await state.change(slug, !shown)) setOpen(false);
                }}
              >
                {state.busy ? 'Salvando…' : action}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}
