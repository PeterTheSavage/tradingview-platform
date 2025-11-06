// Position side enumeration
export var PositionSide;
(function (PositionSide) {
    PositionSide["LONG"] = "LONG";
    PositionSide["SHORT"] = "SHORT";
})(PositionSide || (PositionSide = {}));
// Ledger entry side
export var LedgerSide;
(function (LedgerSide) {
    LedgerSide["DEBIT"] = "DEBIT";
    LedgerSide["CREDIT"] = "CREDIT";
})(LedgerSide || (LedgerSide = {}));
// Ledger reference type
export var LedgerRefType;
(function (LedgerRefType) {
    LedgerRefType["DEPOSIT"] = "DEPOSIT";
    LedgerRefType["WITHDRAWAL"] = "WITHDRAWAL";
    LedgerRefType["TRADE"] = "TRADE";
    LedgerRefType["FEE"] = "FEE";
    LedgerRefType["FUNDING"] = "FUNDING";
    LedgerRefType["LIQUIDATION"] = "LIQUIDATION";
    LedgerRefType["TRANSFER"] = "TRANSFER";
    LedgerRefType["ADJUSTMENT"] = "ADJUSTMENT";
})(LedgerRefType || (LedgerRefType = {}));
//# sourceMappingURL=portfolio.types.js.map