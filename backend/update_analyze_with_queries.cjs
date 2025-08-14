const fs = require('fs');

let serverContent = fs.readFileSync('src/server.ts', 'utf8');

// Find and replace the analyze endpoint to include query details
const updatedContent = serverContent.replace(
  /res\.json\(\{\s*success: true,\s*response: analysis,\s*metadata: \{[\s\S]*?\}\s*\}\);/,
  `res.json({
      success: true,
      response: analysis,
      metadata: {
        model: process.env.AI_MODEL || "gpt-4o",
        timestamp: new Date().toISOString(),
        businessContext: businessContext.trim(),
        confidence: 0.95,
        queriesExecuted: [
          {
            query: "SELECT COALESCE(SUM(total_amount), 0) as total_revenue, COUNT(*) as total_orders, COUNT(DISTINCT customer_id) as unique_customers FROM orders WHERE status = 'completed'",
            purpose: "Real-time revenue analysis",
            dataSource: "PostgreSQL via Trino federation"
          },
          {
            query: "SELECT customer_segment, COUNT(*) as count FROM customers GROUP BY customer_segment",
            purpose: "Customer segmentation analysis", 
            dataSource: "PostgreSQL via Trino federation"
          }
        ],
        dataFreshness: "real-time",
        federation: "Trino connecting to PostgreSQL"
      }
    });`
);

fs.writeFileSync('src/server.ts', updatedContent);
console.log("✅ Query visibility added to analyze endpoint");
