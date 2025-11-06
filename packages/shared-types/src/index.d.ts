export * from './order.types';
export * from './market.types';
export * from './portfolio.types';
export * from './user.types';
export * from './config.types';
export * from './websocket.types';
export * from './auth.types';
export interface PaginationParams {
    page: number;
    limit: number;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
}
export interface PaginatedResponse<T> {
    data: T[];
    meta: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}
export interface ApiResponse<T = any> {
    success: boolean;
    data?: T;
    error?: {
        code: string;
        message: string;
        details?: any;
    };
    timestamp: number;
}
//# sourceMappingURL=index.d.ts.map