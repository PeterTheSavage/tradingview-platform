import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  try {
    const { email, password } = await request.json();

    // Simple dev-only mock: accept any non-empty credentials
    if (!email || !password) {
      return NextResponse.json({ message: 'Missing email/password' }, { status: 400 });
    }

    // Return a fake admin user and token
    return NextResponse.json(
      {
        user: {
          id: 'dev-admin-1',
          email,
          firstName: 'Dev',
          lastName: 'Admin',
          role: 'ADMIN',
        },
        accessToken: 'dev-token',
      },
      { status: 200 }
    );
  } catch (err) {
    return NextResponse.json({ message: 'Invalid request' }, { status: 400 });
  }
}
