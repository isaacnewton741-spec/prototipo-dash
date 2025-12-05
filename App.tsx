
import React, { useState, useMemo, useEffect } from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell, Legend
} from 'recharts';
import { DashboardState, DailyMetric, Platform, Client, DateRange } from './types';
import { generateMarketingInsights } from './services/geminiService';
import { fetchGoogleAdsData, fetchMetaAdsData } from './services/apiService';
import MetricCard from './components/MetricCard';
import { 
    LayoutDashboard, BarChart3, PlugZap, BrainCircuit, 
    DollarSign, MousePointerClick, Layers, TrendingUp
} from './components/Icons';

// --- Utils ---

const formatBRL = (value: number) => {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL',
        maximumFractionDigits: 0
    }).format(value);
};

const formatCurrencyValue = (value: number) => {
     return value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const formatNumber = (value: number) => {
    return new Intl.NumberFormat('pt-BR').format(value);
}

const getPastDate = (days: number): string => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return date.toISOString().split('T')[0];
};

const getTodayDate = (): string => {
    return new Date().toISOString().split('T')[0];
};

// Calcula o range anterior com base na duração do range atual
const getPreviousRange = (startDate: string, endDate: string): { start: string, end: string } => {
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    // Diferença em milissegundos
    const diffTime = Math.abs(end.getTime() - start.getTime());
    // Diferença em dias (+1 para incluir o dia final)
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1; 

    const prevEnd = new Date(start);
    prevEnd.setDate(prevEnd.getDate() - 1); // Um dia antes do inicio atual
    
    const prevStart = new Date(prevEnd);
    prevStart.setDate(prevStart.getDate() - diffDays + 1);
    
    return {
        start: prevStart.toISOString().split('T')[0],
        end: prevEnd.toISOString().split('T')[0]
    };
};

// --- Helper Components ---

const SidebarItem = ({ icon, label, active, onClick }: { icon: React.ReactNode, label: string, active?: boolean, onClick: () => void }) => (
  <button 
    onClick={onClick}
    className={`w-full flex items-center space-x-3 px-4 py-3 rounded-lg transition-colors mb-1 ${
      active ? 'bg-indigo-50 text-indigo-600 font-medium' : 'text-slate-600 hover:bg-slate-50'
    }`}
  >
    {icon}
    <span>{label}</span>
  </button>
);

const ClientSelector = ({ 
    clients, 
    activeId, 
    onSelect,
    onAddClient
}: { 
    clients: Client[], 
    activeId: string, 
    onSelect: (id: string) => void,
    onAddClient: () => void
}) => (
    <div className="mb-6 px-4">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
            Portfólio de Clientes
        </label>
        <div className="space-y-2 max-h-60 overflow-y-auto">
            {clients.map(client => (
                <button
                    key={client.id}
                    onClick={() => onSelect(client.id)}
                    className={`w-full flex items-center p-2 rounded-md transition-all ${
                        activeId === client.id 
                        ? 'bg-slate-100 border-l-4 border-indigo-600 text-slate-900 shadow-sm' 
                        : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
                    }`}
                >
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mr-3 flex-shrink-0 ${
                        activeId === client.id ? 'bg-indigo-600 text-white' : 'bg-slate-200 text-slate-500'
                    }`}>
                        {client.logoInitial}
                    </div>
                    <span className="font-medium text-sm truncate">{client.name}</span>
                </button>
            ))}
        </div>
        <button 
            onClick={onAddClient}
            className="w-full mt-2 text-xs flex items-center justify-center text-indigo-600 font-medium py-2 border border-dashed border-indigo-200 rounded-md hover:bg-indigo-50 transition-colors"
        >
            + Adicionar Cliente
        </button>
    </div>
);

const DateRangeSelector = ({ 
    currentRange, 
    onChange 
}: { 
    currentRange: DateRange, 
    onChange: (range: DateRange) => void 
}) => {
    const presets = [
        { label: '30D', startDate: getPastDate(30) },
        { label: '60D', startDate: getPastDate(60) },
        { label: '90D', startDate: getPastDate(90) },
        // CORREÇÃO: Limite de 3 anos (aprox 1095 dias) para evitar erro #3018 da Meta API
        { label: 'Todo Período', startDate: getPastDate(3 * 365) } 
    ];

    const handlePresetClick = (startDate: string, label: string) => {
        onChange({
            label: label,
            startDate: startDate,
            endDate: getTodayDate(),
            isCustom: false
        });
    };

    const handleCustomChange = (field: 'startDate' | 'endDate', value: string) => {
        onChange({
            ...currentRange,
            label: 'Personalizado',
            isCustom: true,
            [field]: value
        });
    };

    return (
        <div className="flex flex-col sm:flex-row items-center bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
            <div className="flex space-x-1 mr-2 mb-2 sm:mb-0">
                {presets.map(preset => (
                    <button
                        key={preset.label}
                        onClick={() => handlePresetClick(preset.startDate, preset.label)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                            !currentRange.isCustom && currentRange.label === preset.label
                                ? 'bg-indigo-100 text-indigo-700' 
                                : 'text-slate-600 hover:bg-slate-50'
                        }`}
                    >
                        {preset.label}
                    </button>
                ))}
                <button
                    onClick={() => onChange({...currentRange, label: 'Personalizado', isCustom: true})}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                        currentRange.isCustom
                            ? 'bg-indigo-100 text-indigo-700' 
                            : 'text-slate-600 hover:bg-slate-50'
                    }`}
                >
                    Personalizado
                </button>
            </div>
            
            {currentRange.isCustom && (
                <div className="flex items-center space-x-2 border-l pl-2 border-slate-200 animate-in fade-in slide-in-from-right-2">
                    <input 
                        type="date" 
                        value={currentRange.startDate}
                        max={currentRange.endDate}
                        onChange={(e) => handleCustomChange('startDate', e.target.value)}
                        className="text-xs border border-slate-200 rounded px-2 py-1 outline-none focus:border-indigo-500 text-slate-600 bg-white"
                    />
                    <span className="text-slate-400 text-xs">até</span>
                    <input 
                        type="date" 
                        value={currentRange.endDate}
                        min={currentRange.startDate}
                        max={getTodayDate()}
                        onChange={(e) => handleCustomChange('endDate', e.target.value)}
                        className="text-xs border border-slate-200 rounded px-2 py-1 outline-none focus:border-indigo-500 text-slate-600 bg-white"
                    />
                </div>
            )}
        </div>
    );
};

const PlatformConnector = ({ 
    platform, 
    isConnected, 
    onConnect, 
    isLoading 
}: { 
    platform: Platform, 
    isConnected: boolean, 
    onConnect: (platform: Platform, credentials: any) => void,
    isLoading: boolean
}) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const [accountId, setAccountId] = useState('');
    const [token, setToken] = useState('');
    const [devToken, setDevToken] = useState(''); // Only for Google
    
    const isGoogle = platform === 'google';

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const credentials = isGoogle 
            ? { accountId, token, devToken }
            : { accountId, token };
        onConnect(platform, credentials);
    };

    return (
        <div className={`rounded-xl border transition-all ${isConnected ? 'bg-white border-green-200 shadow-sm' : 'bg-slate-50 border-slate-200'}`}>
            <div className="p-5 flex items-center justify-between">
                <div className="flex items-center space-x-4">
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center ${isGoogle ? 'bg-blue-100 text-blue-600' : 'bg-sky-100 text-sky-600'}`}>
                    {isGoogle ? <BarChart3 /> : <Layers />}
                    </div>
                    <div>
                        <h4 className="font-semibold text-slate-800">{isGoogle ? 'Google Ads' : 'Meta Ads'}</h4>
                        <p className="text-sm text-slate-500">
                            {isConnected ? 'Conectado (API Real)' : 'Conectar conta de anúncio'}
                        </p>
                    </div>
                </div>
                
                {!isConnected && !isExpanded && (
                    <button 
                        onClick={() => setIsExpanded(true)}
                        className="px-4 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 transition-colors"
                    >
                        Conectar
                    </button>
                )}
                
                {isConnected && (
                     <div className="flex items-center space-x-2">
                         <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full border border-green-200">
                            ATIVO
                        </span>
                        <button onClick={() => setIsExpanded(!isExpanded)} className="text-xs text-slate-400 underline">Editar</button>
                     </div>
                )}
            </div>

            {isExpanded && (
                <form onSubmit={handleSubmit} className="px-5 pb-5 pt-0 animate-in slide-in-from-top-2 border-t border-slate-100 mt-2 pt-4">
                    <div className="space-y-3 mb-4">
                        <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">
                                {isGoogle ? 'Customer ID (XXX-XXX-XXXX)' : 'Account ID (act_...)'}
                            </label>
                            <input 
                                type="text" 
                                required
                                value={accountId}
                                onChange={(e) => setAccountId(e.target.value)}
                                placeholder={isGoogle ? "123-456-7890" : "act_123456789"}
                                className="w-full text-sm bg-white text-slate-900 border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-slate-600 mb-1">
                                Access Token (OAuth2 / System User)
                            </label>
                            <input 
                                type="password" 
                                required
                                value={token}
                                onChange={(e) => setToken(e.target.value)}
                                placeholder="Insira o token da API..."
                                className="w-full text-sm bg-white text-slate-900 border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                        </div>
                        {isGoogle && (
                            <div>
                                <label className="block text-xs font-medium text-slate-600 mb-1">
                                    Developer Token (Obrigatório para Google Ads)
                                </label>
                                <input 
                                    type="password" 
                                    required
                                    value={devToken}
                                    onChange={(e) => setDevToken(e.target.value)}
                                    placeholder="Developer Token..."
                                    className="w-full text-sm bg-white text-slate-900 border border-slate-300 rounded-md px-3 py-2 focus:ring-2 focus:ring-indigo-500 outline-none"
                                />
                            </div>
                        )}
                    </div>
                    <div className="flex space-x-2">
                         <button 
                            type="submit"
                            disabled={isLoading}
                            className="flex-1 py-2 rounded-lg text-sm font-medium bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50"
                        >
                            {isLoading ? 'Conectando...' : 'Autenticar e Puxar Dados'}
                        </button>
                        <button 
                            type="button"
                            onClick={() => setIsExpanded(false)}
                            className="px-4 py-2 rounded-lg text-sm font-medium bg-white border border-slate-300 text-slate-600 hover:bg-slate-50"
                        >
                            Cancelar
                        </button>
                    </div>
                </form>
            )}
        </div>
    )
}

// --- Add Client Modal ---
const AddClientModal = ({ isOpen, onClose, onAdd }: { isOpen: boolean, onClose: () => void, onAdd: (name: string) => void }) => {
    const [name, setName] = useState('');
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center backdrop-blur-sm">
            <div className="bg-white rounded-xl shadow-2xl p-6 w-full max-w-sm animate-in zoom-in-95 duration-200">
                <h3 className="text-lg font-bold text-slate-800 mb-4">Novo Cliente</h3>
                <input 
                    autoFocus
                    type="text" 
                    placeholder="Nome da Empresa..." 
                    className="w-full bg-slate-900 text-white font-semibold text-lg border-2 border-indigo-100 rounded-xl px-4 py-3 mb-4 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none placeholder:text-slate-500 shadow-inner"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                />
                <div className="flex space-x-3">
                    <button 
                        onClick={() => { onAdd(name); setName(''); onClose(); }}
                        disabled={!name.trim()}
                        className="flex-1 bg-indigo-600 text-white py-2 rounded-lg font-medium hover:bg-indigo-700 disabled:opacity-50"
                    >
                        Criar Cliente
                    </button>
                    <button onClick={onClose} className="px-4 py-2 border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50">
                        Cancelar
                    </button>
                </div>
            </div>
        </div>
    )
}

// --- Main App Component ---

const initialClients: Client[] = [
    {
        id: 'c1',
        name: 'Cliente Exemplo Ltda',
        logoInitial: 'C',
        google: { connected: false, data: [], previousData: [] },
        meta: { connected: false, data: [], previousData: [] }
    }
];

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'connect'>('connect');
  const [loading, setLoading] = useState<Platform | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  const [state, setState] = useState<DashboardState>({
    clients: initialClients,
    activeClientId: 'c1',
    isGenerating: false,
    insights: null,
    error: null,
    dateRange: {
        label: '30D',
        startDate: getPastDate(30),
        endDate: getTodayDate(),
        isCustom: false
    }
  });

  const activeClient = useMemo(() => 
    state.clients.find(c => c.id === state.activeClientId) || state.clients[0], 
  [state.clients, state.activeClientId]);

  // Clear insights/errors when switching clients
  useEffect(() => {
    setState(prev => ({ ...prev, insights: null, error: null }));
  }, [state.activeClientId]);

  // Handle Date Range Updates and Refetch Data
  const updateDateRange = async (newRange: DateRange) => {
    setState(prev => ({ ...prev, dateRange: newRange }));
    
    // Se o cliente tem conexões ativas, recarregar os dados com as novas datas
    if (activeClient.google.connected || activeClient.meta.connected) {
        setLoading(activeClient.google.connected ? 'google' : 'meta'); // Indicador visual genérico
        setState(prev => ({ ...prev, error: null }));

        try {
            const updatedClient = { ...activeClient };
            const prevRange = getPreviousRange(newRange.startDate, newRange.endDate);
            
            // Se for "Todo Período", não buscamos o período anterior para evitar erros de data pre-histórica
            const shouldFetchPrevious = newRange.label !== 'Todo Período';

            // Fetch Meta Data (Current & Previous)
            if (updatedClient.meta.connected && updatedClient.meta.accountId && updatedClient.meta.accessToken) {
                const promises = [
                    fetchMetaAdsData(
                        updatedClient.meta.accountId, 
                        updatedClient.meta.accessToken,
                        newRange.startDate,
                        newRange.endDate
                    )
                ];
                
                if (shouldFetchPrevious) {
                    promises.push(
                         fetchMetaAdsData(
                            updatedClient.meta.accountId, 
                            updatedClient.meta.accessToken,
                            prevRange.start,
                            prevRange.end
                        )
                    );
                }

                const results = await Promise.all(promises);
                updatedClient.meta.data = results[0];
                updatedClient.meta.previousData = shouldFetchPrevious ? results[1] : [];
            }

            // Fetch Google Data (Current & Previous)
            if (updatedClient.google.connected && updatedClient.google.accountId && updatedClient.google.accessToken && updatedClient.google.developerToken) {
                 const promises = [
                    fetchGoogleAdsData(
                        updatedClient.google.accountId,
                        updatedClient.google.accessToken,
                        updatedClient.google.developerToken,
                        newRange.startDate,
                        newRange.endDate
                    )
                ];

                if (shouldFetchPrevious) {
                    promises.push(
                        fetchGoogleAdsData(
                            updatedClient.google.accountId,
                            updatedClient.google.accessToken,
                            updatedClient.google.developerToken,
                            prevRange.start,
                            prevRange.end
                        )
                    );
                }

                const results = await Promise.all(promises);
                updatedClient.google.data = results[0];
                updatedClient.google.previousData = shouldFetchPrevious ? results[1] : [];
            }

            setState(prev => ({
                ...prev,
                clients: prev.clients.map(c => c.id === prev.activeClientId ? updatedClient : c)
            }));

        } catch (e: any) {
            console.error(e);
            setState(prev => ({ ...prev, error: e.message || "Erro ao atualizar dados para o novo período." }));
        } finally {
            setLoading(null);
        }
    }
  };

  const handleAddClient = (name: string) => {
      const newClient: Client = {
          id: `c-${Date.now()}`,
          name: name,
          logoInitial: name.charAt(0).toUpperCase(),
          google: { connected: false, data: [], previousData: [] },
          meta: { connected: false, data: [], previousData: [] }
      };
      setState(prev => ({
          ...prev,
          clients: [...prev.clients, newClient],
          activeClientId: newClient.id
      }));
      setActiveTab('connect');
  };

  const handleConnect = async (platform: Platform, credentials: any) => {
    setLoading(platform);
    setState(prev => ({ ...prev, error: null }));
    
    try {
        let currentData: DailyMetric[] = [];
        let previousData: DailyMetric[] = [];
        const prevRange = getPreviousRange(state.dateRange.startDate, state.dateRange.endDate);
        const shouldFetchPrevious = state.dateRange.label !== 'Todo Período';

        if (platform === 'meta') {
            const { accountId, token } = credentials;
            const promises = [fetchMetaAdsData(accountId, token, state.dateRange.startDate, state.dateRange.endDate)];
            if(shouldFetchPrevious) promises.push(fetchMetaAdsData(accountId, token, prevRange.start, prevRange.end));
            
            const results = await Promise.all(promises);
            currentData = results[0];
            previousData = shouldFetchPrevious ? results[1] : [];

        } else {
            const { accountId, token, devToken } = credentials;
            const promises = [fetchGoogleAdsData(accountId, token, devToken, state.dateRange.startDate, state.dateRange.endDate)];
             if(shouldFetchPrevious) promises.push(fetchGoogleAdsData(accountId, token, devToken, prevRange.start, prevRange.end));
            
            const results = await Promise.all(promises);
            currentData = results[0];
            previousData = shouldFetchPrevious ? results[1] : [];
        }

        if (currentData.length === 0) {
            alert(`Conexão feita, mas nenhum dado encontrado entre ${state.dateRange.startDate} e ${state.dateRange.endDate}.`);
        }
        
        setState(prev => ({
            ...prev,
            clients: prev.clients.map(client => {
                if (client.id === prev.activeClientId) {
                    return {
                        ...client,
                        [platform]: {
                            connected: true,
                            accountId: credentials.accountId,
                            accessToken: credentials.token, 
                            developerToken: credentials.devToken,
                            data: currentData,
                            previousData: previousData
                        }
                    }
                }
                return client;
            })
        }));
        // Se conectou com sucesso, vai pro dashboard
        if (currentData.length > 0) setActiveTab('dashboard');

    } catch (e: any) {
        console.error(e);
        setState(prev => ({ ...prev, error: e.message }));
    } finally {
        setLoading(null);
    }
  };

  const handleGenerateInsights = async () => {
    if (!activeClient.google.connected && !activeClient.meta.connected) {
        alert("Conecte pelo menos uma plataforma para gerar insights.");
        return;
    }
    setState(prev => ({ ...prev, isGenerating: true }));
    const insights = await generateMarketingInsights(activeClient.google.data, activeClient.meta.data, activeClient.name);
    setState(prev => ({ ...prev, isGenerating: false, insights }));
  };

  // --- Derived State (Aggregations) ---
  
  // Função auxiliar para somar métricas
  const sumMetrics = (data: DailyMetric[]) => {
      return data.reduce((acc, curr) => ({
          spend: acc.spend + curr.spend,
          revenue: acc.revenue + curr.revenue,
          impressions: acc.impressions + curr.impressions,
          clicks: acc.clicks + curr.clicks,
          conversations: acc.conversations + curr.conversations,
          reach: acc.reach + curr.reach, // Soma simples (aproximação para total)
          conversions: acc.conversions + curr.conversions
      }), { spend: 0, revenue: 0, impressions: 0, clicks: 0, conversations: 0, reach: 0, conversions: 0 });
  };

  // Agrega dados para gráficos (apenas período atual)
  const aggregatedData = useMemo(() => {
    const combined = new Map<string, DailyMetric>();
    
    const merge = (data: DailyMetric[]) => {
        data.forEach(d => {
            const existing = combined.get(d.date) || { 
                date: d.date, impressions: 0, clicks: 0, spend: 0, conversions: 0, conversations: 0, reach: 0, revenue: 0 
            };
            combined.set(d.date, {
                date: d.date,
                impressions: existing.impressions + d.impressions,
                clicks: existing.clicks + d.clicks,
                spend: existing.spend + d.spend,
                conversions: existing.conversions + d.conversions,
                conversations: (existing.conversations || 0) + (d.conversations || 0),
                reach: existing.reach + d.reach,
                revenue: existing.revenue + d.revenue
            });
        });
    };

    if (activeClient.google.connected) merge(activeClient.google.data);
    if (activeClient.meta.connected) merge(activeClient.meta.data);

    return Array.from(combined.values()).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  }, [activeClient]);

  // Totais do Período Atual
  const currentTotals = useMemo(() => {
      let totals = { spend: 0, revenue: 0, impressions: 0, clicks: 0, conversations: 0, reach: 0, conversions: 0 };
      if (activeClient.google.connected) {
          const t = sumMetrics(activeClient.google.data);
          totals = { ...totals, spend: totals.spend + t.spend, conversations: totals.conversations + t.conversations, reach: totals.reach + t.reach };
      }
      if (activeClient.meta.connected) {
          const t = sumMetrics(activeClient.meta.data);
          totals = { ...totals, spend: totals.spend + t.spend, conversations: totals.conversations + t.conversations, reach: totals.reach + t.reach };
      }
      return totals;
  }, [activeClient]);

  // Totais do Período Anterior (Para Comparação)
  const previousTotals = useMemo(() => {
      // Se for Todo Período, retornamos zerado, mas trataremos a comparação depois
      if (state.dateRange.label === 'Todo Período') return null;

      let totals = { spend: 0, revenue: 0, impressions: 0, clicks: 0, conversations: 0, reach: 0, conversions: 0 };
      if (activeClient.google.connected) {
          const t = sumMetrics(activeClient.google.previousData);
          totals = { ...totals, spend: totals.spend + t.spend, conversations: totals.conversations + t.conversations, reach: totals.reach + t.reach };
      }
      if (activeClient.meta.connected) {
          const t = sumMetrics(activeClient.meta.previousData);
          totals = { ...totals, spend: totals.spend + t.spend, conversations: totals.conversations + t.conversations, reach: totals.reach + t.reach };
      }
      return totals;
  }, [activeClient, state.dateRange.label]);

  // Cálculo de Variação (%)
  const calculateChange = (current: number, previous: number | null | undefined): number | null => {
      // Se não tem período anterior válido (ex: Todo Período ou erro de fetch), não calculamos
      if (previous === null || previous === undefined) return null;
      
      // Se o período anterior for 0
      if (previous === 0) {
          return current > 0 ? null : 0; // Se tinha 0 e agora tem algo, é 'incalculável' matematicamente para % (ou +infinito). Melhor não mostrar.
      }
      
      return Math.round(((current - previous) / previous) * 100);
  };

  // KPIs Calculados
  const costPerConversation = currentTotals.conversations > 0 ? (currentTotals.spend / currentTotals.conversations) : 0;
  const prevCostPerConversation = previousTotals && previousTotals.conversations > 0 ? (previousTotals.spend / previousTotals.conversations) : 0;
  
  const metrics = {
      spend: {
          value: currentTotals.spend,
          change: calculateChange(currentTotals.spend, previousTotals?.spend)
      },
      conversations: {
          value: currentTotals.conversations > 0 ? currentTotals.conversations : currentTotals.conversions,
          change: calculateChange(currentTotals.conversations, previousTotals?.conversations)
      },
      cpa: {
          value: costPerConversation,
          change: calculateChange(costPerConversation, prevCostPerConversation)
      },
      reach: {
          value: currentTotals.reach,
          change: calculateChange(currentTotals.reach, previousTotals?.reach)
      }
  };

  // Pie chart data
  const spendDistribution = [
    { name: 'Google Ads', value: activeClient.google.data.reduce((sum, d) => sum + d.spend, 0) },
    { name: 'Meta Ads', value: activeClient.meta.data.reduce((sum, d) => sum + d.spend, 0) },
  ].filter(d => d.value > 0);

  const COLORS = ['#4F46E5', '#0EA5E9']; 

  return (
    <div className="flex min-h-screen bg-slate-50 font-sans">
      <AddClientModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onAdd={handleAddClient} />

      {/* Sidebar */}
      <aside className="w-72 bg-white border-r border-slate-200 hidden md:flex flex-col z-20 shadow-[4px_0_24px_rgba(0,0,0,0.02)]">
        <div className="p-6">
            <h1 className="text-2xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-indigo-600 to-purple-600">
                AdFusion
            </h1>
            <p className="text-[11px] uppercase tracking-widest text-slate-400 mt-1 font-semibold">Painel da Agência</p>
        </div>
        
        <ClientSelector 
            clients={state.clients} 
            activeId={state.activeClientId} 
            onSelect={(id) => { setState(prev => ({...prev, activeClientId: id})); setActiveTab('dashboard'); }}
            onAddClient={() => setIsModalOpen(true)}
        />

        <nav className="flex-1 px-4 mt-2">
            <div className="mb-2 px-4 text-xs font-semibold text-slate-400 uppercase tracking-wider">Menu</div>
            <SidebarItem 
                icon={<LayoutDashboard size={18} />} 
                label="Visão Geral" 
                active={activeTab === 'dashboard'} 
                onClick={() => setActiveTab('dashboard')} 
            />
             <SidebarItem 
                icon={<PlugZap size={18} />} 
                label="Conexões de Dados" 
                active={activeTab === 'connect'} 
                onClick={() => setActiveTab('connect')} 
            />
        </nav>

        <div className="p-4 border-t border-slate-100">
            <div className="bg-gradient-to-br from-indigo-900 to-indigo-800 rounded-xl p-4 text-white shadow-lg">
                <div className="flex items-center space-x-2 mb-2">
                    <BrainCircuit size={18} className="text-indigo-300" />
                    <span className="font-semibold text-sm">IA Estratégica</span>
                </div>
                <p className="text-xs text-indigo-200 mb-3 leading-relaxed">
                    Analise os dados reais do cliente <strong>{activeClient.name}</strong> com inteligência Gemini.
                </p>
                <button 
                    onClick={handleGenerateInsights}
                    disabled={state.isGenerating || (!activeClient.google.connected && !activeClient.meta.connected)}
                    className="w-full py-2.5 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center backdrop-blur-sm"
                >
                    {state.isGenerating ? (
                        <span className="flex items-center"><div className="w-3 h-3 border-2 border-white/50 border-t-white rounded-full animate-spin mr-2"></div> Analisando...</span>
                    ) : 'Gerar Relatório'}
                </button>
            </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto h-screen">
        {/* Mobile Header */}
        <div className="md:hidden bg-white p-4 border-b flex justify-between items-center sticky top-0 z-30 shadow-sm">
            <div>
                <span className="font-bold text-indigo-600 block">AdFusion</span>
                <span className="text-xs text-slate-500">{activeClient.name}</span>
            </div>
            <button onClick={() => setActiveTab(activeTab === 'dashboard' ? 'connect' : 'dashboard')} className="text-sm font-medium text-slate-600 border px-3 py-1 rounded-md">
                {activeTab === 'dashboard' ? 'Conexões' : 'Dashboard'}
            </button>
        </div>

        <div className="max-w-7xl mx-auto p-6 md:p-10 pb-20">
            
            {/* Error Message Display */}
            {state.error && (
                <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 text-red-700 rounded-md flex items-start animate-in slide-in-from-top-2">
                    <div className="mr-3 mt-0.5">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" /></svg>
                    </div>
                    <div>
                        <strong className="block font-bold">Erro de Conexão</strong>
                        <p className="text-sm">{state.error}</p>
                        <p className="text-xs mt-2 opacity-80">
                            Nota: Se o erro for de CORS/Network, significa que o navegador bloqueou a conexão direta com a API.
                            Verifique se seu token é válido e tem permissões adequadas.
                        </p>
                    </div>
                </div>
            )}

            {/* Loading Overlay */}
            {loading && (
                <div className="fixed inset-0 bg-white/50 z-40 flex items-center justify-center backdrop-blur-sm">
                    <div className="bg-white px-6 py-4 rounded-xl shadow-xl border flex items-center space-x-3">
                        <div className="w-5 h-5 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                        <span className="font-medium text-slate-700">Atualizando dados...</span>
                    </div>
                </div>
            )}

            {activeTab === 'connect' && (
                <div className="space-y-6 animate-in fade-in zoom-in duration-300 max-w-4xl mx-auto">
                    <div className="mb-8">
                        <div className="flex items-center space-x-3 mb-2">
                             <div className="w-10 h-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold text-lg">
                                {activeClient.logoInitial}
                             </div>
                            <h2 className="text-2xl font-bold text-slate-800">Conexões: {activeClient.name}</h2>
                        </div>
                        <p className="text-slate-500">Configure as credenciais reais das APIs. Nenhum dado é salvo permanentemente.</p>
                    </div>
                    
                    <div className="grid gap-6">
                        <PlatformConnector 
                            platform="google" 
                            isConnected={activeClient.google.connected} 
                            onConnect={handleConnect}
                            isLoading={loading === 'google'}
                        />
                         <PlatformConnector 
                            platform="meta" 
                            isConnected={activeClient.meta.connected} 
                            onConnect={handleConnect}
                            isLoading={loading === 'meta'}
                        />
                    </div>
                    
                    <div className="mt-8 bg-blue-50 border border-blue-200 rounded-lg p-4 text-sm text-blue-800 flex items-start">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-2 flex-shrink-0 text-blue-600" viewBox="0 0 20 20" fill="currentColor">
                            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                        </svg>
                        <div>
                            <p className="font-bold mb-1">Requisitos para Conexão Real:</p>
                            <ul className="list-disc ml-4 space-y-1 text-blue-700/80">
                                <li><strong>Meta Ads:</strong> Requer <code>act_ACCOUNT_ID</code> e um Access Token com permissão <code>ads_read</code> e <code>read_insights</code>.</li>
                                <li><strong>Google Ads:</strong> Requer <code>Customer ID</code>, <code>Developer Token</code> e um <code>OAuth Access Token</code> válido.</li>
                            </ul>
                        </div>
                    </div>
                </div>
            )}

            {activeTab === 'dashboard' && (
                <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                    
                    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                        <div>
                            <div className="flex items-center space-x-2 text-slate-500 mb-1">
                                <span className="text-xs font-semibold uppercase tracking-wider bg-slate-100 px-2 py-0.5 rounded text-slate-600">
                                    {activeClient.name}
                                </span>
                            </div>
                            <h2 className="text-3xl font-bold text-slate-800">Performance Geral</h2>
                        </div>
                        
                        {/* Date Range Selector */}
                        <DateRangeSelector 
                            currentRange={state.dateRange} 
                            onChange={updateDateRange} 
                        />
                    </div>

                    {(!activeClient.google.connected && !activeClient.meta.connected) ? (
                         <div className="text-center py-20 bg-white rounded-3xl border border-dashed border-slate-300">
                            <div className="mx-auto w-20 h-20 bg-indigo-50 rounded-full flex items-center justify-center text-indigo-400 mb-6">
                                <PlugZap size={40} />
                            </div>
                            <h3 className="text-xl font-bold text-slate-800 mb-2">Aguardando Conexão</h3>
                            <p className="text-slate-500 max-w-md mx-auto mb-8">
                                Conecte as contas de anúncio do <strong>{activeClient.name}</strong> para visualizar os dados em tempo real.
                            </p>
                            <button 
                                onClick={() => setActiveTab('connect')}
                                className="inline-flex items-center px-6 py-3 bg-indigo-600 text-white font-medium rounded-lg hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-200"
                            >
                                <PlugZap className="mr-2" size={18} />
                                Configurar Integração
                            </button>
                         </div>
                    ) : (
                        <>
                            {/* KPI Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <MetricCard 
                                    title="Investimento Total" 
                                    value={formatCurrencyValue(metrics.spend.value)} 
                                    prefix="R$ " 
                                    change={metrics.spend.change} 
                                    icon={<DollarSign size={20} />}
                                    comparisonText="vs período anterior"
                                />
                                <MetricCard 
                                    title="Conversas / Resultados" 
                                    value={formatNumber(metrics.conversations.value)} 
                                    change={metrics.conversations.change} 
                                    icon={<BarChart3 size={20} />}
                                    comparisonText="vs período anterior"
                                />
                                <MetricCard 
                                    title="Custo por Conversa" 
                                    value={formatCurrencyValue(metrics.cpa.value)} 
                                    prefix="R$ "
                                    change={metrics.cpa.change} 
                                    icon={<TrendingUp size={20} />}
                                    comparisonText="vs período anterior"
                                    inverseColor={true} // Aumento de CPA é ruim (vermelho)
                                />
                                <MetricCard 
                                    title="Alcance Acumulado" 
                                    value={formatNumber(metrics.reach.value)} 
                                    change={metrics.reach.change} 
                                    icon={<MousePointerClick size={20} />}
                                    comparisonText="vs período anterior"
                                />
                            </div>

                            {/* Charts Section */}
                            <div className="grid lg:grid-cols-3 gap-6">
                                <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-100">
                                    <div className="flex justify-between items-center mb-6">
                                        <h3 className="text-lg font-bold text-slate-800">Evolução Diária</h3>
                                        <div className="flex items-center space-x-4 text-xs">
                                            <div className="flex items-center"><span className="w-3 h-3 rounded-full bg-indigo-600 mr-2"></span>Conversas/Resultados</div>
                                            <div className="flex items-center"><span className="w-3 h-3 rounded-full bg-rose-500 mr-2"></span>Investimento</div>
                                        </div>
                                    </div>
                                    <div className="h-[320px] w-full">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <AreaChart data={aggregatedData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                                <defs>
                                                    <linearGradient id="colorConv" x1="0" y1="0" x2="0" y2="1">
                                                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.1}/>
                                                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0}/>
                                                    </linearGradient>
                                                </defs>
                                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                                <XAxis 
                                                    dataKey="date" 
                                                    tickFormatter={(str) => {
                                                        const date = new Date(str);
                                                        return `${date.getDate()}/${date.getMonth()+1}`;
                                                    }}
                                                    stroke="#94a3b8" 
                                                    fontSize={12}
                                                    tickLine={false}
                                                    axisLine={false}
                                                    dy={10}
                                                />
                                                <YAxis 
                                                    yAxisId="left"
                                                    stroke="#94a3b8" 
                                                    fontSize={12} 
                                                    tickLine={false} 
                                                    axisLine={false}
                                                />
                                                <YAxis 
                                                    yAxisId="right"
                                                    orientation="right"
                                                    stroke="#f43f5e" 
                                                    fontSize={12} 
                                                    tickLine={false} 
                                                    axisLine={false}
                                                    tickFormatter={(value) => `R$${value}`}
                                                />
                                                <Tooltip 
                                                    contentStyle={{ backgroundColor: '#fff', borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                                                    itemStyle={{ fontSize: '13px', fontWeight: 500 }}
                                                    labelStyle={{ color: '#64748b', marginBottom: '4px' }}
                                                    formatter={(value: any, name: string) => {
                                                        if(name.includes('Investimento')) return [`R$ ${value.toFixed(2)}`, name];
                                                        return [value, name];
                                                    }}
                                                />
                                                <Area yAxisId="left" type="monotone" dataKey="conversations" stroke="#4F46E5" strokeWidth={3} fillOpacity={1} fill="url(#colorConv)" name="Conversas" />
                                                <Line yAxisId="right" type="monotone" dataKey="spend" stroke="#f43f5e" strokeWidth={2} dot={false} name="Investimento (R$)" />
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    </div>
                                </div>

                                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-100 flex flex-col">
                                    <h3 className="text-lg font-bold text-slate-800 mb-2">Share de Investimento</h3>
                                    <div className="flex-1 min-h-[250px] relative">
                                        <ResponsiveContainer width="100%" height="100%">
                                            <PieChart>
                                                <Pie
                                                    data={spendDistribution}
                                                    cx="50%"
                                                    cy="50%"
                                                    innerRadius={60}
                                                    outerRadius={80}
                                                    paddingAngle={5}
                                                    dataKey="value"
                                                    stroke="none"
                                                >
                                                    {spendDistribution.map((entry, index) => (
                                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                                    ))}
                                                </Pie>
                                                <Tooltip formatter={(value: number) => formatBRL(value)} />
                                                <Legend verticalAlign="bottom" height={36}/>
                                            </PieChart>
                                        </ResponsiveContainer>
                                        {spendDistribution.length === 0 && (
                                            <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-sm">
                                                Sem dados
                                            </div>
                                        )}
                                    </div>
                                    
                                    {/* Mini table summary */}
                                    <div className="mt-4 space-y-3">
                                        {activeClient.google.connected && (
                                            <div className="flex justify-between items-center text-sm">
                                                <div className="flex items-center">
                                                    <div className="w-2 h-2 rounded-full bg-[#4F46E5] mr-2"></div>
                                                    <span className="text-slate-600">Google Ads</span>
                                                </div>
                                                <span className="font-semibold text-slate-800">{formatBRL(activeClient.google.data.reduce((a,b)=>a+b.spend,0))}</span>
                                            </div>
                                        )}
                                        {activeClient.meta.connected && (
                                            <div className="flex justify-between items-center text-sm">
                                                <div className="flex items-center">
                                                    <div className="w-2 h-2 rounded-full bg-[#0EA5E9] mr-2"></div>
                                                    <span className="text-slate-600">Meta Ads</span>
                                                </div>
                                                <span className="font-semibold text-slate-800">{formatBRL(activeClient.meta.data.reduce((a,b)=>a+b.spend,0))}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                            
                            {/* AI Insights Section */}
                            {state.insights && (
                                <div className="bg-white border-l-4 border-indigo-600 rounded-r-xl p-8 shadow-md animate-in fade-in duration-700 relative overflow-hidden">
                                     <div className="absolute top-0 right-0 p-4 opacity-5">
                                        <BrainCircuit size={100} />
                                    </div>
                                    <div className="flex items-center space-x-3 mb-6 relative z-10">
                                        <div className="p-2 bg-indigo-50 rounded-lg">
                                            <BrainCircuit className="text-indigo-600" size={24} />
                                        </div>
                                        <div>
                                            <h3 className="text-xl font-bold text-slate-800">Análise Estratégica do Gemini</h3>
                                            <p className="text-xs text-slate-500">Baseado nos dados reais de {activeClient.name}</p>
                                        </div>
                                    </div>
                                    <div className="prose prose-indigo prose-sm max-w-none relative z-10">
                                        <div className="whitespace-pre-line text-slate-700 leading-relaxed text-base">
                                            {state.insights}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}
        </div>
      </main>
    </div>
  );
};

export default App;
