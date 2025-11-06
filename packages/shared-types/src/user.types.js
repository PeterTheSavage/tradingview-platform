// User role enumeration
export var UserRole;
(function (UserRole) {
    UserRole["ADMIN"] = "ADMIN";
    UserRole["USER"] = "USER";
    UserRole["VIP"] = "VIP";
})(UserRole || (UserRole = {}));
// User status enumeration
export var UserStatus;
(function (UserStatus) {
    UserStatus["ACTIVE"] = "ACTIVE";
    UserStatus["SUSPENDED"] = "SUSPENDED";
    UserStatus["BANNED"] = "BANNED";
    UserStatus["PENDING_VERIFICATION"] = "PENDING_VERIFICATION";
})(UserStatus || (UserStatus = {}));
// KYC status enumeration
export var KYCStatus;
(function (KYCStatus) {
    KYCStatus["NOT_SUBMITTED"] = "NOT_SUBMITTED";
    KYCStatus["PENDING"] = "PENDING";
    KYCStatus["APPROVED"] = "APPROVED";
    KYCStatus["REJECTED"] = "REJECTED";
})(KYCStatus || (KYCStatus = {}));
//# sourceMappingURL=user.types.js.map