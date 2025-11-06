export class CreateOrderCommand {
  constructor(
    public readonly userId: string,
    public readonly symbol: string,
    public readonly side: 'BUY' | 'SELL',
    public readonly type: 'MARKET' | 'LIMIT' | 'STOP_MARKET' | 'STOP_LIMIT',
    public readonly quantity: string,
    public readonly price?: string,
    public readonly stopPrice?: string,
    public readonly timeInForce: 'GTC' | 'IOC' | 'FOK' | 'POST_ONLY' = 'GTC',
    public readonly clientOrderId?: string,
  ) {}
}
