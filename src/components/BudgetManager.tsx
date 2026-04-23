/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useMemo, useEffect, ChangeEvent, Fragment } from "react";
import { 
  Plus, 
  Trash2, 
  Save, 
  BarChart3, 
  PieChart, 
  Download, 
  FileJson, 
  FileSpreadsheet,
  FileText,
  BrainCircuit,
  Calculator,
  ChevronRight,
  Store,
  Box,
  TrendingDown,
  Sparkles,
  Upload,
  Info,
  Search,
  Package,
  ShoppingCart,
  History,
  Clock
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle,
  CardFooter
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger,
  DialogFooter
} from "@/components/ui/dialog";
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  Cell,
  PieChart as RePieChart,
  Pie
} from "recharts";
import { Budget, BudgetProduct, AISummary, InventoryItem } from "../types";
import { analyzeBudget } from "../services/aiService";
import { exportToCSV, exportToJSON, exportToExcel, exportToPDF, exportRequestPDF } from "../lib/exportUtils";
import { parseExcelBudget } from "../lib/importUtils";
import { INVENTORY } from "../constants/inventory";
import { cn } from "@/lib/utils";
import React, { useRef } from "react";

export default function BudgetManager() {
  const [budget, setBudget] = useState<Budget>({
    id: "1",
    title: "Orçamento Laboratório Biomed",
    createdAt: Date.now(),
    products: [
      { id: "p1", name: "Papel A4 (Caixa)", quantity: 5, prices: [{ resellerName: "Revendedor A", price: 150 }, { resellerName: "Revendedor B", price: 145 }] },
      { id: "p2", name: "Tonner HP", quantity: 2, prices: [{ resellerName: "Revendedor A", price: 80 }, { resellerName: "Revendedor B", price: 95 }] }
    ],
    resellers: ["Revendedor A", "Revendedor B"]
  });

  const [aiSummary, setAiSummary] = useState<AISummary | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [activeTab, setActiveTab] = useState("edit");
  const [editorMode, setEditorMode] = useState<"registration" | "comparison">("registration");
  const [inventorySearch, setInventorySearch] = useState("");
  const [inventoryQuantities, setInventoryQuantities] = useState<Record<string, number | string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [history, setHistory] = useState<Budget[]>(() => {
    const saved = localStorage.getItem("budgetHistory");
    return saved ? JSON.parse(saved) : [];
  });
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [saveName, setSaveName] = useState("");

  useEffect(() => {
    localStorage.setItem("budgetHistory", JSON.stringify(history));
  }, [history]);

  const handleSaveBudget = () => {
    if (!saveName.trim()) return;
    const newBudget = {
      ...budget,
      id: `budget-${Date.now()}`,
      title: saveName,
      createdAt: Date.now()
    };
    setHistory(prev => [newBudget, ...prev]);
    setIsSaveModalOpen(false);
    setSaveName("");
    setActiveTab("history");
  };

  const loadBudget = (id: string) => {
    const found = history.find(b => b.id === id);
    if (found) {
      setBudget(found);
      setActiveTab("edit");
    }
  };

  const deleteHistoryItem = (id: string) => {
    if(confirm("Tem certeza que deseja excluir este orçamento do histórico?")) {
      setHistory(prev => prev.filter(b => b.id !== id));
    }
  };

  const filteredInventory = useMemo(() => {
    if (!inventorySearch) return INVENTORY;
    const search = inventorySearch.toLowerCase();
    return INVENTORY.filter(item => 
      item.id.toLowerCase().includes(search) || 
      item.name.toLowerCase().includes(search)
    );
  }, [inventorySearch]);

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const data = await parseExcelBudget(file);
      if (data.products && data.resellers) {
        setBudget(prev => ({
          ...prev,
          products: data.products!,
          resellers: data.resellers!
        }));
        // Reset analysis when new data imported
        setAiSummary(null);
      }
    } catch (error) {
      console.error("Erro ao importar Excel:", error);
      alert("Erro ao importar planilha. Verifique o formato.");
    }
    // Reset input value to allow re-uploading same file
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  // Calculations
  const resellerTotals = useMemo(() => {
    return budget.resellers.map(reseller => {
      const total = budget.products.reduce((acc, product) => {
        const p = product.prices?.find(pr => pr?.resellerName === reseller);
        return acc + (p ? (p.price || 0) * (product.quantity || 0) : 0);
      }, 0);
      return { name: reseller, total };
    });
  }, [budget]);

  const bestDealTotal = useMemo(() => {
    return budget.products.reduce((acc, product) => {
      const prices = product.prices?.map(p => p.price) || [];
      const minPrice = prices.length > 0 ? Math.min(...prices) : 0;
      return acc + (minPrice * product.quantity);
    }, 0);
  }, [budget]);

  const worstDealTotal = useMemo(() => {
    return budget.products.reduce((acc, product) => {
      const prices = product.prices?.map(p => p.price) || [];
      const maxPrice = prices.length > 0 ? Math.max(...prices) : 0;
      return acc + (maxPrice * product.quantity);
    }, 0);
  }, [budget]);

  const potentialSavings = worstDealTotal - bestDealTotal;

  // Handlers
  const addProduct = () => {
    const newProduct: BudgetProduct = {
      id: Math.random().toString(36).substr(2, 9),
      name: "Novo Produto",
      quantity: 1,
      prices: budget.resellers.map(r => ({ resellerName: r, price: 0 }))
    };
    setBudget(prev => ({ ...prev, products: [...prev.products, newProduct] }));
  };

  const removeProduct = (id: string) => {
    setBudget(prev => ({ 
      ...prev, 
      products: prev.products.filter(p => p.id !== id) 
    }));
  };

  const updateProduct = (id: string, field: keyof BudgetProduct, value: string | number) => {
    setBudget(prev => ({
      ...prev,
      products: prev.products.map(p => p.id === id ? { ...p, [field]: value } : p)
    }));
  };

  const updatePrice = (productId: string, resellerName: string, price: number) => {
    setBudget(prev => ({
      ...prev,
      products: prev.products.map(p => {
        if (p.id === productId) {
          const prices = p.prices || [];
          const newPrices = prices.map(pr => 
            pr?.resellerName === resellerName ? { ...pr, price } : pr
          );
          return { ...p, prices: newPrices };
        }
        return p;
      })
    }));
  };

  const addReseller = (name: string) => {
    if (!name || budget.resellers.includes(name)) return;
    setBudget(prev => ({
      ...prev,
      resellers: [...prev.resellers, name],
      products: prev.products.map(p => ({
        ...p,
        prices: [...p.prices, { resellerName: name, price: 0 }]
      }))
    }));
  };

  const addInventoryToBudget = (item: InventoryItem) => {
    const rawQty = inventoryQuantities[item.id];
    const qty = typeof rawQty === 'number' ? rawQty : parseInt(rawQty as string) || 1;
    
    const newProduct: BudgetProduct = {
      id: `inv-${item.id}-${Date.now()}`,
      name: `${item.id} - ${item.name}`,
      quantity: Math.max(1, qty),
      prices: budget.resellers.map(r => ({ resellerName: r, price: 0 }))
    };
    setBudget(prev => ({
      ...prev,
      products: [...prev.products, newProduct]
    }));
    // Reset qty after adding
    setInventoryQuantities(prev => ({ ...prev, [item.id]: "" }));
    // Optional: show feedback or switch tab
    // setActiveTab("edit");
  };

  const updateInventoryQty = (id: string, val: string) => {
    // Just store what the user typed so they can clear it or type freely
    setInventoryQuantities(prev => ({ ...prev, [id]: val }));
  };

  const removeReseller = (name: string) => {
    setBudget(prev => ({
      ...prev,
      resellers: prev.resellers.filter(r => r !== name),
      products: prev.products.map(p => ({
        ...p,
        prices: p.prices.filter(pr => pr.resellerName !== name)
      }))
    }));
  };

  const handleAIAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      const summary = await analyzeBudget(budget);
      setAiSummary(summary);
      setActiveTab("dashboard");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const COLORS = ['#6366f1', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6'];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#1A1A1A] font-sans selection:bg-primary/20">
      {/* Header */}
      <header className="sticky top-0 z-40 w-full border-b border-primary/10 bg-[#003B95] text-white shadow-lg">
        <div className="container mx-auto px-4 h-20 flex items-center justify-between">
          <motion.div 
            initial="hidden"
            animate="visible"
            variants={{
              visible: { transition: { staggerChildren: 0.15 } }
            }}
            className="flex items-center gap-4"
          >
            <div className="flex items-center">
              <motion.div 
                variants={{
                  hidden: { scale: 0, opacity: 0 },
                  visible: { scale: 1, opacity: 1, transition: { type: "spring", stiffness: 200, damping: 15 } }
                }}
                className="relative flex items-center justify-center w-12 h-12 bg-white rounded-full shadow-lg border-2 border-white overflow-hidden"
              >
                <span className="text-[#003B95] font-black text-xl tracking-tighter">Bio</span>
              </motion.div>
              <motion.div 
                variants={{
                  hidden: { opacity: 0 },
                  visible: { opacity: 1, transition: { staggerChildren: 0.1 } }
                }}
                className="flex flex-col ml-2"
              >
                <motion.span 
                  variants={{
                    hidden: { opacity: 0, x: -10 },
                    visible: { opacity: 0.8, x: 0 }
                  }}
                  className="text-[10px] font-bold tracking-[0.15em] opacity-80 leading-none mb-1"
                >
                  LABORATÓRIO
                </motion.span>
                <div className="flex items-baseline overflow-hidden">
                  <motion.span 
                    variants={{
                      hidden: { y: 20, opacity: 0 },
                      visible: { y: 0, opacity: 1, transition: { type: "spring", stiffness: 100 } }
                    }}
                    className="text-2xl font-black tracking-tighter leading-none"
                  >
                    Med
                  </motion.span>
                </div>
                <motion.span 
                  variants={{
                    hidden: { opacity: 0 },
                    visible: { opacity: 0.7 }
                  }}
                  className="text-[9px] font-medium opacity-70 leading-none mt-1"
                >
                  ANÁLISES CLÍNICAS
                </motion.span>
              </motion.div>
            </div>
          </motion.div>
          
          <div className="flex items-center gap-3 no-print">
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleFileUpload} 
              accept=".xlsx, .xls, .csv" 
              className="hidden" 
            />
            
            <Dialog>
              <DialogTrigger
                render={
                  <Button variant="outline" size="sm" className="hidden sm:flex items-center gap-2 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white transition-all">
                    <Upload className="w-4 h-4" />
                    Importar Excel
                  </Button>
                }
              />
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Importar do Excel</DialogTitle>
                  <DialogDescription>
                    Siga o modelo para que o sistema identifique os dados corretamente:
                  </DialogDescription>
                </DialogHeader>
                <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 text-xs font-mono space-y-2">
                  <p>Coluna A: Nome do Produto</p>
                  <p>Coluna B: Quantidade</p>
                  <p>Coluna C em diante: Nome do Revendedor (Cabeçalho)</p>
                  <div className="mt-4 border-t pt-2 opacity-50">
                    Exemplo:<br/>
                    Produto | Qtd | Loja A | Loja B<br/>
                    Papel A4 | 5 | 150.00 | 145.00
                  </div>
                </div>
                <DialogFooter className="flex gap-2 justify-end">
                   <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
                     Selecionar Arquivo
                   </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => exportToPDF(budget.products, budget.resellers)}
              className="hidden lg:flex items-center gap-2 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white transition-all"
            >
              <FileText className="w-4 h-4" />
              Relatório PDF
            </Button>

            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => exportToCSV(budget.products, budget.resellers)}
              className="hidden lg:flex items-center gap-2 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white transition-all"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Exportar CSV
            </Button>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => exportToExcel(budget.products, budget.resellers)}
              className="hidden sm:flex items-center gap-2 border-sky-400/50 bg-sky-900/20 text-sky-200 hover:bg-sky-400 hover:text-sky-950 transition-all font-bold"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Solicitar Cotação (Excel)
            </Button>

            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => exportToJSON(budget)}
              className="hidden xl:flex items-center gap-2 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white transition-all"
            >
              <FileJson className="w-4 h-4" />
              Salvar JSON
            </Button>

            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => window.print()}
              className="hidden sm:flex items-center gap-2 border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white transition-all"
            >
              <Download className="w-4 h-4" />
              Imprimir
            </Button>

            <Button 
              size="sm" 
              onClick={handleAIAnalysis}
              disabled={isAnalyzing}
              className="bg-sky-400 hover:bg-sky-500 text-[#003B95] font-bold shadow-lg shadow-sky-900/20 items-center gap-2 border-none"
            >
              {isAnalyzing ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <BrainCircuit className="w-4 h-4" />
              )}
              Análise IA
            </Button>

            <Dialog open={isSaveModalOpen} onOpenChange={setIsSaveModalOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white font-bold shadow-lg shadow-emerald-900/20 items-center gap-2 border-none">
                  <Save className="w-4 h-4" />
                  Salvar
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Salvar Orçamento</DialogTitle>
                  <DialogDescription>
                    Dê um nome para este orçamento para encontrá-lo facilmente no histórico.
                  </DialogDescription>
                </DialogHeader>
                <div className="py-4">
                  <Input
                    placeholder="Ex: Cotação Final Junho 2026..."
                    value={saveName}
                    onChange={(e) => setSaveName(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSaveBudget()}
                    autoFocus
                  />
                </div>
                <DialogFooter>
                  <Button variant="outline" onClick={() => setIsSaveModalOpen(false)}>Cancelar</Button>
                  <Button onClick={handleSaveBudget} className="bg-[#003B95] text-white">Salvar no Histórico</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 max-w-7xl">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.6 }}
        >
          {/* Title Section */}
          <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div>
              <Badge variant="secondary" className="mb-2 bg-primary/10 text-primary hover:bg-primary/20 border-none">
                Analisador Financeiro
              </Badge>
              <h2 className="text-3xl font-bold text-slate-900 font-heading tracking-tight">{budget.title}</h2>
              <p className="text-slate-500 mt-1">Compare preços e encontre a melhor oportunidade de compra.</p>
            </div>
            
            <div className="flex bg-white border border-slate-200 rounded-xl p-1 shadow-sm no-print">
              <button 
                onClick={() => setActiveTab("edit")}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 cursor-pointer",
                  activeTab === "edit" ? "bg-[#003B95] text-white shadow-md scale-105" : "text-slate-500 hover:text-[#003B95]"
                )}
              >
                Editor
              </button>
              <button 
                onClick={() => setActiveTab("dashboard")}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 cursor-pointer",
                  activeTab === "dashboard" ? "bg-[#003B95] text-white shadow-md scale-105" : "text-slate-500 hover:text-[#003B95]"
                )}
              >
                Dashboards
              </button>
              <button 
                onClick={() => setActiveTab("inventory")}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 cursor-pointer",
                  activeTab === "inventory" ? "bg-[#003B95] text-white shadow-md scale-105" : "text-slate-500 hover:text-[#003B95]"
                )}
              >
                Produtos
              </button>
              <button 
                onClick={() => setActiveTab("history")}
                className={cn(
                  "px-4 py-2 rounded-lg text-sm font-bold transition-all duration-200 cursor-pointer",
                  activeTab === "history" ? "bg-[#003B95] text-white shadow-md scale-105" : "text-slate-500 hover:text-[#003B95]"
                )}
              >
                Histórico
              </button>
            </div>
          </div>
        </motion.div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.3 }}
            >
              <TabsContent value="edit" className="mt-0 outline-none">
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                  {/* Sidebar / Resellers */}
                  <div className="lg:col-span-1 space-y-6">
                    <Card className="border-slate-200 shadow-sm overflow-hidden">
                      <CardHeader className="bg-slate-50/50">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <Plus className="w-4 h-4 text-slate-400" />
                          Modo de Trabalho
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6 space-y-2">
                        <Button 
                          variant={editorMode === "registration" ? "default" : "outline"} 
                          className={cn(
                            "w-full justify-start gap-2 h-11 font-bold",
                            editorMode === "registration" ? "bg-[#003B95] text-white" : "text-[#003B95] border-[#003B95]/20"
                          )}
                          onClick={() => setEditorMode("registration")}
                        >
                          <ShoppingCart className="w-4 h-4" />
                          1. Cadastro de Pedido
                        </Button>
                        <Button 
                          variant={editorMode === "comparison" ? "default" : "outline"} 
                          className={cn(
                            "w-full justify-start gap-2 h-11 font-bold",
                            editorMode === "comparison" ? "bg-[#003B95] text-white" : "text-[#003B95] border-[#003B95]/20"
                          )}
                          onClick={() => setEditorMode("comparison")}
                        >
                          <BarChart3 className="w-4 h-4" />
                          2. Comparar Preços
                        </Button>
                        <p className="text-[10px] text-slate-400 mt-4 px-1 leading-relaxed">
                          {editorMode === "registration" 
                            ? "Use este modo para montar sua lista de itens antes de enviar para os fornecedores." 
                            : "Use este modo após receber os preços para identificar a melhor oferta."}
                        </p>
                      </CardContent>
                    </Card>

                    {editorMode === "comparison" && (
                      <Card className="bg-[#001D4A] text-white border-none shadow-xl">
                        <CardContent className="pt-6">
                          <div className="flex items-start justify-between mb-4">
                            <div className="p-2 bg-white/10 rounded-lg">
                              <TrendingDown className="w-5 h-5 text-sky-300" />
                            </div>
                            <Badge className="bg-sky-500/30 text-sky-100 border-none">Economia</Badge>
                          </div>
                          <p className="text-sm text-sky-300 font-medium">Potencial de economia total</p>
                          <h3 className="text-3xl font-bold mt-1">
                            R$ {potentialSavings.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </h3>
                          <p className="text-xs text-sky-400 mt-2">Comparando o mais caro com o mais barato por item.</p>
                        </CardContent>
                      </Card>
                    )}
                    
                    <Card className="border-slate-200 shadow-sm overflow-hidden">
                      <CardHeader className="bg-slate-50/50">
                        <CardTitle className="text-sm font-semibold flex items-center gap-2">
                          <Store className="w-4 h-4 text-slate-400" />
                          Revendedores
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6 space-y-4">
                        <div className="space-y-2">
                          {budget.resellers.map(reseller => (
                            <div key={reseller} className="flex items-center justify-between group p-2 rounded-lg hover:bg-slate-50">
                              <span className="text-sm font-medium">{reseller}</span>
                              <Button 
                                variant="ghost" 
                                size="icon" 
                                className="h-8 w-8 text-slate-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                onClick={() => removeReseller(reseller)}
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                        <div className="pt-4 border-t border-slate-100">
                          <form onSubmit={(e) => {
                            e.preventDefault();
                            const input = e.currentTarget.elements.namedItem("reseller") as HTMLInputElement;
                            addReseller(input.value);
                            input.value = "";
                          }} className="flex gap-2">
                            <Input name="reseller" placeholder="Novo Revendedor..." className="h-9" />
                            <Button type="submit" size="sm" variant="secondary">Add</Button>
                          </form>
                        </div>
                      </CardContent>
                    </Card>

                    <Card className="bg-[#001D4A] text-white border-none shadow-xl">
                      <CardContent className="pt-6">
                        <div className="flex items-start justify-between mb-4">
                          <div className="p-2 bg-white/10 rounded-lg">
                            <TrendingDown className="w-5 h-5 text-sky-300" />
                          </div>
                          <Badge className="bg-sky-500/30 text-sky-100 border-none">Economia</Badge>
                        </div>
                        <p className="text-sm text-sky-300 font-medium">Potencial de economia total</p>
                        <h3 className="text-3xl font-bold mt-1">
                          R$ {potentialSavings.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </h3>
                        <p className="text-xs text-sky-400 mt-2">Comparando o mais caro com o mais barato por item.</p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* Main Table */}
                  <div className="lg:col-span-3">
                    <Card className="border-slate-200 shadow-sm overflow-hidden">
                      <CardHeader className="flex flex-row items-center justify-between space-y-2 pb-4 border-b bg-slate-50/50">
                        <div>
                          <CardTitle className="text-lg font-bold font-heading text-[#003B95]">
                            {editorMode === "registration" ? "Lista de Solicitação" : "Tabela de Comparação"}
                          </CardTitle>
                          <CardDescription>
                            {editorMode === "registration" 
                              ? "Itens selecionados para envio de cotação." 
                              : "Insira os valores recebidos em cada cotação."}
                          </CardDescription>
                        </div>
                        <div className="flex gap-2">
                          {editorMode === "registration" && (
                            <>
                              <Button 
                                onClick={() => exportToExcel(budget.products, budget.resellers)} 
                                variant="outline" 
                                size="sm" 
                                className="gap-2 border-emerald-500 text-emerald-600 hover:bg-emerald-50 font-bold"
                              >
                                <FileSpreadsheet className="w-4 h-4" />
                                Exportar Planilha
                              </Button>
                              <Button 
                                onClick={() => exportRequestPDF(budget.products)} 
                                variant="outline" 
                                size="sm" 
                                className="gap-2 border-red-500 text-red-600 hover:bg-red-50 font-bold"
                              >
                                <FileText className="w-4 h-4" />
                                PDF de Solicitação
                              </Button>
                            </>
                          )}
                          <Button onClick={addProduct} variant="outline" size="sm" className="gap-2 border-[#003B95] text-[#003B95] hover:bg-[#003B95] hover:text-white transition-all">
                            <Plus className="w-4 h-4" />
                            Novo Item
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="p-0">
                        <div className="overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow className="hover:bg-transparent bg-slate-50 border-b-0">
                                <TableHead rowSpan={editorMode === "registration" ? 1 : 2} className="w-[350px] border-r bg-[#003B95] text-white font-bold text-center uppercase tracking-wider">PRODUTO</TableHead>
                                <TableHead rowSpan={editorMode === "registration" ? 1 : 2} className="w-[100px] border-r bg-slate-600 text-white font-bold text-center uppercase tracking-wider">QTD</TableHead>
                                {editorMode === "comparison" && budget.resellers.map((reseller, idx) => (
                                  <React.Fragment key={`${reseller}-${idx}`}>
                                    <TableHead colSpan={2} className={cn(
                                      "text-center border-r text-white font-bold uppercase tracking-wider",
                                      idx % 3 === 0 ? "bg-slate-400" : idx % 3 === 1 ? "bg-sky-500" : "bg-red-500"
                                    )}>
                                      {reseller}
                                    </TableHead>
                                  </React.Fragment>
                                ))}
                                <TableHead rowSpan={editorMode === "registration" ? 1 : 2} className="w-[50px]"></TableHead>
                              </TableRow>
                              {editorMode === "comparison" && (
                                <TableRow className="hover:bg-transparent bg-slate-50">
                                  {budget.resellers.map((reseller, idx) => (
                                    <React.Fragment key={`${reseller}-sub-${idx}`}>
                                      <TableHead className="text-center font-bold text-[10px] bg-slate-100/50 border-r py-1">UNT</TableHead>
                                      <TableHead className="text-center font-bold text-[10px] bg-slate-100/50 border-r py-1">TOTAL</TableHead>
                                    </React.Fragment>
                                  ))}
                                </TableRow>
                              )}
                            </TableHeader>
                            <TableBody>
                              {budget.products.map(product => (
                                <TableRow key={product.id} className="group hover:bg-slate-50/80 transition-colors">
                                  <TableCell className="border-r py-1">
                                    <div className="flex items-center gap-2">
                                      <Badge variant="outline" className="text-[10px] bg-slate-100 text-slate-500 border-none font-mono">
                                        ID
                                      </Badge>
                                      <Input 
                                        value={product.name} 
                                        onChange={(e) => updateProduct(product.id, "name", e.target.value)}
                                        className="border-none shadow-none focus-visible:ring-1 focus-visible:ring-indigo-100 h-8 px-2 font-medium text-sm w-full"
                                      />
                                    </div>
                                  </TableCell>
                                  <TableCell className="border-r py-1 text-center">
                                    <Input 
                                      type="number" 
                                      value={product.quantity} 
                                      onChange={(e) => updateProduct(product.id, "quantity", parseInt(e.target.value) || 0)}
                                      className="border-none shadow-none focus-visible:ring-1 h-8 px-2 text-center text-sm font-bold w-20 mx-auto"
                                    />
                                  </TableCell>
                                  {editorMode === "comparison" && budget.resellers.map((reseller, idx) => {
                                    const priceInfo = product.prices?.find(p => p?.resellerName === reseller);
                                    const price = priceInfo?.price || 0;
                                    const subtotal = price * (product.quantity || 0);

                                    const validPrices = product.prices?.map(p => p?.price).filter(p => typeof p === 'number') || [];
                                    const minPrice = validPrices.length > 0 ? Math.min(...validPrices) : 0;
                                    const isLowest = price === minPrice && price > 0;

                                    return (
                                      <React.Fragment key={`${product.id}-${reseller}-${idx}`}>
                                        <TableCell className={cn(
                                          "text-right border-r py-1 px-3 text-xs font-medium min-w-[90px]",
                                          isLowest && "text-emerald-700 font-bold bg-emerald-50/50"
                                        )}>
                                          R$ {price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                        </TableCell>
                                        <TableCell className={cn(
                                          "text-right border-r py-1 px-3 font-mono text-[11px] bg-slate-50/30 min-w-[100px]",
                                          isLowest && "text-emerald-700 font-bold bg-emerald-50/80"
                                        )}>
                                          R$ {subtotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                        </TableCell>
                                      </React.Fragment>
                                    );
                                  })}
                                  <TableCell className="py-1">
                                    <Button 
                                      variant="ghost" 
                                      size="icon" 
                                      className="h-8 w-8 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                      onClick={() => removeProduct(product.id)}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                            <tfoot className="bg-slate-900 text-white font-bold">
                              <tr>
                                <TableCell colSpan={2} className="text-right uppercase text-xs tracking-wider border-r py-2">Totais por Revendedor</TableCell>
                                {budget.resellers.map((reseller, idx) => {
                                  const total = resellerTotals.find(r => r.name === reseller)?.total || 0;
                                  return (
                                    <React.Fragment key={`${reseller}-footer-${idx}`}>
                                      <TableCell colSpan={2} className="text-center font-mono py-2 text-sm border-r">
                                        R$ {total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                      </TableCell>
                                    </React.Fragment>
                                  );
                                })}
                                <TableCell />
                              </tr>
                            </tfoot>
                          </Table>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="dashboard" className="mt-0 outline-none">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Summary Cards */}
                  <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
                    <Card className="border-indigo-100 bg-indigo-50/30">
                      <CardHeader className="pb-2">
                        <CardDescription className="text-indigo-600 font-medium">Melhor Total Unificado</CardDescription>
                        <CardTitle className="text-2xl flex items-center gap-2">
                          <Store className="w-6 h-6 text-indigo-600" />
                          {resellerTotals.length > 0 
                            ? resellerTotals.reduce((prev, curr) => prev.total < curr.total ? prev : curr).name 
                            : "Nenhum"}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-3xl font-bold">
                          R$ {Math.min(...resellerTotals.map(r => r.total)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="border-emerald-100 bg-emerald-50/30">
                      <CardHeader className="pb-2">
                        <CardDescription className="text-emerald-600 font-medium">Compra Otimizada (Mix)</CardDescription>
                        <CardTitle className="text-2xl flex items-center gap-2">
                          <TrendingDown className="w-6 h-6 text-emerald-600" />
                          Best Possible
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-3xl font-bold text-emerald-700">
                          R$ {bestDealTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </p>
                      </CardContent>
                    </Card>

                    <Card className="border-amber-100 bg-amber-50/30">
                      <CardHeader className="pb-2">
                        <CardDescription className="text-amber-600 font-medium">Análise de Variação</CardDescription>
                        <CardTitle className="text-2xl flex items-center gap-2">
                          <PieChart className="w-6 h-6 text-amber-600" />
                          Spread Médio
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <p className="text-3xl font-bold text-amber-700">
                          {((worstDealTotal / bestDealTotal - 1) * 100).toFixed(1)}%
                        </p>
                      </CardContent>
                    </Card>
                  </div>

                  {/* AI INSIGHTS */}
                  <div className="lg:col-span-1">
                    <Card className="h-full border-indigo-200 shadow-md">
                      <CardHeader className="bg-gradient-to-br from-indigo-600 to-violet-700 text-white rounded-t-xl">
                        <div className="flex items-center gap-2 mb-1">
                          <Sparkles className="w-4 h-4 text-indigo-200" />
                          <CardDescription className="text-indigo-100 font-medium uppercase tracking-wider text-[10px]">IA Insight</CardDescription>
                        </div>
                        <CardTitle className="flex items-center gap-2 text-xl">
                          Análise Estratégica
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="pt-6">
                        {!aiSummary && !isAnalyzing ? (
                          <div className="text-center py-12 px-4">
                            <BrainCircuit className="w-12 h-12 text-slate-200 mx-auto mb-4" />
                            <p className="text-slate-500 text-sm">Pronto para analisar seus dados e sugerir a melhor estratégia de negociação.</p>
                            <Button onClick={handleAIAnalysis} variant="outline" className="mt-4 border-primary/20 text-primary hover:bg-primary/10">
                              Gerar Insight
                            </Button>
                          </div>
                        ) : isAnalyzing ? (
                          <div className="flex flex-col items-center justify-center py-12">
                            <div className="relative">
                              <div className="w-16 h-16 border-4 border-slate-100 border-t-primary rounded-full animate-spin" />
                              <Sparkles className="w-6 h-6 text-primary absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />
                            </div>
                            <p className="text-sm font-medium mt-6 text-slate-600 animate-pulse">Consultando especialista digital...</p>
                          </div>
                        ) : aiSummary ? (
                          <motion.div 
                            initial={{ opacity: 0 }} 
                            animate={{ opacity: 1 }}
                            className="space-y-6"
                          >
                            <div>
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Estratégia Recomendada</p>
                              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 italic text-slate-700 text-sm leading-relaxed">
                                "{aiSummary.strategy}"
                              </div>
                            </div>
                            
                            <div>
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Destaques por Item</p>
                              <div className="space-y-2">
                                {aiSummary.itemHighlights.map((item, idx) => (
                                  <div key={idx} className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-lg shadow-sm">
                                    <div>
                                      <p className="text-sm font-bold truncate max-w-[150px]">{item.productName}</p>
                                      <p className="text-[10px] text-slate-400">Melhor em: <span className="font-semibold text-primary">{item.bestReseller}</span></p>
                                    </div>
                                    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-100">
                                      -R$ {item.saving.toFixed(2)}
                                    </Badge>
                                  </div>
                                ))}
                              </div>
                            </div>

                            <div className="pt-4 border-t border-slate-100">
                              <div className="flex justify-between items-center mb-2">
                                <p className="text-sm text-slate-500">Opção mais conservadora:</p>
                                <p className="text-sm font-bold">{aiSummary.bestOverall}</p>
                              </div>
                            </div>
                          </motion.div>
                        ) : null}
                      </CardContent>
                    </Card>
                  </div>

                  {/* Charts */}
                  <div className="lg:col-span-2 space-y-6">
                    {/* Gráfico de Barras Modernizado */}
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 }}
                    >
                      <Card className="border-none shadow-xl bg-white overflow-hidden rounded-2xl relative">
                        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-sky-400 via-indigo-500 to-purple-500"></div>
                        <CardHeader className="pb-2">
                          <CardTitle className="text-xl flex items-center justify-between font-heading font-bold text-slate-800">
                            Comparação de Totais por Revendedor
                            <div className="p-2 bg-indigo-50 rounded-full">
                              <BarChart3 className="w-5 h-5 text-indigo-600" />
                            </div>
                          </CardTitle>
                          <CardDescription className="text-slate-500">
                            Visão geral do custo total estimado em cada fornecedor
                          </CardDescription>
                        </CardHeader>
                        <CardContent className="h-[350px] mt-4">
                            {resellerTotals.length > 0 && budget.products.length > 0 ? (
                              <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={resellerTotals} margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
                                  <defs>
                                    <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.9}/>
                                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.2}/>
                                    </linearGradient>
                                    <linearGradient id="colorWinner" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.9}/>
                                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.2}/>
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                                  <XAxis 
                                    dataKey="name" 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{ fill: '#64748b', fontSize: 13, fontWeight: 500 }} 
                                    dy={10}
                                  />
                                  <YAxis 
                                    axisLine={false} 
                                    tickLine={false} 
                                    tick={{ fill: '#64748b', fontSize: 12 }}
                                    tickFormatter={(val) => `R$${val.toLocaleString('pt-BR')}`}
                                    dx={-10}
                                  />
                                  <Tooltip 
                                    cursor={{ fill: 'rgba(241, 245, 249, 0.4)' }}
                                    content={({ active, payload, label }) => {
                                      if (active && payload && payload.length) {
                                        const minTotal = Math.min(...resellerTotals.map(r => r.total));
                                        const current = payload[0].value as number;
                                        const diff = current - minTotal;
                                        return (
                                          <div className="bg-white/90 backdrop-blur-md p-4 rounded-xl shadow-xl border border-slate-100 min-w-[200px]">
                                            <p className="font-bold text-slate-800 mb-2">{label}</p>
                                            <div className="flex justify-between items-center mb-1">
                                              <span className="text-slate-500 text-sm">Total:</span>
                                              <span className="font-bold text-lg text-indigo-600">
                                                R$ {current.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                              </span>
                                            </div>
                                            {diff > 0 && (
                                              <div className="mt-3 pt-3 border-t border-slate-100 flex justify-between items-center">
                                                <span className="text-slate-500 text-xs">Dif. p/ melhor:</span>
                                                <span className="font-semibold text-xs text-red-500">
                                                  + R$ {diff.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                                                </span>
                                              </div>
                                            )}
                                            {diff === 0 && current > 0 && (
                                              <div className="mt-3 pt-3 border-t border-emerald-100 flex items-center gap-1 text-emerald-600">
                                                <Sparkles className="w-3 h-3" />
                                                <span className="font-semibold text-xs">Melhor Opção Total</span>
                                              </div>
                                            )}
                                          </div>
                                        );
                                      }
                                      return null;
                                    }}
                                  />
                                  <Bar 
                                    dataKey="total" 
                                    radius={[8, 8, 0, 0]} 
                                    barSize={48}
                                    animationDuration={1500}
                                  >
                                    {resellerTotals.map((entry, index) => {
                                      const isWinner = entry.total === Math.min(...resellerTotals.map(r => r.total)) && entry.total > 0;
                                      return (
                                        <Cell 
                                          key={`cell-${index}`} 
                                          fill={isWinner ? "url(#colorWinner)" : "url(#colorTotal)"} 
                                        />
                                      );
                                    })}
                                  </Bar>
                                </BarChart>
                              </ResponsiveContainer>
                            ) : (
                              <div className="h-full flex items-center justify-center text-slate-400">
                                Insira dados para visualizar o gráfico.
                              </div>
                            )}
                        </CardContent>
                      </Card>
                    </motion.div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {/* Distribuição de Melhores Preços (Donut) */}
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                      >
                        <Card className="border-none shadow-lg bg-white overflow-hidden rounded-2xl h-full">
                          <CardHeader className="pb-0">
                            <CardTitle className="text-lg flex items-center justify-between font-heading">
                              Vitórias por Item
                              <div className="p-2 bg-emerald-50 rounded-full">
                                <PieChart className="w-4 h-4 text-emerald-600" />
                              </div>
                            </CardTitle>
                            <CardDescription className="text-xs">
                              Quem tem o menor preço em mais produtos
                            </CardDescription>
                          </CardHeader>
                          <CardContent className="h-[250px] pt-4">
                            {budget.products.length > 0 ? (() => {
                              const wins: Record<string, number> = {};
                              budget.resellers.forEach(r => wins[r] = 0);
                              budget.products.forEach(product => {
                                const valid = product.prices?.filter(p => typeof p?.price === 'number' && p.price > 0) || [];
                                if (valid.length > 0) {
                                  const minP = Math.min(...valid.map(p => p.price));
                                  valid.filter(p => p.price === minP).forEach(w => {
                                    if (w.resellerName) wins[w.resellerName] += 1;
                                  });
                                }
                              });
                              const pieData = Object.entries(wins).map(([name, value]) => ({ name, value })).filter(i => i.value > 0);
                              
                              return pieData.length > 0 ? (
                                <ResponsiveContainer width="100%" height="100%">
                                  <RePieChart>
                                    <Tooltip 
                                      content={({ active, payload }) => {
                                        if (active && payload && payload.length) {
                                          return (
                                            <div className="bg-white/90 backdrop-blur-md p-3 rounded-xl shadow-lg border border-slate-100">
                                              <p className="font-bold text-slate-800">{payload[0].name}</p>
                                              <p className="text-sm text-indigo-600 font-semibold">{payload[0].value} produtos mais baratos</p>
                                            </div>
                                          );
                                        }
                                        return null;
                                      }}
                                    />
                                    <Pie
                                      data={pieData}
                                      cx="50%"
                                      cy="50%"
                                      innerRadius={60}
                                      outerRadius={80}
                                      paddingAngle={5}
                                      dataKey="value"
                                      animationDuration={1500}
                                    >
                                      {pieData.map((entry, index) => (
                                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                      ))}
                                    </Pie>
                                    <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '12px' }}/>
                                  </RePieChart>
                                </ResponsiveContainer>
                              ) : (
                                <div className="h-full flex items-center justify-center text-slate-400 text-sm text-center px-4">
                                  Preencha os preços para ver quem ganha mais itens.
                                </div>
                              );
                            })() : (
                               <div className="h-full flex items-center justify-center text-slate-400">
                                 Insira produtos.
                               </div>
                            )}
                          </CardContent>
                        </Card>
                      </motion.div>

                      {/* Mix de Economia (Spread Detail) */}
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.3 }}
                      >
                        <Card className="border-none shadow-lg bg-white overflow-hidden rounded-2xl h-full flex flex-col">
                          <CardHeader className="pb-2">
                            <CardTitle className="text-lg flex items-center justify-between font-heading">
                              Oportunidades de Economia
                              <div className="p-2 bg-amber-50 rounded-full">
                                <Box className="w-4 h-4 text-amber-600" />
                              </div>
                            </CardTitle>
                            <CardDescription className="text-xs">
                              Itens com maior variação de preço (Spread)
                            </CardDescription>
                          </CardHeader>
                          <CardContent className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                            <div className="space-y-4">
                              {budget.products
                                .map(product => {
                                  const validPrices = product.prices?.filter(p => typeof p?.price === 'number' && p.price > 0) || [];
                                  if (validPrices.length < 2) return null;
                                  const minPrice = Math.min(...validPrices.map(p => p.price));
                                  const maxPrice = Math.max(...validPrices.map(p => p.price));
                                  const spreadVal = (maxPrice - minPrice) * product.quantity;
                                  const spreadPercent = ((maxPrice / minPrice) - 1) * 100;
                                  return { ...product, minPrice, maxPrice, spreadVal, spreadPercent };
                                })
                                .filter(p => p !== null && p.spreadVal > 0)
                                .sort((a, b) => b!.spreadVal - a!.spreadVal)
                                .slice(0, 5) // Mostra os top 5 spreads
                                .map((product, i) => {
                                  const p = product!;
                                  return (
                                    <div key={p.id} className="group p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-indigo-200 hover:bg-indigo-50/30 transition-all">
                                      <div className="flex justify-between items-start mb-2">
                                        <div className="flex-1 min-w-0 pr-2">
                                          <p className="text-sm font-bold text-slate-800 truncate">{p.name}</p>
                                          <p className="text-xs text-slate-500">Qtd: {p.quantity}</p>
                                        </div>
                                        <div className="text-right">
                                          <Badge className={cn(
                                            "border-none text-white",
                                            p.spreadPercent > 15 ? "bg-red-500" : p.spreadPercent > 5 ? "bg-amber-500" : "bg-emerald-500"
                                          )}>
                                            Δ {p.spreadPercent.toFixed(1)}%
                                          </Badge>
                                        </div>
                                      </div>
                                      <div className="flex items-center justify-between text-xs mt-2 bg-white rounded-lg p-2 border border-slate-100">
                                        <div>
                                          <p className="text-slate-400 text-[10px] uppercase font-bold">Mais Barato</p>
                                          <p className="font-bold text-emerald-600">R$ {p.minPrice.toFixed(2)}</p>
                                        </div>
                                        <div className="flex-1 mx-4 border-t border-dashed border-slate-300 relative">
                                           <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-2 text-[10px] font-bold text-slate-400 rounded-full border border-slate-100">
                                             Dif. R$ {(p.maxPrice - p.minPrice).toFixed(2)} un
                                           </div>
                                        </div>
                                        <div className="text-right">
                                          <p className="text-slate-400 text-[10px] uppercase font-bold">Mais Caro</p>
                                          <p className="font-bold text-red-500">R$ {p.maxPrice.toFixed(2)}</p>
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                                {budget.products.length > 0 && budget.products.filter(p => (p.prices?.filter(pr => typeof pr?.price === 'number' && pr.price > 0) || []).length > 1).length === 0 && (
                                  <div className="text-center text-sm text-slate-400 py-8">
                                    Preencha mais de um preço para ver as oportunidades.
                                  </div>
                                )}
                            </div>
                          </CardContent>
                        </Card>
                      </motion.div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="inventory" className="mt-0 outline-none">
                <Card className="border-slate-200 shadow-sm overflow-hidden">
                  <CardHeader className="bg-[#003B95]/5 border-b">
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <CardTitle className="text-lg font-bold flex items-center gap-2 text-[#003B95]">
                          <Package className="w-5 h-5" />
                          Catálogo de Produtos Biomed
                        </CardTitle>
                        <CardDescription>Lista de referência do estoque oficial</CardDescription>
                      </div>
                      <div className="relative w-full md:w-72 no-print">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <Input 
                          placeholder="Buscar por código ou nome..." 
                          className="pl-10 h-10 border-slate-200 focus:border-[#003B95] focus:ring-[#003B95]/10"
                          value={inventorySearch}
                          onChange={(e) => setInventorySearch(e.target.value)}
                        />
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="p-0">
                    <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className="bg-slate-50 hover:bg-slate-50 sticky top-0 z-10 shadow-sm">
                            <TableHead className="w-[120px] font-bold text-slate-700 uppercase tracking-wider text-xs">CÓDIGO</TableHead>
                            <TableHead className="font-bold text-slate-700 uppercase tracking-wider text-xs">NOME DO PRODUTO</TableHead>
                            <TableHead className="w-[120px] font-bold text-slate-700 uppercase tracking-wider text-xs">QTD</TableHead>
                            <TableHead className="w-[120px] font-bold text-slate-700 uppercase tracking-wider text-xs">CATEGORIA</TableHead>
                            <TableHead className="w-[60px] text-right no-print"></TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {filteredInventory.length > 0 ? (
                            filteredInventory.map((item) => (
                              <TableRow key={item.id} className="hover:bg-slate-50/50 transition-colors">
                                <TableCell className="font-mono text-sm text-[#003B95] font-semibold">{item.id}</TableCell>
                                <TableCell className="text-sm font-medium">{item.name}</TableCell>
                                <TableCell>
                                  <Input 
                                    type="number" 
                                    min="1" 
                                    placeholder="1"
                                    value={inventoryQuantities[item.id] ?? ""} 
                                    onChange={(e) => updateInventoryQty(item.id, e.target.value)}
                                    className="w-20 h-8 text-xs text-center font-bold"
                                  />
                                </TableCell>
                                <TableCell>
                                  <Badge variant="outline" className="text-[10px] uppercase font-bold text-slate-500 border-slate-200">
                                    {item.category}
                                  </Badge>
                                </TableCell>
                                <TableCell className="text-right no-print">
                                  <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    className="h-8 w-8 p-0 text-[#003B95] hover:bg-[#003B95]/10 rounded-full"
                                    onClick={() => addInventoryToBudget(item)}
                                    title="Adicionar ao Orçamento"
                                  >
                                    <ShoppingCart className="w-4 h-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))
                          ) : (
                            <TableRow>
                              <TableCell colSpan={4} className="h-32 text-center text-slate-400">
                                Nenhum produto encontrado para "{inventorySearch}"
                              </TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    </div>
                  </CardContent>
                  <CardFooter className="bg-slate-50 border-t py-3 flex justify-between items-center">
                    <p className="text-xs text-slate-500 font-medium">Total: {filteredInventory.length} produtos catalogados</p>
                    {inventorySearch && (
                      <Button variant="ghost" size="sm" onClick={() => setInventorySearch("")} className="text-xs h-7 no-print">
                        Limpar Busca
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              </TabsContent>

              <TabsContent value="history" className="mt-0 outline-none">
                <Card className="border-slate-200 shadow-sm overflow-hidden min-h-[500px]">
                  <CardHeader className="bg-slate-50/50 border-b">
                    <CardTitle className="text-lg font-bold flex items-center gap-2 text-[#003B95]">
                      <History className="w-5 h-5" />
                      Histórico de Orçamentos
                    </CardTitle>
                    <CardDescription>Visualize ou recarregue orçamentos salvos anteriormente</CardDescription>
                  </CardHeader>
                  <CardContent className="p-0">
                    {history.length > 0 ? (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-slate-50 hover:bg-slate-50">
                              <TableHead className="font-bold text-slate-700 uppercase tracking-wider text-xs">NOME / TÍTULO</TableHead>
                              <TableHead className="font-bold text-slate-700 uppercase tracking-wider text-xs text-center w-[150px]">DATA</TableHead>
                              <TableHead className="font-bold text-slate-700 uppercase tracking-wider text-xs text-center w-[100px]">ITENS</TableHead>
                              <TableHead className="font-bold text-slate-700 uppercase tracking-wider text-xs text-center w-[150px]">REVENDEDORES</TableHead>
                              <TableHead className="w-[150px] text-right"></TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {history.map(b => (
                              <TableRow key={b.id} className="hover:bg-slate-50/50">
                                <TableCell className="font-semibold text-slate-800">{b.title}</TableCell>
                                <TableCell className="text-center text-sm text-slate-500">
                                  <div className="flex items-center justify-center gap-1">
                                    <Clock className="w-3 h-3" />
                                    {new Date(b.createdAt).toLocaleDateString('pt-BR')}
                                  </div>
                                </TableCell>
                                <TableCell className="text-center font-mono text-sm">{b.products.length}</TableCell>
                                <TableCell className="text-center font-mono text-sm">{b.resellers.length}</TableCell>
                                <TableCell className="text-right space-x-2">
                                  <Button 
                                    size="sm" 
                                    variant="outline" 
                                    className="h-8 text-[#003B95] border-[#003B95]/30 hover:bg-[#003B95] hover:text-white"
                                    onClick={() => loadBudget(b.id)}
                                  >
                                    Carregar
                                  </Button>
                                  <Button 
                                    size="sm" 
                                    variant="ghost" 
                                    className="h-8 w-8 p-0 text-slate-400 hover:text-red-500 hover:bg-red-50"
                                    onClick={() => deleteHistoryItem(b.id)}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-20 text-center">
                        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                          <History className="w-8 h-8 text-slate-300" />
                        </div>
                        <h3 className="text-lg font-bold text-slate-700">Nenhum orçamento salvo</h3>
                        <p className="text-slate-500 max-w-sm mt-1">
                          Você ainda não finalizou nenhum orçamento. Quando terminar sua cotação, clique em "Salvar" no menu superior.
                        </p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </TabsContent>
            </motion.div>
          </AnimatePresence>
        </Tabs>
      </main>
    </div>
  );
}
