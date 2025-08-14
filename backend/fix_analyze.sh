#!/bin/bash
# Fix the TypeScript error in the analyze endpoint
sed -i.bak 's/Object.values(data.segments).reduce((a, b) => a + b, 0)/Object.values(data.segments).reduce((a: number, b: any) => a + (b as number), 0)/g' src/server.ts
echo "TypeScript errors fixed"
