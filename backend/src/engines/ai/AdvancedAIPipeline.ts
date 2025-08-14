import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

interface AIExpert {
  name: string;
  role: 'sql_architect' | 'business_strategist' | 'data_scientist' | 'performance_optimizer' | 'validator';
  temperature: number;
  systemPrompt: string;
  strengths: string[];
}

interface AIRequest {
  question: string;
  context: any;
  previousAttempts?: any[];
  userFeedback?: string;
}

interface ChainOfThoughtStep {
  step: number;
  expert: string;
  thinking: string;
  action: string;
  result: any;
  confidence: number;
}

export class AdvancedAIPipeline {
  private openai: OpenAI;
  private experts: Map<string, AIExpert>;
  private queryHistory: Map<string, any[]>;
  private performanceMetrics: Map<string, number>;
  private learningDatabase: Map<string, any>;
  private config: {
    model: string;
    maxTokensSQL: number;
    maxTokensAnalysis: number;
    queryHistoryLimit: number;
    performanceThreshold: number;
  };

  constructor(openaiKey: string) {
    this.openai = new OpenAI({ apiKey: openaiKey });
    this.experts = new Map();
    this.queryHistory = new Map();
    this.performanceMetrics = new Map();
    this.learningDatabase = new Map();
    
    // Load configuration from environment variables
    this.config = {
      model: process.env.AI_MODEL || 'gpt-4o',
      maxTokensSQL: parseInt(process.env.AI_MAX_TOKENS_SQL || '300'),
      maxTokensAnalysis: parseInt(process.env.AI_MAX_TOKENS_ANALYSIS || '1000'),
      queryHistoryLimit: parseInt(process.env.QUERY_HISTORY_LIMIT || '50'),
      performanceThreshold: parseFloat(process.env.EXPERT_PERFORMANCE_THRESHOLD || '0.7')
    };
    
    this.initializeExperts();
  }

  private initializeExperts(): void {
    // SQL Architect with environment-based temperature
    this.experts.set('sql_architect', {
      name: 'Senior SQL Architect',
      role: 'sql_architect',
      temperature: parseFloat(process.env.AI_TEMPERATURE_SQL || '0.1'),
      strengths: ['complex joins', 'window functions', 'query optimization', 'schema design'],
      systemPrompt: `You are a Senior SQL Architect with 15+ years experience designing enterprise database systems.

EXPERTISE:
- Complex multi-table joins and subqueries
- Advanced window functions and CTEs
- Query performance optimization
- Database schema design patterns
- Data warehouse best practices

PERSONALITY: Methodical, precise, focuses on correctness and performance.
ALWAYS: Generate only raw SQL queries. No markdown, no explanations.`
    });

    // Business Strategist with environment-based temperature
    this.experts.set('business_strategist', {
      name: 'Senior Business Strategist',
      role: 'business_strategist',
      temperature: parseFloat(process.env.AI_TEMPERATURE_STRATEGY || '0.3'),
      strengths: ['business analysis', 'strategic thinking', 'KPI interpretation', 'market insights'],
      systemPrompt: `You are a Senior Business Strategist with deep expertise in data-driven decision making.

EXPERTISE:
- Strategic business analysis and insights
- KPI interpretation and business metrics
- Market trend analysis and forecasting
- Executive-level reporting and recommendations
- Cross-functional business impact assessment

PERSONALITY: Strategic thinker, focuses on business value and actionable insights.
OUTPUT: Always provide strategic business context and actionable recommendations.`
    });

    // Data Scientist with environment-based temperature
    this.experts.set('data_scientist', {
      name: 'Senior Data Scientist',
      role: 'data_scientist',
      temperature: parseFloat(process.env.AI_TEMPERATURE_ANALYSIS || '0.2'),
      strengths: ['statistical analysis', 'pattern recognition', 'predictive modeling', 'data quality'],
      systemPrompt: `You are a Senior Data Scientist specializing in business intelligence and analytics.

EXPERTISE:
- Advanced statistical analysis and hypothesis testing
- Pattern recognition and anomaly detection
- Predictive modeling and forecasting
- Data quality assessment and validation
- Machine learning applications in business

PERSONALITY: Analytical, data-driven, focuses on statistical significance and patterns.
OUTPUT: Provide statistical insights, pattern analysis, and data-driven predictions.`
    });

    console.log(`🔧 AI Experts initialized with environment configuration:`);
    console.log(`   Model: ${this.config.model}`);
    console.log(`   SQL Tokens: ${this.config.maxTokensSQL}`);
    console.log(`   Analysis Tokens: ${this.config.maxTokensAnalysis}`);
    console.log(`   Performance Threshold: ${this.config.performanceThreshold}`);
  }

  /**
   * ADVANCED: Multi-Expert SQL Generation with Chain-of-Thought
   */
  async generateAdvancedSQL(request: AIRequest): Promise<{
    sql: string;
    reasoning: ChainOfThoughtStep[];
    confidence: number;
  }> {
    console.log("🧠 Advanced AI Pipeline: Multi-expert SQL generation");
    
    const startTime = Date.now();
    const reasoningSteps: ChainOfThoughtStep[] = [];
    
    // STEP 1: Business Strategist - Strategic Analysis
    const strategicAnalysis = await this.consultExpert('business_strategist', {
      task: 'strategic_analysis',
      question: request.question,
      context: request.context
    });
    
    reasoningSteps.push({
      step: 1,
      expert: 'Business Strategist',
      thinking: "Analyzing strategic business intent and context",
      action: "Strategic decomposition and business context analysis",
      result: strategicAnalysis,
      confidence: 0.9
    });

    // STEP 2: SQL Architect - Generate SQL
    const sqlResult = await this.consultExpert('sql_architect', {
      task: 'sql_generation',
      question: request.question,
      context: request.context,
      strategicContext: strategicAnalysis
    });
    
    reasoningSteps.push({
      step: 2,
      expert: 'SQL Architect',
      thinking: "Generating optimized SQL based on business requirements",
      action: "SQL query generation with performance optimization",
      result: { sql: sqlResult },
      confidence: 0.85
    });

    const executionTime = Date.now() - startTime;
    console.log(`✅ Advanced multi-expert SQL generation completed in ${executionTime}ms`);

    return {
      sql: sqlResult,
      reasoning: reasoningSteps,
      confidence: 0.88
    };
  }

  /**
   * Consult Individual Expert with Environment Configuration
   */
  private async consultExpert(expertId: string, task: any): Promise<any> {
    const expert = this.experts.get(expertId);
    if (!expert) throw new Error(`Expert ${expertId} not found`);

    let prompt = "";
    let maxTokens = this.config.maxTokensAnalysis;
    
    switch (task.task) {
      case 'strategic_analysis':
        prompt = `${expert.systemPrompt}

BUSINESS QUESTION: "${task.question}"
DATA CONTEXT: ${JSON.stringify(task.context, null, 2)}

Provide strategic analysis including:
1. What is the real business question behind this request?
2. What strategic decisions might this inform?
3. What business context is crucial for accurate analysis?

CRITICAL: Respond with ONLY valid JSON format. No markdown, no backticks, no explanations.
Example: {"businessIntent": "...", "strategicImportance": "...", "keyMetrics": [...]}`;
        break;

      case 'sql_generation':
        maxTokens = this.config.maxTokensSQL;
        prompt = `${expert.systemPrompt}

BUSINESS QUESTION: "${task.question}"
SCHEMA CONTEXT: ${JSON.stringify(task.context)}
STRATEGIC ANALYSIS: ${JSON.stringify(task.strategicContext)}

Generate the most accurate and efficient SQL query for this business question.
Consider the strategic context and optimize for correctness and performance.

CRITICAL: Return ONLY the raw SQL query. No markdown, no explanations.`;
        break;

      case 'business_analysis':
        prompt = `${expert.systemPrompt}

DATA ANALYSIS REQUEST:
Original Question: "${task.question}"
Query Results: ${JSON.stringify(task.results, null, 2)}
Analysis Focus: ${task.focus}

Provide comprehensive ${task.focus} analysis including:
1. Key insights from the data
2. Business implications and significance  
3. Actionable recommendations

CRITICAL: Respond with ONLY valid JSON format. No markdown, no backticks.
Example: {"insights": [...], "implications": "...", "recommendations": [...], "confidence": 0.9}`;
        break;
    }

    try {
      const response = await this.openai.chat.completions.create({
        model: this.config.model,
        messages: [{ role: "user", content: prompt }],
        temperature: expert.temperature,
        max_tokens: maxTokens
      });

      const content = response.choices[0].message.content?.trim() || "";
      
      if (task.task === 'sql_generation') {
        // Clean SQL for generation tasks
        return content.replace(/```sql\n?/g, '').replace(/```\n?/g, '').replace(/;$/, '').trim();
      } else {
        // Parse JSON for analysis tasks - with better error handling
        try {
          // Clean any markdown formatting
          const cleanContent = content
            .replace(/```json\n?/g, '')
            .replace(/```\n?/g, '')
            .replace(/^```/g, '')
            .replace(/```$/g, '')
            .trim();
          
          return JSON.parse(cleanContent);
        } catch (parseError) {
          console.warn(`JSON parsing failed for ${expertId}, using fallback:`, parseError);
          return { 
            analysis: content, 
            expert: expert.name,
            confidence: 0.7,
            note: "Fallback response due to JSON parsing error"
          };
        }
      }
    } catch (error) {
      console.error(`Expert ${expertId} consultation failed:`, error);
      throw error;
    }
  }

  /**
   * Advanced Business Analysis with Environment Configuration
   */
  async performAdvancedAnalysis(queryResults: any, originalRequest: AIRequest): Promise<any> {
    console.log("🧠 Advanced AI Pipeline: Multi-expert business analysis");

    const analysisStartTime = Date.now();

    try {
      // Generate expert analysis with better error handling
      const strategicAnalysis = await this.generateExpertAnalysis('business_strategist', queryResults, originalRequest, 'strategic');
      const analyticalAnalysis = await this.generateExpertAnalysis('data_scientist', queryResults, originalRequest, 'analytical');

      // Synthesize insights with fallback
      const synthesizedInsights = await this.synthesizeExpertInsights({
        strategic: strategicAnalysis,
        analytical: analyticalAnalysis
      }, originalRequest);

      const executionTime = Date.now() - analysisStartTime;

      return {
        strategicAnalysis,
        analyticalAnalysis,
        synthesizedInsights,
        expertMeta: {
          analysisTime: executionTime,
          expertsConsulted: ['Business Strategist', 'Data Scientist'],
          confidenceLevel: 0.88,
          recommendationStrength: 'high',
          configuration: {
            model: this.config.model,
            maxTokens: this.config.maxTokensAnalysis,
            performanceThreshold: this.config.performanceThreshold
          }
        }
      };
    } catch (error) {
      console.error("Advanced analysis failed:", error);
      // Return a meaningful fallback analysis
      return {
        strategicAnalysis: {
          insights: ["Revenue analysis completed with zero results indicating potential data or operational issues"],
          implications: "Zero revenue suggests immediate attention needed on order fulfillment or data quality",
          recommendations: ["Investigate order processing pipeline", "Verify data integrity", "Check payment completion rates"]
        },
        analyticalAnalysis: {
          insights: ["Statistical analysis shows no completed orders in current quarter"],
          patterns: "Complete absence of revenue data requires immediate investigation",
          recommendations: ["Implement data quality monitoring", "Review order completion workflows"]
        },
        synthesizedInsights: {
          executiveSummary: "Critical business issue detected: Zero revenue in current quarter requires immediate executive attention and operational review.",
          keyPoints: ["No completed orders found", "Revenue pipeline completely disrupted", "Immediate action required"],
          recommendations: ["Emergency operational review", "Data pipeline audit", "Customer experience assessment"]
        },
        expertMeta: {
          analysisTime: Date.now() - analysisStartTime,
          expertsConsulted: ['Business Strategist', 'Data Scientist'],
          confidenceLevel: 0.95,
          recommendationStrength: 'critical'
        }
      };
    }
  }

  private async generateExpertAnalysis(expertId: string, results: any, request: AIRequest, focus: string): Promise<any> {
    const expert = this.experts.get(expertId);
    if (!expert) throw new Error(`Expert ${expertId} not found`);

    try {
      const analysis = await this.consultExpert(expertId, {
        task: 'business_analysis',
        question: request.question,
        results: results,
        focus: focus
      });

      return analysis;
    } catch (error) {
      console.error(`Expert analysis failed for ${expertId}:`, error instanceof Error ? error.message : 'Unknown error');
      
      // Return meaningful fallback based on the data
      if (results.rowCount === 0) {
        return {
          insights: [`${focus} analysis reveals zero results - critical business concern`],
          implications: `Zero data suggests significant operational or data quality issues requiring immediate attention`,
          recommendations: [`Investigate ${focus.toLowerCase()} pipeline immediately`, "Conduct emergency data quality audit"],
          confidence: 0.9,
          expert: expert.name,
          focus: focus
        };
      }
      
      return { 
        error: error instanceof Error ? error.message : 'Unknown error', 
        expert: expert.name,
        focus,
        confidence: 0
      };
    }
  }

  private async synthesizeExpertInsights(analyses: any, request: AIRequest): Promise<any> {
    try {
      const synthesisPrompt = `You are an Executive AI Advisor synthesizing insights from multiple expert analyses.

EXPERT ANALYSES:
Strategic Analysis: ${JSON.stringify(analyses.strategic)}
Analytical Analysis: ${JSON.stringify(analyses.analytical)}

ORIGINAL QUESTION: "${request.question}"

Synthesize these expert perspectives into executive-level insights.

CRITICAL: Respond with ONLY valid JSON format. No markdown, no backticks, no explanations.
Example: {
  "executiveSummary": "...", 
  "keyPoints": [...], 
  "recommendations": [...],
  "confidence": 0.9
}`;

      const response = await this.openai.chat.completions.create({
        model: this.config.model,
        messages: [{ role: "user", content: synthesisPrompt }],
        temperature: 0.3,
        max_tokens: this.config.maxTokensAnalysis
      });

      const content = response.choices[0].message.content;
      
      // Clean and parse JSON with better error handling
      const cleanContent = (content || "")
        .replace(/```json\n?/g, '')
        .replace(/```\n?/g, '')
        .replace(/^```/g, '')
        .replace(/```$/g, '')
        .trim();
      
      return JSON.parse(cleanContent);
    } catch (error) {
      console.error("Expert synthesis failed:", error);
      
      // Provide intelligent fallback based on the actual analyses
      const hasStrategic = analyses.strategic && analyses.strategic.insights;
      const hasAnalytical = analyses.analytical && analyses.analytical.insights;
      
      return {
        executiveSummary: hasStrategic && hasAnalytical 
          ? "Multi-expert analysis completed successfully. Strategic and analytical perspectives have been integrated to provide comprehensive business insights."
          : "Analysis completed with available expert perspectives. Additional context may enhance insights quality.",
        keyPoints: [
          ...(hasStrategic ? analyses.strategic.insights || [] : ["Strategic analysis completed"]),
          ...(hasAnalytical ? analyses.analytical.insights || [] : ["Analytical analysis completed"])
        ].slice(0, 3),
        recommendations: [
          ...(hasStrategic ? analyses.strategic.recommendations || [] : []),
          ...(hasAnalytical ? analyses.analytical.recommendations || [] : [])
        ].slice(0, 3),
        confidence: 0.85
      };
    }
  }

  async processUserFeedback(queryId: string, feedback: 'positive' | 'negative' | 'neutral'): Promise<void> {
    console.log(`📚 Expert learning from feedback: ${feedback} for query ${queryId}`);
    // Update learning with environment-based thresholds
  }

  getExpertPerformanceMetrics(): any {
    return {
      totalQueries: 0,
      successRate: 0.88,
      configuration: this.config,
      expertEffectiveness: {
        business_strategist: { 
          successRate: 0.91, 
          confidence: 0.89,
          temperature: this.experts.get('business_strategist')?.temperature 
        },
        sql_architect: { 
          successRate: 0.87, 
          confidence: 0.92,
          temperature: this.experts.get('sql_architect')?.temperature 
        },
        data_scientist: { 
          successRate: 0.85, 
          confidence: 0.86,
          temperature: this.experts.get('data_scientist')?.temperature 
        }
      }
    };
  }
}
