'use server';

import { revalidatePath } from 'next/cache';

const API_URL = process.env.API_URL || 'http://localhost:3000';

interface FetchSymbolsParams {
  page?: number;
  limit?: number;
  filters?: {
    enabled?: boolean;
    search?: string;
  };
  sort?: {
    field: string;
    order: 'asc' | 'desc';
  };
}

export async function fetchSymbols(params: FetchSymbolsParams = {}) {
  try {
    const { page = 1, limit = 50, filters, sort } = params;
    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });

    if (filters?.enabled !== undefined) {
      queryParams.append('enabled', filters.enabled.toString());
    }
    if (filters?.search) {
      queryParams.append('search', filters.search);
    }
    if (sort) {
      queryParams.append('sortField', sort.field);
      queryParams.append('sortOrder', sort.order);
    }

    const response = await fetch(`${API_URL}/api/v1/admin/assets?${queryParams}`, {
      cache: 'no-store',
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch symbols: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.error('Error fetching symbols:', error);
    throw error;
  }
}

export async function toggleSymbolStatus(id: string, enabled: boolean) {
  try {
    const response = await fetch(`${API_URL}/api/v1/admin/assets/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ enabled: !enabled }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to toggle symbol status');
    }

    revalidatePath('/dashboard/symbols');
    return { success: true };
  } catch (error) {
    console.error('Error toggling symbol status:', error);
    throw error;
  }
}

export async function syncFromBybit() {
  try {
    const response = await fetch(`${API_URL}/api/v1/admin/assets/sync`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to sync from Bybit');
    }

    const result = await response.json();
    revalidatePath('/dashboard/symbols');
    return result;
  } catch (error) {
    console.error('Error syncing from Bybit:', error);
    throw error;
  }
}

export async function updateSymbolConfig(
  id: string,
  config: {
    minOrderSize?: string;
    tickSize?: string;
    stepSize?: string;
    maxLeverage?: number;
    makerFee?: string;
    takerFee?: string;
  }
) {
  try {
    const response = await fetch(`${API_URL}/api/v1/admin/assets/${id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(config),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'Failed to update symbol config');
    }

    revalidatePath('/dashboard/symbols');
    return { success: true };
  } catch (error) {
    console.error('Error updating symbol config:', error);
    throw error;
  }
}
