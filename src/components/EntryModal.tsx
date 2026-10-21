import type { AuthUser } from '../auth/useAuth.ts';

type EntryModalProps = {
  user: AuthUser | null;
  authEnabled: boolean;
  authLoading: boolean;
  onClose: () => void;
  onLogin: () => void;
  onContinue: () => void;
};

export function EntryModal({ user, authEnabled, authLoading, onClose, onLogin, onContinue }: EntryModalProps) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section className="entry-modal" role="dialog" aria-modal="true" aria-labelledby="entry-modal-title" aria-describedby="entry-modal-description">
        <button className="modal-close" type="button" aria-label="Fechar" autoFocus onClick={onClose}>×</button>
        <span className="modal-icon" aria-hidden="true">Q</span>

        {user ? (
          <>
            <p className="eyebrow">CONTA CONECTADA</p>
            <h2 id="entry-modal-title">Vamos criar sua sala</h2>
            <p className="modal-description" id="entry-modal-description">
              Você está conectado como <strong>{user.name}</strong>. O login identifica apenas quem cria a sala.
            </p>
            <button className="button button-primary button-wide modal-continue" type="button" onClick={onContinue}>
              Continuar <span aria-hidden="true">→</span>
            </button>
            <p className="modal-footnote">Quem entra por convite não precisa de conta.</p>
          </>
        ) : (
          <>
            <p className="eyebrow">CRIAR SALA</p>
            <h2 id="entry-modal-title">Entre para criar sua sala</h2>
            <p className="modal-description" id="entry-modal-description">
              O login é obrigatório apenas para criar a sala. Quem entra por convite continua sem conta.
            </p>
            <button
              className="button button-google"
              type="button"
              disabled={!authEnabled || authLoading}
              onClick={onLogin}
            >
              <span className="google-mark" aria-hidden="true">G</span>
              {authLoading ? 'Verificando login...' : 'Entrar com Google'}
            </button>
            {!authLoading && !authEnabled && (
              <p className="google-coming-soon">
                Login não configurado neste ambiente. Defina GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e DATABASE_URL.
              </p>
            )}
            <p className="modal-footnote">Usamos seu nome e foto apenas para identificar você.</p>
          </>
        )}
      </section>
    </div>
  );
}
