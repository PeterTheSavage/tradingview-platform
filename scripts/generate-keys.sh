#!/bin/bash

# Generate RS256 JWT Key Pair
# This script generates a private/public key pair for JWT signing

set -e

echo "🔐 Generating RS256 JWT Key Pair"
echo "================================"
echo ""

# Create keys directory if it doesn't exist
mkdir -p keys

# Generate private key
echo "Generating private key..."
openssl genrsa -out keys/jwt-private.pem 4096

# Extract public key
echo "Extracting public key..."
openssl rsa -in keys/jwt-private.pem -pubout -out keys/jwt-public.pem

echo ""
echo "✅ Keys generated successfully!"
echo ""
echo "📁 Keys saved to:"
echo "  - Private key: keys/jwt-private.pem"
echo "  - Public key: keys/jwt-public.pem"
echo ""
echo "⚠️  IMPORTANT: Keep your private key secure!"
echo "   - Never commit keys/ directory to Git (already in .gitignore)"
echo "   - Never share your private key"
echo "   - Use environment variables in production"
echo ""
echo "📋 Add these to your .env file:"
echo ""
echo "JWT_PRIVATE_KEY=\"$(awk 'NF {sub(/\r/, ""); printf "%s\\n",$0;}' keys/jwt-private.pem)\""
echo ""
echo "JWT_PUBLIC_KEY=\"$(awk 'NF {sub(/\r/, ""); printf "%s\\n",$0;}' keys/jwt-public.pem)\""
echo ""
