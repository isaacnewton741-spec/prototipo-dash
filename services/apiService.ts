import { DailyMetric } from '../types';

// --- META ADS API IMPLEMENTATION ---
export const fetchMetaAdsData = async (accountId: string, accessToken: string, startDate: string, endDate: string): Promise<DailyMetric[]> => {
  const cleanAccountId = accountId.replace('act_', '');
  
  // Cria o objeto time_range exigido pela API do Facebook
  const timeRange = JSON.stringify({
      since: startDate,
      until: endDate
  });
  
  // CORREÇÃO CRÍTICA: Adicionado 'limit: 5000' para garantir que a API retorne todos os dias do período.
  // O padrão é 25, o que causava a discrepância de valores em períodos > 25 dias.
  const url = `https://graph.facebook.com/v19.0/act_${cleanAccountId}/insights?` + new URLSearchParams({
    access_token: accessToken,
    level: 'account',
    fields: 'spend,impressions,clicks,reach,actions,action_values',
    time_increment: '1',
    limit: '5000', 
    time_range: timeRange
  });

  try {
    const response = await fetch(url);
    const json = await response.json();

    if (json.error) {
      throw new Error(`Meta API Error: ${json.error.message}`);
    }

    if (!json.data) return [];

    return json.data.map((item: any) => {
        // Filtragem Inteligente de Ações (Resultados)
        let totalConversations = 0;
        let totalConversions = 0;

        if (item.actions) {
            item.actions.forEach((action: any) => {
                const val = parseFloat(action.value);
                const type = action.action_type;

                // LOGICA DE CONVERSAS (WHATSAPP, DIRECT, MESSENGER)
                // Prioridade: onsite_conversion.messaging_conversation_started_7d
                if (
                    type === 'onsite_conversion.messaging_conversation_started_7d' || 
                    type === 'messaging_conversation_started_7d'
                ) {
                    totalConversations += val;
                }

                // LOGICA DE RESULTADOS GERAIS (LEADS, COMPRAS, ETC)
                if (
                    type === 'purchase' || 
                    type === 'lead' || 
                    type === 'onsite_conversion.messaging_conversation_started_7d' ||
                    type === 'mobile_app_install' ||
                    type === 'contact' // Alguns forms usam contact
                ) {
                    totalConversions += val;
                }
            });
        }

        const revenue = item.action_values ? item.action_values.reduce((acc: number, curr: any) => acc + parseFloat(curr.value), 0) : 0;

        return {
            date: item.date_start,
            impressions: parseInt(item.impressions) || 0,
            reach: parseInt(item.reach) || 0,
            clicks: parseInt(item.clicks) || 0,
            spend: parseFloat(item.spend) || 0,
            conversions: totalConversions, 
            conversations: totalConversations, 
            revenue: revenue
        };
    }).reverse();

  } catch (error: any) {
    console.error("Meta Fetch Error:", error);
    throw new Error(error.message || "Falha ao conectar no Meta Ads.");
  }
};

// --- GOOGLE ADS API IMPLEMENTATION ---
export const fetchGoogleAdsData = async (customerId: string, accessToken: string, developerToken: string, startDate: string, endDate: string): Promise<DailyMetric[]> => {
  const cleanCustomerId = customerId.replace(/-/g, '');
  
  const url = `https://googleads.googleapis.com/v16/customers/${cleanCustomerId}/googleAds:search`;

  // GAQL query para buscar dados diários da conta inteira (customer) para maior precisão
  // Mudamos de 'campaign' para 'customer' para evitar perder dados de campanhas excluídas ou pausadas que tiveram gasto
  const query = `
    SELECT 
      segments.date, 
      metrics.impressions, 
      metrics.clicks, 
      metrics.cost_micros, 
      metrics.conversions, 
      metrics.conversions_value 
    FROM customer 
    WHERE segments.date BETWEEN '${startDate}' AND '${endDate}'
  `;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
        'developer-token': developerToken,
      },
      body: JSON.stringify({ query })
    });

    const json = await response.json();

    if (json.error) {
      throw new Error(`Google API Error: ${json.error.message}`);
    }

    if (!json.results) return [];

    return json.results.map((row: any) => ({
      date: row.segments.date,
      impressions: parseInt(row.metrics.impressions) || 0,
      reach: parseInt(row.metrics.impressions) || 0, 
      clicks: parseInt(row.metrics.clicks) || 0,
      spend: (parseInt(row.metrics.costMicros) || 0) / 1_000_000,
      conversions: parseFloat(row.metrics.conversions) || 0,
      conversations: parseFloat(row.metrics.conversions) || 0, 
      revenue: parseFloat(row.metrics.conversionsValue) || 0
    }));

  } catch (error: any) {
    console.error("Google Fetch Error:", error);
    throw new Error(error.message || "Falha ao conectar no Google Ads. Verifique Token/Proxy.");
  }
};