/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { createAccount } from 'genlayer-js';
import { studionet } from 'genlayer-js/chains';

const WalletContext = createContext(null);

const makeAutoState = () => {
  try {
    const account = createAccount();
    return {
      account,
      provider: null,
      isConnected: true,
      walletType: 'session',
      error: '',
    };
  } catch (err) {
    return {
      account: null,
      provider: null,
      isConnected: false,
      walletType: null,
      error: err?.message || 'Could not create a session signer.',
    };
  }
};

async function switchToStudioNet(provider) {
  const chainId = `0x${studionet.id.toString(16)}`;
  try {
    await provider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId }],
    });
  } catch (err) {
    if (err?.code !== 4902) throw err;
    await provider.request({
      method: 'wallet_addEthereumChain',
      params: [{
        chainId,
        chainName: studionet.name,
        nativeCurrency: studionet.nativeCurrency,
        rpcUrls: [...studionet.rpcUrls.default.http],
        blockExplorerUrls: studionet.blockExplorers?.default?.url ? [studionet.blockExplorers.default.url] : undefined,
      }],
    });
  }
}

export function WalletProvider({ children }) {
  const [walletState, setWalletState] = useState(makeAutoState);

  const connectSession = useCallback(() => {
    setWalletState(makeAutoState());
  }, []);

  const connectMetaMask = useCallback(async () => {
    const provider = window.ethereum;
    if (!provider) {
      setWalletState((state) => ({ ...state, error: 'No browser wallet found. Install MetaMask and try again.' }));
      return false;
    }

    try {
      await switchToStudioNet(provider);
      const accounts = await provider.request({ method: 'eth_requestAccounts' });
      const address = accounts?.[0];
      if (!address) {
        setWalletState((state) => ({ ...state, error: 'No wallet account was returned.' }));
        return false;
      }

      setWalletState({
        account: { address },
        provider,
        isConnected: true,
        walletType: 'metamask',
        error: '',
      });
      return true;
    } catch (err) {
      setWalletState((state) => ({ ...state, error: err?.message || 'Wallet connection failed.' }));
      return false;
    }
  }, []);

  const disconnectWallet = useCallback(() => {
    connectSession();
  }, [connectSession]);

  const value = useMemo(() => ({
    ...walletState,
    connectMetaMask,
    connectSession,
    disconnectWallet,
  }), [walletState, connectMetaMask, connectSession, disconnectWallet]);

  return <WalletContext.Provider value={value}>{children}</WalletContext.Provider>;
}

export function useWallet() {
  const value = useContext(WalletContext);
  if (!value) throw new Error('useWallet must be used within WalletProvider');
  return value;
}

