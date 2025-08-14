// src/engines/SchemaDiscoveryEngine.ts
import { Trino, BasicAuth } from 'trino-client';

interface TableSchema {
  tableName: string;
  columns: ColumnInfo[];
  relationships: Relationship[];
  businessContext?: string;
}

interface ColumnInfo {
  name: string;
  type: string;
  isPrimaryKey: boolean;
  isForeignKey: boolean;
  nullable: boolean;
  description?: string;
  sampleValues?: any[];
}

interface Relationship {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  relationshipType: 'one-to-many' | 'many-to-one' | 'many-to-many';
}

interface DatabaseSchema {
  tables: TableSchema[];
  relationships: Relationship[];
  businessRules: string[];
  sqlGenerationContext: string;
}

export class SchemaDiscoveryEngine {
  private trinoClient: any;
  private cachedSchema: DatabaseSchema | null = null;
  private cacheTimestamp: number = 0;
  private cacheExpiryMs: number = 300000; // 5 minutes

  constructor(trinoConfig: { server: string; catalog: string; schema: string; user: string }) {
    this.trinoClient = Trino.create({
      server: trinoConfig.server,
      catalog: trinoConfig.catalog,
      schema: trinoConfig.schema,
      auth: new BasicAuth(trinoConfig.user),
    });
  }

  async discoverSchema(forceRefresh: boolean = false): Promise<DatabaseSchema> {
    // Check cache first
    if (!forceRefresh && this.cachedSchema && (Date.now() - this.cacheTimestamp) < this.cacheExpiryMs) {
      return this.cachedSchema;
    }

    console.log("🔍 Discovering database schema...");

    try {
      // Step 1: Get all tables
      const tables = await this.getTables();
      
      // Step 2: Get column information for each table
      const tableSchemas: TableSchema[] = [];
      for (const tableName of tables) {
        const schema = await this.getTableSchema(tableName);
        tableSchemas.push(schema);
      }

      // Step 3: Discover relationships
      const relationships = await this.discoverRelationships(tableSchemas);

      // Step 4: Generate business rules and SQL context
      const businessRules = this.generateBusinessRules(tableSchemas, relationships);
      const sqlGenerationContext = this.generateSQLContext(tableSchemas, relationships, businessRules);

      const databaseSchema: DatabaseSchema = {
        tables: tableSchemas,
        relationships,
        businessRules,
        sqlGenerationContext
      };

      // Cache the result
      this.cachedSchema = databaseSchema;
      this.cacheTimestamp = Date.now();

      console.log(`✅ Schema discovery complete: ${tables.length} tables, ${relationships.length} relationships`);
      return databaseSchema;

    } catch (error) {
      console.error("❌ Schema discovery failed:", error);
      throw new Error(`Schema discovery failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async getTables(): Promise<string[]> {
    const query = "SHOW TABLES";
    const iterator = await this.trinoClient.query(query);
    const tables: string[] = [];

    for await (const page of iterator) {
      if (page.data && page.data.length > 0) {
        for (const row of page.data) {
          tables.push(row[0]); // Table name is first column
        }
      }
    }

    return tables;
  }

  private async getTableSchema(tableName: string): Promise<TableSchema> {
    // Get column information
    const query = `DESCRIBE ${tableName}`;
    const iterator = await this.trinoClient.query(query);
    const columns: ColumnInfo[] = [];

    for await (const page of iterator) {
      if (page.data && page.data.length > 0) {
        for (const row of page.data) {
          const column: ColumnInfo = {
            name: row[0], // Column name
            type: row[1], // Data type
            isPrimaryKey: this.isPrimaryKey(row[0], tableName),
            isForeignKey: this.isForeignKey(row[0], tableName),
            nullable: row[2] !== 'NO', // Nullable
            sampleValues: await this.getSampleValues(tableName, row[0])
          };
          columns.push(column);
        }
      }
    }

    return {
      tableName,
      columns,
      relationships: [], // Will be populated later
      businessContext: this.inferBusinessContext(tableName, columns)
    };
  }

  private async getSampleValues(tableName: string, columnName: string, limit: number = 5): Promise<any[]> {
    try {
      const query = `SELECT DISTINCT ${columnName} FROM ${tableName} WHERE ${columnName} IS NOT NULL LIMIT ${limit}`;
      const iterator = await this.trinoClient.query(query);
      const values: any[] = [];

      for await (const page of iterator) {
        if (page.data && page.data.length > 0) {
          for (const row of page.data) {
            values.push(row[0]);
          }
        }
      }

      return values;
    } catch (error) {
      return []; // Return empty array if query fails
    }
  }

  private isPrimaryKey(columnName: string, tableName: string): boolean {
    // Common primary key patterns
    return columnName.toLowerCase() === 'id' || 
           columnName.toLowerCase() === `${tableName.toLowerCase()}_id` ||
           columnName.toLowerCase().endsWith('_id') && columnName.toLowerCase().startsWith(tableName.toLowerCase().slice(0, -1));
  }

  private isForeignKey(columnName: string, tableName: string): boolean {
    // Common foreign key patterns
    return columnName.toLowerCase().endsWith('_id') && 
           columnName.toLowerCase() !== 'id' &&
           columnName.toLowerCase() !== `${tableName.toLowerCase()}_id`;
  }

  private async discoverRelationships(tableSchemas: TableSchema[]): Promise<Relationship[]> {
    const relationships: Relationship[] = [];

    // Look for foreign key relationships
    for (const table of tableSchemas) {
      for (const column of table.columns) {
        if (column.isForeignKey) {
          // Try to find the referenced table
          const referencedTableName = this.inferReferencedTable(column.name);
          const referencedTable = tableSchemas.find(t => t.tableName === referencedTableName);
          
          if (referencedTable) {
            const referencedColumn = referencedTable.columns.find(c => c.isPrimaryKey);
            if (referencedColumn) {
              relationships.push({
                fromTable: table.tableName,
                fromColumn: column.name,
                toTable: referencedTable.tableName,
                toColumn: referencedColumn.name,
                relationshipType: 'many-to-one'
              });
            }
          }
        }
      }
    }

    return relationships;
  }

  private inferReferencedTable(foreignKeyColumn: string): string {
    // Extract table name from foreign key column
    // e.g., "customer_id" -> "customers"
    const baseName = foreignKeyColumn.replace(/_id$/, '');
    return baseName + 's'; // Simple pluralization
  }

  private inferBusinessContext(tableName: string, columns: ColumnInfo[]): string {
    const columnNames = columns.map(c => c.name.toLowerCase());
    
    if (tableName.toLowerCase().includes('customer') || columnNames.includes('email') || columnNames.includes('first_name')) {
      return 'Customer data containing user information and demographics';
    }
    
    if (tableName.toLowerCase().includes('order') || columnNames.includes('total_amount') || columnNames.includes('order_date')) {
      return 'Transaction data containing order and purchase information';
    }
    
    if (tableName.toLowerCase().includes('product') || columnNames.includes('price') || columnNames.includes('category')) {
      return 'Product catalog data containing item information and pricing';
    }
    
    return 'Business data table';
  }

  private generateBusinessRules(tableSchemas: TableSchema[], relationships: Relationship[]): string[] {
    const rules: string[] = [];

    // Add common business rules based on discovered schema
    const hasOrders = tableSchemas.some(t => t.tableName.toLowerCase().includes('order'));
    const hasCustomers = tableSchemas.some(t => t.tableName.toLowerCase().includes('customer'));
    
    if (hasOrders) {
      const orderTable = tableSchemas.find(t => t.tableName.toLowerCase().includes('order'));
      const statusColumn = orderTable?.columns.find(c => c.name.toLowerCase().includes('status'));
      
      if (statusColumn && statusColumn.sampleValues) {
        const completedStatuses = statusColumn.sampleValues.filter(v => 
          v.toLowerCase().includes('complete') || v.toLowerCase().includes('paid') || v.toLowerCase().includes('delivered')
        );
        
        if (completedStatuses.length > 0) {
          rules.push(`Only use completed orders for revenue calculations: WHERE status IN (${completedStatuses.map(s => `'${s}'`).join(', ')})`);
        }
      }
    }

    if (hasCustomers) {
      const customerTable = tableSchemas.find(t => t.tableName.toLowerCase().includes('customer'));
      const segmentColumn = customerTable?.columns.find(c => 
        c.name.toLowerCase().includes('segment') || c.name.toLowerCase().includes('type') || c.name.toLowerCase().includes('category')
      );
      
      if (segmentColumn && segmentColumn.sampleValues) {
        rules.push(`Customer segments available: ${segmentColumn.sampleValues.map(s => `'${s}'`).join(', ')}`);
      }
    }

    rules.push('Always include LIMIT clauses for safety when not aggregating');
    rules.push('Use proper JOIN syntax based on discovered relationships');

    return rules;
  }

  private generateSQLContext(tableSchemas: TableSchema[], relationships: Relationship[], businessRules: string[]): string {
    let context = "DYNAMIC SCHEMA CONTEXT:\n\n";

    // Add table schemas
    context += "AVAILABLE TABLES:\n";
    for (const table of tableSchemas) {
      context += `\n${table.tableName}:\n`;
      for (const column of table.columns) {
        const keyInfo = column.isPrimaryKey ? ' (PK)' : column.isForeignKey ? ' (FK)' : '';
        context += `  - ${column.name} (${column.type})${keyInfo}\n`;
      }
      if (table.businessContext) {
        context += `  Purpose: ${table.businessContext}\n`;
      }
    }

    // Add relationships
    if (relationships.length > 0) {
      context += "\nRELATIONSHIPS:\n";
      for (const rel of relationships) {
        context += `  ${rel.fromTable}.${rel.fromColumn} -> ${rel.toTable}.${rel.toColumn} (${rel.relationshipType})\n`;
      }
    }

    // Add business rules
    if (businessRules.length > 0) {
      context += "\nBUSINESS RULES:\n";
      for (const rule of businessRules) {
        context += `  - ${rule}\n`;
      }
    }

    // Add SQL examples based on discovered schema
    context += "\nSQL EXAMPLES:\n";
    const customerTable = tableSchemas.find(t => t.tableName.toLowerCase().includes('customer'));
    const orderTable = tableSchemas.find(t => t.tableName.toLowerCase().includes('order'));

    if (customerTable) {
      const segmentColumn = customerTable.columns.find(c => c.name.toLowerCase().includes('segment'));
      if (segmentColumn) {
        context += `  Customer segments: SELECT ${segmentColumn.name}, COUNT(*) FROM ${customerTable.tableName} GROUP BY ${segmentColumn.name} LIMIT 10\n`;
      }
    }

    if (customerTable && orderTable) {
      const customerRel = relationships.find(r => 
        r.fromTable === orderTable.tableName && r.toTable === customerTable.tableName
      );
      if (customerRel) {
        context += `  Revenue by customer: SELECT c.*, SUM(o.total_amount) FROM ${customerTable.tableName} c JOIN ${orderTable.tableName} o ON c.${customerRel.toColumn} = o.${customerRel.fromColumn} GROUP BY c.id LIMIT 10\n`;
      }
    }

    context += "\nIMPORTANT: Generate only valid SQL using the exact table and column names listed above.";

    return context;
  }

  // Public method to get cached schema info for debugging
  getCachedSchemaInfo(): { hasCachedSchema: boolean; cacheAge: number; tableCount: number } {
    return {
      hasCachedSchema: this.cachedSchema !== null,
      cacheAge: this.cachedSchema ? Date.now() - this.cacheTimestamp : 0,
      tableCount: this.cachedSchema ? this.cachedSchema.tables.length : 0
    };
  }

  // Method to invalidate cache (useful for testing)
  invalidateCache(): void {
    this.cachedSchema = null;
    this.cacheTimestamp = 0;
  }
}
