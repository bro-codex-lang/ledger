import { useCallback, useEffect, useState } from 'react';
import { createClient } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';
import { CONTRACT_ADDRESS, CONTRACT_METHODS, EMPTY_CLAIM } from '@/config/genlayer';
import { useWallet } from '@/contexts/WalletContext';
import { normalizeClaim, normalizeClaims } from '@/lib/json';

export function useLedger() {
  const { account, provider, walletType } = useWallet();
  const [client, setClient] = useState(null);
  const [initialized, setInitialized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [claims, setClaims] = useState([]);
  const [activeClaim, setActiveClaim] = useState(EMPTY_CLAIM);
  const [claimCount, setClaimCount] = useState(0);

  useEffect(() => {
    if (!account) {
      setClient(null);
      setInitialized(false);
      return;
    }

    try {
      const nextClient = walletType === 'metamask'
        ? createClient({ chain: studionet, account: account.address, provider })
        : createClient({ chain: studionet, account });
      setClient(nextClient);
      setInitialized(true);
      setError('');
    } catch (err) {
      setClient(null);
      setInitialized(false);
      setError(err?.message || 'Failed to initialize GenLayer client.');
    }
  }, [account, provider, walletType]);

  const requireReady = useCallback(() => {
    if (!client || !initialized) {
      throw new Error('GenLayer client is still initializing.');
    }
    if (!CONTRACT_ADDRESS) {
      throw new Error('Ledger contract identifier is not configured.');
    }
  }, [client, initialized]);

  const refreshClaims = useCallback(async (limit = 20) => {
    if (!client || !initialized || !CONTRACT_ADDRESS) {
      setClaims([]);
      setClaimCount(0);
      return [];
    }

    const [rawClaims, rawCount] = await Promise.all([
      client.readContract({
        address: CONTRACT_ADDRESS,
        functionName: CONTRACT_METHODS.GET_RECENT_CLAIMS,
        args: [limit],
      }),
      client.readContract({
        address: CONTRACT_ADDRESS,
        functionName: CONTRACT_METHODS.GET_CLAIM_COUNT,
        args: [],
      }),
    ]);

    const nextClaims = normalizeClaims(rawClaims);
    setClaims(nextClaims);
    setClaimCount(Number(rawCount) || nextClaims.length);
    if (!activeClaim.claim_id && nextClaims.length > 0) {
      setActiveClaim(nextClaims[0]);
    }
    return nextClaims;
  }, [activeClaim.claim_id, client, initialized]);

  const readClaim = useCallback(async (claimId) => {
    if (!client || !initialized || !CONTRACT_ADDRESS || !claimId) return EMPTY_CLAIM;
    const raw = await client.readContract({
      address: CONTRACT_ADDRESS,
      functionName: CONTRACT_METHODS.GET_CLAIM,
      args: [Number(claimId)],
    });
    const nextClaim = normalizeClaim(raw);
    setActiveClaim(nextClaim);
    return nextClaim;
  }, [client, initialized]);

  const write = useCallback(async (functionName, args, afterClaimId) => {
    setBusy(true);
    setError('');
    try {
      requireReady();
      const hash = await client.writeContract({
        address: CONTRACT_ADDRESS,
        functionName,
        args,
        value: 0n,
      });
      await client.waitForTransactionReceipt({
        hash,
        status: 'FINALIZED',
        retries: 120,
        interval: 4000,
      });
      await refreshClaims();
      if (afterClaimId) return await readClaim(afterClaimId);
      return null;
    } catch (err) {
      const message = err?.message || 'Ledger transaction failed.';
      setError(message);
      throw new Error(message);
    } finally {
      setBusy(false);
    }
  }, [client, readClaim, refreshClaims, requireReady]);

  const createClaim = useCallback(async (form) => {
    await write(CONTRACT_METHODS.CREATE_CLAIM, [
      form.title,
      form.category,
      form.claim_text,
      form.context,
    ]);
    const nextClaims = await refreshClaims();
    if (nextClaims[0]) setActiveClaim(nextClaims[0]);
  }, [refreshClaims, write]);

  const submitEvidence = useCallback((claimId, form) => (
    write(CONTRACT_METHODS.SUBMIT_EVIDENCE, [claimId, form.support_notes, form.challenge_notes], claimId)
  ), [write]);

  const issueVerdict = useCallback((claimId) => (
    write(CONTRACT_METHODS.ISSUE_VERDICT, [claimId], claimId)
  ), [write]);

  const requestRecheck = useCallback((claimId, form) => (
    write(CONTRACT_METHODS.REQUEST_RECHECK, [claimId, form.reason, form.new_material], claimId)
  ), [write]);

  const issueFinalVerdict = useCallback((claimId) => (
    write(CONTRACT_METHODS.ISSUE_FINAL_VERDICT, [claimId], claimId)
  ), [write]);

  return {
    initialized,
    busy,
    error,
    claims,
    activeClaim,
    claimCount,
    setActiveClaim,
    refreshClaims,
    readClaim,
    createClaim,
    submitEvidence,
    issueVerdict,
    requestRecheck,
    issueFinalVerdict,
  };
}


