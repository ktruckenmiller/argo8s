#!/bin/bash
set -e

echo "🚀 Publishing @ktruckenmiller/argo8s packages to npm"
echo ""

# Check if logged in
echo "📋 Checking npm authentication..."
if ! yarn npm whoami > /dev/null 2>&1; then
  echo "❌ You are not logged in to npm. Please run: yarn npm login"
  exit 1
fi

CURRENT_USER=$(yarn npm whoami 2>/dev/null || npm whoami)
echo "✓ Logged in as: $CURRENT_USER"
echo ""

# Build packages
echo "🔨 Building packages..."
yarn build
echo ""

# Check if dist directories exist
if [ ! -d "packages/core/dist" ]; then
  echo "❌ Core package build failed - dist directory not found"
  exit 1
fi

if [ ! -d "packages/cli/dist" ]; then
  echo "❌ CLI package build failed - dist directory not found"
  exit 1
fi

echo "✓ Build successful"
echo ""

# Publish core first (CLI depends on it)
echo "📦 Publishing @ktruckenmiller/argo8s-core..."
cd packages/core
yarn npm publish --access public
echo ""

# Publish CLI
echo "📦 Publishing @ktruckenmiller/argo8s..."
cd ../cli
yarn npm publish --access public
echo ""

cd ../..

echo "✨ Publishing complete!"
echo ""
echo "Verify at:"
echo "  https://www.npmjs.com/package/@ktruckenmiller/argo8s-core"
echo "  https://www.npmjs.com/package/@ktruckenmiller/argo8s"
echo ""
echo "Install with:"
echo "  yarn global add @ktruckenmiller/argo8s"
echo "  # or"
echo "  npm install -g @ktruckenmiller/argo8s"
echo "  a8s --version"
echo ""
