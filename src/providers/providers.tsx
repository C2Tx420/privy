'use client';

import { PrivyProvider } from '@privy-io/react-auth';
import { toSolanaWalletConnectors } from '@privy-io/react-auth/solana';
import { useEffect } from 'react';

function WalletLogger() {
  useEffect(() => {
    const detected = new Map();
    const handler = (event: any) => {
      const { name, rdns } = event.detail.info;
      if (!detected.has(rdns)) {
        detected.set(rdns, name);
        console.log(' Installed extension:', { name, rdns });
      }
    };

    // Log legacy EIP-1193 injection (if any)
    const logLegacy = () => {
      const eth = (window as any).ethereum;
      console.log(' window.ethereum:', eth || null);
      if (eth?.providers?.length) {
        console.log(
          ' window.ethereum.providers:',
          eth.providers.map((p: any) => ({
            isMetaMask: !!p.isMetaMask,
            isCoinbaseWallet: !!p.isCoinbaseWallet,
            isPhantom: !!p.isPhantom,
            isRabby: !!p.isRabby,
            rdns: p?.providerInfo?.rdns || p?.rdns,
            name: p?.providerInfo?.name,
          }))
        );
      }
    };

    window.addEventListener('eip6963:announceProvider', handler);
    window.dispatchEvent(new Event('eip6963:requestProvider'));

    // --- POLYFILL EIP-6963 FOR KAIA WALLET ---
    const announceKaiaProvider = () => {
      const klaytnProvider = (window as any).klaytn;
      if (klaytnProvider) {
        const kaiaInfo = {
          uuid: '3506709b-0d33-46bc-81cc-24151322045e', // Random UUID
          name: 'Kaia Wallet',
          icon: 'https://www.kaiawallet.io/img/favicon-32x32.png',
          rdns: 'io.kaiawallet'
        };

        window.dispatchEvent(
          new CustomEvent('eip6963:announceProvider', {
            detail: {
              info: kaiaInfo,
              provider: klaytnProvider,
            },
          })
        );
      }
    };

    // Delay to let the extension inject its window object first
    setTimeout(() => {
      announceKaiaProvider();
      
      console.log('📋 Total installed wallets:', detected.size);
      console.log('📋 List:', [...detected.values()]);
      logLegacy();
    }, 500);

    // Also respond to any repeated requests from Privy
    window.addEventListener('eip6963:requestProvider', announceKaiaProvider);

    return () => {
      window.removeEventListener('eip6963:announceProvider', handler);
      window.removeEventListener('eip6963:requestProvider', announceKaiaProvider);
    };
  }, []);

  return null;
}

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <PrivyProvider
      appId={process.env.NEXT_PUBLIC_PRIVY_APP_ID!}
      clientId={process.env.NEXT_PUBLIC_PRIVY_CLIENT_ID!}
      config={{
        embeddedWallets: {
          ethereum: { createOnLogin: 'users-without-wallets' },
          solana: { createOnLogin: 'users-without-wallets' },
        },
        appearance: {
          walletChainType: 'ethereum-and-solana',
          walletList: [
            'detected_ethereum_wallets',
            'metamask',
            'coinbase_wallet',
            'wallet_connect',
            'phantom',
            'solflare',
          ],
        },
        externalWallets: { solana: { connectors: toSolanaWalletConnectors() } },
      }}
    >
      <WalletLogger />
      {children}
    </PrivyProvider>
  );
}
