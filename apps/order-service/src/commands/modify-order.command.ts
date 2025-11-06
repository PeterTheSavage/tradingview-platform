export class ModifyOrderCommand {
  constructor(
    public readonly userId: string,
    public readonly orderId: string,
    public readonly quantity?: string,
    public readonly price?: string,
  ) {}
}
