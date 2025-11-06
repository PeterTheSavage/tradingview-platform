'use server';

export async function fetchSymbols() {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    const response = await fetch(`${apiUrl}/api/v1/admin/symbols`, {
      cache: 'no-store',
    });
    
    if (!response.ok) {
      throw new Error('Failed to fetch symbols');
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error fetching symbols:', error);
    return [];
  }
}

export async function syncFromBybit() {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    const response = await fetch(`${apiUrl}/api/v1/admin/symbols/sync`, {
      method: 'POST',
      cache: 'no-store',
    });
    
    if (!response.ok) {
      throw new Error('Failed to sync symbols');
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error syncing symbols:', error);
    throw error;
  }
}

export async function toggleSymbolStatus(symbolId: string, isActive: boolean) {
  try {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    const response = await fetch(`${apiUrl}/api/v1/admin/symbols/${symbolId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isActive }),
      cache: 'no-store',
    });
    
    if (!response.ok) {
      throw new Error('Failed to update symbol status');
    }
    
    return await response.json();
  } catch (error) {
    console.error('Error updating symbol status:', error);
    throw error;
  }
}
