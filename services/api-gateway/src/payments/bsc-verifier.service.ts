import { Injectable, Logger } from '@nestjs/common';

// Token USDT (BEP-20) en BNB Smart Chain — 18 decimales
export const USDT_BEP20_CONTRACT = '0x55d398326f99059fF775485246999027B3197955';
// keccak256('Transfer(address,address,uint256)')
export const TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

// Cadencia de bloques de BSC (0.75 s post-Maxwell) con margen conservador
const BSC_BLOCK_SECONDS = 0.75;

export interface FoundPayment {
  tx_hash: string;
  value_wei: string;
  block_number: number;
}

function toHex(n: bigint): string {
  return '0x' + n.toString(16);
}

function addressToTopic(address: string): string {
  return '0x' + address.toLowerCase().replace(/^0x/, '').padStart(64, '0');
}

/**
 * Verifica pagos USDT (BEP-20) entrantes leyendo la blockchain vía JSON-RPC
 * público. No requiere API keys ni servicios de terceros: sólo RPC de BSC.
 */
@Injectable()
export class BscVerifierService {
  private readonly logger = new Logger(BscVerifierService.name);

  private get rpcUrl(): string {
    return (process.env.BSC_RPC_URL || 'https://bsc-dataseed.binance.org').trim();
  }

  private async rpc(method: string, params: unknown[]): Promise<any> {
    const res: any = await fetch(this.rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
      signal: (AbortSignal as any).timeout ? (AbortSignal as any).timeout(8000) : undefined,
    });
    if (!res.ok) throw new Error(`RPC HTTP ${res.status}`);
    const body = await res.json();
    if (body?.error) throw new Error(`RPC ${method}: ${body.error.message || 'error'}`);
    return body?.result;
  }

  /**
   * Busca una transferencia de USDT hacia `toAddress` con valor >= amountWei
   * ocurrida después de `since`. Devuelve null si aún no existe (o si el RPC
   * falla: el caller reintenta en el siguiente polling).
   */
  async findPayment(
    toAddress: string,
    amountWei: bigint,
    since: Date,
  ): Promise<FoundPayment | null> {
    const currentHex = await this.rpc('eth_blockNumber', []);
    const current = BigInt(currentHex);
    const ageSeconds = Math.max(0, (Date.now() - since.getTime()) / 1000);
    const lookback = BigInt(Math.ceil(ageSeconds / BSC_BLOCK_SECONDS) + 600);
    const fromBlock = current > lookback ? current - lookback : BigInt(0);

    const logs: any[] =
      (await this.rpc('eth_getLogs', [
        {
          fromBlock: toHex(fromBlock),
          toBlock: 'latest',
          address: USDT_BEP20_CONTRACT,
          topics: [TRANSFER_TOPIC, null, addressToTopic(toAddress)],
        },
      ])) || [];

    for (const log of logs) {
      let value: bigint;
      try {
        value = BigInt(log.data);
      } catch {
        continue;
      }
      if (value < amountWei) continue;

      // El bloque debe ser posterior a la creación del intent (evita
      // confirmar un pago viejo con el mismo monto)
      try {
        const block = await this.rpc('eth_getBlockByNumber', [log.blockNumber, false]);
        const ts = Number(BigInt(block.timestamp)) * 1000;
        if (ts < since.getTime() - 60_000) continue;
      } catch {
        continue;
      }

      return {
        tx_hash: log.transactionHash,
        value_wei: value.toString(),
        block_number: Number(BigInt(log.blockNumber)),
      };
    }

    this.logger.debug(`sin pago USDT coincidente para ${toAddress} (${logs.length} logs)`);
    return null;
  }
}
