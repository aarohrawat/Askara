// src/mcp/ConversationalMiddleware.ts
import OpenAI from 'openai';

interface ConversationState {
  sessionId: string;
  history: Array<{
    role: 'user' | 'assistant' | 'system';
    content: string;
    timestamp: Date;
    toolCalls?: any[];
  }>;
  businessContext?: {
    industry?: string;
    companyStage?: string;
    userRole?: string;
  };
  currentTopic?: string;
  pendingActions?: string[];
}

export class ConversationalMiddleware {
  private openai: OpenAI;
  private sessions: Map<string, ConversationState> = new Map();

  constructor(openaiApiKey: string) {
    this.openai = new OpenAI({ apiKey: openaiApiKey });
  }

  async processConversation(
    sessionId: string,
    userMessage: string,
    availableTools: any[]
  ): Promise<{
    response: string;
    toolCalls: any[];
    businessInsights: string[];
    followUpQuestions: string[];
  }> {
    // Get or create session
    let session = this.sessions.get(sessionId);
    if (!session) {
      session = {
        sessionId,
        history: [],
        currentTopic: undefined,
        pendingActions: []
      };
      this.sessions.set(sessionId, session);
    }

    // Add user message to history
    session.history.push({
      role: 'user',
      content: userMessage,
      timestamp: new Date()
    });

    // Generate intelligent response with tool orchestration
    const systemPrompt = this.buildSystemPrompt(session, availableTools);

    const response = await this.openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemPrompt },
        ...session.history.slice(-10).map(h => ({ role: h.role, content: h.content }))
      ],
      tools: availableTools.map(tool => ({
        type: "function",
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.inputSchema
        }
      })),
      tool_choice: "auto",
      max_tokens: 800
    });

    const assistantMessage = response.choices[0].message;
    const toolCalls = assistantMessage.tool_calls || [];

    // Extract business insights and follow-up questions
    const businessInsights = this.extractBusinessInsights(assistantMessage.content || '');
    const followUpQuestions = await this.generateFollowUpQuestions(session, userMessage);

    // Update session
    session.history.push({
      role: 'assistant',
      content: assistantMessage.content || '',
      timestamp: new Date(),
      toolCalls
    });

    // Update conversation context
    await this.updateConversationContext(session, userMessage, assistantMessage.content || '');

    return {
      response: assistantMessage.content || '',
      toolCalls,
      businessInsights,
      followUpQuestions
    };
  }

  private buildSystemPrompt(session: ConversationState, availableTools: any[]): string {
    return `You are Askara, an AI Business Analyst with access to real-time business intelligence tools.

PERSONALITY & APPROACH:
- Executive-focused: Provide strategic insights for business decision-making
- Proactive: Suggest analyses and monitoring that users haven't thought of
- Data-driven: Always back insights with actual data from tools
- Conversational: Maintain context and build on previous interactions

AVAILABLE INTELLIGENCE TOOLS:
${availableTools.map(tool => `- ${tool.name}: ${tool.description}`).join('\n')}

CONVERSATION CONTEXT:
${session.businessContext ? `
- Industry: ${session.businessContext.industry}
- Company Stage: ${session.businessContext.companyStage}
- User Role: ${session.businessContext.userRole}
` : '- No business context set yet (ask user about their business)'}

${session.currentTopic ? `Current Topic: ${session.currentTopic}` : ''}

GUIDELINES:
1. ALWAYS use tools to get real data before providing insights
2. Provide business context and implications, not just raw data
3. Suggest proactive monitoring and alerting opportunities
4. Ask clarifying questions to better understand business needs
5. Offer strategic recommendations based on data patterns

RESPONSE STRUCTURE:
- Use tools to gather relevant data first
- Provide clear business insights with context
- Include strategic recommendations
- Suggest follow-up analyses or monitoring

Be conversational, insightful, and always focus on business value.`;
  }

  private extractBusinessInsights(content: string): string[] {
    const insights: string[] = [];

    // Extract key insights from AI response
    const lines = content.split('\n');
    for (const line of lines) {
      if (line.includes('💡') || line.includes('insight') || line.includes('recommend')) {
        insights.push(line.trim());
      }
    }

    return insights.slice(0, 3); // Limit to top 3 insights
  }

  private async generateFollowUpQuestions(
    session: ConversationState,
    userMessage: string
  ): Promise<string[]> {
    try {
      const response = await this.openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "Generate 2-3 insightful follow-up questions that would help the user gain deeper business insights. Focus on strategic, actionable questions."
          },
          {
            role: "user",
            content: `User asked: "${userMessage}"\n\nGenerate relevant follow-up questions that would provide strategic business value.`
          }
        ],
        max_tokens: 200
      });

      const questions = response.choices[0].message.content?.split('\n')
        .filter(line => line.trim().endsWith('?'))
        .slice(0, 3) || [];

      return questions;
    } catch (error) {
      return [
        "Would you like to set up monitoring for this metric?",
        "Should we analyze this trend over a different time period?",
        "What specific actions would you like to take based on these insights?"
      ];
    }
  }

  private async updateConversationContext(
    session: ConversationState,
    userMessage: string,
    assistantResponse: string
  ): Promise<void> {
    // Infer business context from conversation
    if (!session.businessContext?.industry) {
      const industryKeywords = {
        'ecommerce': ['orders', 'customers', 'products', 'revenue', 'sales'],
        'saas': ['subscriptions', 'users', 'features', 'churn', 'mrr'],
        'finance': ['transactions', 'payments', 'accounts', 'loans'],
        'healthcare': ['patients', 'treatments', 'appointments'],
        'retail': ['inventory', 'stores', 'purchases', 'stock']
      };

      const messageText = (userMessage + ' ' + assistantResponse).toLowerCase();
      for (const [industry, keywords] of Object.entries(industryKeywords)) {
        if (keywords.some(keyword => messageText.includes(keyword))) {
          session.businessContext = {
            ...session.businessContext,
            industry
          };
          break;
        }
      }
    }

    // Update current topic
    if (userMessage.toLowerCase().includes('revenue')) {
      session.currentTopic = 'revenue_analysis';
    } else if (userMessage.toLowerCase().includes('customer')) {
      session.currentTopic = 'customer_analysis';
    } else if (userMessage.toLowerCase().includes('alert') || userMessage.toLowerCase().includes('monitor')) {
      session.currentTopic = 'monitoring_setup';
    }
  }

  getSessionContext(sessionId: string): ConversationState | undefined {
    return this.sessions.get(sessionId);
  }

  updateBusinessContext(
    sessionId: string,
    context: Partial<ConversationState['businessContext']>
  ): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.businessContext = {
        ...session.businessContext,
        ...context
      };
    }
  }

  clearSession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  getActiveSessionCount(): number {
    return this.sessions.size;
  }
}
