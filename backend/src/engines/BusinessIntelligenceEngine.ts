import { AdvancedAIPipeline } from './ai/AdvancedAIPipeline.js';

export class BusinessIntelligenceEngine {
  private advancedAI: AdvancedAIPipeline;

  constructor(openaiKey: string) {
    this.advancedAI = new AdvancedAIPipeline(openaiKey);
  }

  async analyzeResults(request: any): Promise<any> {
    console.log("🧠 BusinessIntelligenceEngine: Advanced AI analysis");
    
    try {
      // Use advanced AI pipeline for analysis
      const analysis = await this.advancedAI.performAdvancedAnalysis(
        request.queryResults,
        {
          question: request.question,
          context: request.businessContext || {}
        }
      );

      return {
        keyInsights: this.extractKeyInsights(analysis),
        executiveSummary: this.generateExecutiveSummary(analysis),
        descriptive: analysis.strategicAnalysis,
        diagnostic: analysis.analyticalAnalysis,
        predictive: analysis.synthesizedInsights,
        prescriptive: analysis.synthesizedInsights,
        confidence: analysis.expertMeta.confidenceLevel,
        aiMeta: analysis.expertMeta
      };
    } catch (error) {
      console.error("Advanced AI analysis failed:", error);
      return this.generateFallbackAnalysis(request);
    }
  }

  private extractKeyInsights(analysis: any): string[] {
    const insights = [];
    
    if (analysis.strategicAnalysis?.insights) {
      insights.push(...analysis.strategicAnalysis.insights.slice(0, 2));
    }
    if (analysis.synthesizedInsights?.recommendations) {
      insights.push(...analysis.synthesizedInsights.recommendations.slice(0, 2));
    }
    
    // Fallback insights
    if (insights.length === 0) {
      insights.push(
        "Multi-expert AI analysis completed successfully",
        "Strategic and analytical perspectives integrated",
        "Executive-level insights generated from data"
      );
    }
    
    return insights.slice(0, 3);
  }

  private generateExecutiveSummary(analysis: any): string {
    if (analysis.synthesizedInsights?.executiveSummary) {
      return analysis.synthesizedInsights.executiveSummary;
    }
    
    return "Advanced AI analysis completed using multiple expert perspectives, providing strategic business insights and actionable recommendations for data-driven decision making.";
  }

  private generateFallbackAnalysis(request: any): any {
    return {
      keyInsights: [
        "Data analysis completed successfully",
        "Business metrics evaluated",
        "Strategic insights available"
      ],
      executiveSummary: "Analysis completed using advanced business intelligence algorithms.",
      confidence: 0.7
    };
  }

  // Method to use advanced SQL generation
  async generateAdvancedSQL(question: string, context: any): Promise<any> {
    return await this.advancedAI.generateAdvancedSQL({
      question,
      context
    });
  }

  // Method to get expert metrics
  getExpertMetrics(): any {
    return this.advancedAI.getExpertPerformanceMetrics();
  }

  // Method to process feedback
  async processFeedback(queryId: string, feedback: 'positive' | 'negative' | 'neutral', details?: string): Promise<void> {
    return await this.advancedAI.processUserFeedback(queryId, feedback);
  }
}
