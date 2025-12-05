import { GoogleGenAI } from "@google/genai";
import { DailyMetric } from '../types';

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
const modelName = 'gemini-2.5-flash';

// Nota: A função simulatePlatformData foi removida pois agora usamos dados reais.

export const generateMarketingInsights = async (googleData: DailyMetric[], metaData: DailyMetric[], clientName: string) => {
  const summary = {
    client: clientName,
    google: googleData.reduce((acc, curr) => ({
        spend: acc.spend + curr.spend,
        revenue: acc.revenue + curr.revenue,
        clicks: acc.clicks + curr.clicks,
        conversions: acc.conversions + curr.conversions
    }), { spend: 0, revenue: 0, clicks: 0, conversions: 0 }),
    meta: metaData.reduce((acc, curr) => ({
        spend: acc.spend + curr.spend,
        revenue: acc.revenue + curr.revenue,
        clicks: acc.clicks + curr.clicks,
        conversions: acc.conversions + curr.conversions
    }), { spend: 0, revenue: 0, clicks: 0, conversions: 0 })
  };

  const prompt = `
    Atue como um Especialista Sênior em Tráfego Pago e Business Intelligence.
    Analise o seguinte resumo de performance de marketing REAL (não simulado) agregado (Valores em Reais - BRL):
    ${JSON.stringify(summary)}

    Forneça 3 insights estratégicos, concisos e acionáveis para o gestor de tráfego desta conta.
    Foque em ROAS (Retorno sobre Investimento), Comparativo de CPC e alocação de verba.
    
    Se os dados estiverem zerados, avise que a conta parece não ter rodado anúncios no período.

    IMPORTANTE:
    1. Responda em Português do Brasil.
    2. Use formatação Markdown.
    3. Seja direto e profissional.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
    });
    return response.text;
  } catch (error) {
    console.error("Error generating insights:", error);
    return "Não foi possível gerar insights no momento.";
  }
};
