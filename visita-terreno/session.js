import {supabase} from '../src/spatial-auth';
export {supabase};
export async function openVisit(session) {
  const response = await fetch('/sessao-visita', {
    method:'POST', headers:{Authorization:'Bearer '+session.access_token}, cache:'no-store'
  });
  if (!response.ok) throw Error(response.status === 401 ? 'Sua sessão expirou. Entre novamente.' : 'Não foi possível abrir a visita. Tente novamente.');
}
