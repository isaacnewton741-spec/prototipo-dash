import React from 'react';

export type Platform = 'google' | 'meta';

export interface DailyMetric {
  date: string;
  impressions: number;
  clicks: number;
  spend: number;
  conversions: number; // Mantido para compatibilidade, mas representa "Resultados Totais"
  conversations: number; // Novo: Específico para mensagens/leads
  reach: number; // Novo: Alcance único diário
  revenue: number;
}

export interface PlatformConfig {
  connected: boolean;
  accountId?: string;
  accessToken?: string;
  developerToken?: string; 
  data: DailyMetric[];
  previousData: DailyMetric[]; // Dados do período anterior para comparação
  lastSynced?: string;
}

export interface Client {
  id: string;
  name: string;
  logoInitial: string;
  google: PlatformConfig;
  meta: PlatformConfig;
}

export interface DateRange {
    label: string;
    startDate: string;
    endDate: string;
    isCustom?: boolean;
}

export interface DashboardState {
  clients: Client[];
  activeClientId: string;
  isGenerating: boolean;
  insights: string | null;
  error?: string | null;
  dateRange: DateRange;
}

export interface KPICardProps {
  title: string;
  value: string;
  change: number;
  prefix?: string;
  suffix?: string;
  icon?: React.ReactNode;
  comparisonText?: string;
  inverseColor?: boolean; // Se true, aumento é vermelho (ex: Custo)
}