import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  FileSearch,
  Landmark,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { CONTRACT_ADDRESS } from '@/config/genlayer';
import { useWallet } from '@/contexts/WalletContext';
import { useLedger } from '@/hooks/useLedger';
import { shortAddress, statusLabel, verdictLabel } from '@/lib/json';

const initialClaim = {
  title: '',
  category: 'Product',
  claim_text: '',
  context: '',
};

const initialEvidence = {
  support_notes: '',
  challenge_notes: '',
};

const initialRecheck = {
  reason: '',
  new_material: '',
};

function WalletBar() {
  const { account, walletType, error, connectMetaMask, connectSession, disconnectWallet } = useWallet();

  return (
    <section className="wallet-strip">
      <div>
        <span className="label">Signer</span>
        <strong>{account?.address ? shortAddress(account.address) : 'Disconnected'}</strong>
      </div>
      <div className="wallet-actions">
        <button type="button" className="icon-button" onClick={connectSession} aria-label="Use session signer" title="Use session signer">
          <RotateCcw size={16} />
        </button>
        <button type="button" className="ghost-button" onClick={connectMetaMask}>
          <Wallet size={16} />
          MetaMask
        </button>
        {walletType === 'metamask' && (
          <button type="button" className="icon-button" onClick={disconnectWallet} aria-label="Disconnect wallet" title="Disconnect wallet">
            <Circle size={16} />
          </button>
        )}
      </div>
      {error && <p className="mini-error">{error}</p>}
    </section>
  );
}

function CreateClaimForm({ busy, onCreateClaim }) {
  const [form, setForm] = useState(initialClaim);

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    await onCreateClaim(form);
    setForm(initialClaim);
  };

  return (
    <form className="panel-form" onSubmit={submit}>
      <div className="field-pair">
        <label>
          <span>Title</span>
          <input value={form.title} onChange={update('title')} placeholder="Launch metric claim" />
        </label>
        <label>
          <span>Category</span>
          <select value={form.category} onChange={update('category')}>
            <option>Product</option>
            <option>Governance</option>
            <option>Finance</option>
            <option>Research</option>
            <option>Operations</option>
          </select>
        </label>
      </div>
      <label>
        <span>Claim</span>
        <textarea value={form.claim_text} onChange={update('claim_text')} placeholder="State the claim that should be judged." />
      </label>
      <label>
        <span>Context</span>
        <textarea value={form.context} onChange={update('context')} placeholder="Add scope, dates, definitions, or source boundaries." />
      </label>
      <button type="submit" className="primary-button" disabled={busy || !form.claim_text.trim()}>
        <Plus size={17} />
        Open claim
      </button>
    </form>
  );
}

function EvidenceForm({ activeClaim, busy, onSubmitEvidence, onIssueVerdict }) {
  const [form, setForm] = useState(() => ({
    ...initialEvidence,
    support_notes: activeClaim.support_notes || '',
    challenge_notes: activeClaim.challenge_notes || '',
  }));

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!activeClaim.claim_id) return;
    await onSubmitEvidence(activeClaim.claim_id, form);
  };

  return (
    <form className="panel-form" onSubmit={submit}>
      <label>
        <span>Support</span>
        <textarea value={form.support_notes} onChange={update('support_notes')} placeholder="Evidence, excerpts, dates, measurements." />
      </label>
      <label>
        <span>Challenge</span>
        <textarea value={form.challenge_notes} onChange={update('challenge_notes')} placeholder="Counter-evidence, caveats, missing context." />
      </label>
      <div className="button-row">
        <button type="submit" className="secondary-button" disabled={busy || !activeClaim.claim_id}>
          <Send size={16} />
          Save evidence
        </button>
        <button type="button" className="primary-button" disabled={busy || !activeClaim.claim_id} onClick={() => onIssueVerdict(activeClaim.claim_id)}>
          <Sparkles size={16} />
          Issue verdict
        </button>
      </div>
    </form>
  );
}

function RecheckForm({ activeClaim, busy, onRequestRecheck, onIssueFinal }) {
  const [form, setForm] = useState(() => ({
    ...initialRecheck,
    reason: activeClaim.recheck_reason || '',
    new_material: activeClaim.new_material || '',
  }));

  const update = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!activeClaim.claim_id) return;
    await onRequestRecheck(activeClaim.claim_id, form);
  };

  return (
    <form className="panel-form" onSubmit={submit}>
      <label>
        <span>Recheck reason</span>
        <textarea value={form.reason} onChange={update('reason')} placeholder="Why should this be reviewed again?" />
      </label>
      <label>
        <span>New material</span>
        <textarea value={form.new_material} onChange={update('new_material')} placeholder="Add only the new evidence or correction." />
      </label>
      <div className="button-row">
        <button type="submit" className="secondary-button" disabled={busy || !activeClaim.claim_id}>
          <RotateCcw size={16} />
          Queue recheck
        </button>
        <button type="button" className="primary-button" disabled={busy || !activeClaim.claim_id} onClick={() => onIssueFinal(activeClaim.claim_id)}>
          <CheckCircle2 size={16} />
          Final verdict
        </button>
      </div>
    </form>
  );
}

function ClaimList({ claims, activeClaimId, onSelect, onRefresh }) {
  return (
    <section className="claim-list">
      <div className="section-heading">
        <div>
          <span className="label">Queue</span>
          <h2>Claims</h2>
        </div>
        <button type="button" className="icon-button" onClick={onRefresh} aria-label="Refresh claims" title="Refresh claims">
          <RefreshCw size={16} />
        </button>
      </div>
      <div className="claim-stack">
        {claims.length === 0 && <p className="empty-state">No claims loaded.</p>}
        {claims.map((claim) => (
          <button
            type="button"
            className={claim.claim_id === activeClaimId ? 'claim-item active' : 'claim-item'}
            key={claim.claim_id}
            onClick={() => onSelect(claim.claim_id)}
          >
            <span className="claim-id">#{claim.claim_id}</span>
            <strong>{claim.title || 'Untitled claim'}</strong>
            <small>{statusLabel(claim.status)}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

function VerdictBlock({ title, verdict }) {
  if (!verdict || !Object.keys(verdict).length) {
    return (
      <section className="verdict-block muted">
        <span className="label">{title}</span>
        <p>No verdict yet.</p>
      </section>
    );
  }

  return (
    <section className={`verdict-block ${verdict.verdict || 'mixed'}`}>
      <div className="verdict-top">
        <span className="label">{title}</span>
        <strong>{verdictLabel(verdict.verdict)}</strong>
      </div>
      <div className="score-rail" aria-label={`Support score ${verdict.support_score || 0}`}>
        <span style={{ width: `${Number(verdict.support_score) || 0}%` }} />
      </div>
      <p>{verdict.summary || 'No summary returned.'}</p>
      <small>{verdict.reasoning || 'No reasoning returned.'}</small>
      {verdict.missing_evidence?.length > 0 && (
        <div className="evidence-tags">
          {verdict.missing_evidence.map((item) => <span key={item}>{item}</span>)}
        </div>
      )}
    </section>
  );
}

function ClaimRecord({ activeClaim }) {
  return (
    <section className="record-pane">
      <div className="record-heading">
        <div>
          <span className="label">Record #{activeClaim.claim_id || '-'}</span>
          <h2>{activeClaim.title || 'Select a claim'}</h2>
        </div>
        <span className="status-pill">{statusLabel(activeClaim.status)}</span>
      </div>

      <div className="record-grid">
        <div>
          <span className="label">Category</span>
          <p>{activeClaim.category || '-'}</p>
        </div>
        <div>
          <span className="label">Round</span>
          <p>{activeClaim.round || 0}</p>
        </div>
      </div>

      <article className="text-band">
        <span className="label">Claim</span>
        <p>{activeClaim.claim_text || 'No claim selected.'}</p>
      </article>

      <article className="text-band">
        <span className="label">Context</span>
        <p>{activeClaim.context || 'No context submitted.'}</p>
      </article>

      <div className="evidence-grid">
        <article>
          <span className="label">Support</span>
          <p>{activeClaim.support_notes || '-'}</p>
        </article>
        <article>
          <span className="label">Challenge</span>
          <p>{activeClaim.challenge_notes || '-'}</p>
        </article>
      </div>

      <VerdictBlock title="Initial verdict" verdict={activeClaim.verdict} />

      {(activeClaim.recheck_reason || activeClaim.new_material || Object.keys(activeClaim.final_verdict || {}).length > 0) && (
        <>
          <article className="text-band">
            <span className="label">Recheck</span>
            <p>{activeClaim.recheck_reason || '-'}</p>
            <p>{activeClaim.new_material || '-'}</p>
          </article>
          <VerdictBlock title="Final verdict" verdict={activeClaim.final_verdict} />
        </>
      )}
    </section>
  );
}

export default function App() {
  const {
    initialized,
    busy,
    error,
    claims,
    activeClaim,
    claimCount,
    refreshClaims,
    readClaim,
    createClaim,
    submitEvidence,
    issueVerdict,
    requestRecheck,
    issueFinalVerdict,
  } = useLedger();

  useEffect(() => {
    if (initialized && CONTRACT_ADDRESS) {
      void refreshClaims();
    }
  }, [initialized, refreshClaims]);

  const stats = useMemo(() => [
    ['Contract', CONTRACT_ADDRESS ? 'Configured' : 'Needs address'],
    ['Claims', String(claimCount || claims.length)],
    ['Active', activeClaim.claim_id ? `#${activeClaim.claim_id}` : 'None'],
  ], [activeClaim.claim_id, claimCount, claims.length]);

  return (
    <main className="app-shell">
      <aside className="control-rail">
        <div className="brand-lockup">
          <span className="brand-mark"><Landmark size={23} /></span>
          <div>
            <strong>Ledger</strong>
            <small>Evidence desk</small>
          </div>
        </div>

        <WalletBar />

        <div className="stat-grid">
          {stats.map(([label, value]) => (
            <div key={label}>
              <span>{label}</span>
              <strong>{value}</strong>
            </div>
          ))}
        </div>

        <div className="form-stack">
          <section className="tool-panel">
            <div className="section-heading compact">
              <FileSearch size={18} />
              <h2>New claim</h2>
            </div>
            <CreateClaimForm busy={busy || !initialized} onCreateClaim={createClaim} />
          </section>

          <section className="tool-panel">
            <div className="section-heading compact">
              <Send size={18} />
              <h2>Evidence</h2>
            </div>
            <EvidenceForm
              key={`evidence-${activeClaim.claim_id}`}
              activeClaim={activeClaim}
              busy={busy || !initialized}
              onSubmitEvidence={submitEvidence}
              onIssueVerdict={issueVerdict}
            />
          </section>

          <section className="tool-panel">
            <div className="section-heading compact">
              <CheckCircle2 size={18} />
              <h2>Recheck</h2>
            </div>
            <RecheckForm
              key={`recheck-${activeClaim.claim_id}`}
              activeClaim={activeClaim}
              busy={busy || !initialized}
              onRequestRecheck={requestRecheck}
              onIssueFinal={issueFinalVerdict}
            />
          </section>
        </div>
      </aside>

      <section className="workspace">
        <header className="workspace-header">
          <div>
            <span className="label">StudioNet operations</span>
            <h1>Claims, evidence, verdicts.</h1>
          </div>
          <span className={CONTRACT_ADDRESS ? 'contract-chip ready' : 'contract-chip'}>
            {CONTRACT_ADDRESS ? 'Contract ready' : 'Awaiting deploy'}
          </span>
        </header>

        {error && (
          <div className="alert-line">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        <div className="workspace-grid">
          <ClaimList
            claims={claims}
            activeClaimId={activeClaim.claim_id}
            onSelect={readClaim}
            onRefresh={() => refreshClaims()}
          />
          <ClaimRecord activeClaim={activeClaim} />
        </div>
      </section>
    </main>
  );
}

