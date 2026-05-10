#!/bin/bash
set -e

echo "🚀 Setting up argo8s-lib development environment..."
echo ""

# Check Node version
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 24 ]; then
  echo "❌ Node.js 24 or higher is required. Current version: $(node -v)"
  exit 1
fi

echo "✓ Node.js version: $(node -v)"

# Check for Yarn
echo ""
if ! command -v yarn &> /dev/null; then
  echo "⚠️  Yarn not found. Installing Yarn..."
  npm install -g yarn
fi

echo "✓ Yarn version: $(yarn -v)"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
yarn install

# Build packages
echo ""
echo "🔨 Building packages..."
yarn build

# Run tests
echo ""
echo "🧪 Running tests..."
yarn test || true

echo ""
echo "✨ Setup complete!"
echo ""
echo "Next steps:"
echo "  • Edit packages/core or packages/cli"
echo "  • Run 'yarn build' to rebuild"
echo "  • Run 'yarn test' to test"
echo "  • Run 'yarn changeset' to create a changeset"
echo ""
echo "To test the CLI locally:"
echo "  cd examples/consumer"
echo "  yarn install"
echo "  yarn synth:dev"
echo ""
