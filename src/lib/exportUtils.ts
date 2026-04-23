/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BudgetProduct } from "../types";
import * as XLSX from "xlsx";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

export function exportToCSV(products: BudgetProduct[], resellers: string[]) {
  const headers = ["Produto", "Quantidade", ...resellers];
  const rows = products.map(p => {
    const row = [p.name, p.quantity.toString()];
    resellers.forEach(r => {
      const priceObj = (p.prices || []).find(pr => pr?.resellerName === r);
      row.push(priceObj ? (priceObj.price || 0).toString() : "0");
    });
    return row.join(",");
  });

  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `comparacao_orcamento_${Date.now()}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function exportToExcel(products: BudgetProduct[], resellers: string[]) {
  // Create worksheet data
  // Format: Produto | QTD | Reseller1 (UNT) | Reseller1 (TOTAL) | ...
  const headers = ["PRODUTO", "QTD"];
  resellers.forEach(r => {
    headers.push(`${r} (UNT)`);
    headers.push(`${r} (TOTAL)`);
  });

  const data: any[][] = [headers];

  products.forEach(p => {
    const row: any[] = [p.name, p.quantity];
    resellers.forEach(r => {
      const priceObj = (p.prices || []).find(pr => pr?.resellerName === r);
      const unitPrice = priceObj ? (priceObj.price || 1) : 1; // Default to 1 if not set for template
      row.push(unitPrice);
      row.push(unitPrice * p.quantity);
    });
    data.push(row);
  });

  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Orçamento");
  
  XLSX.writeFile(wb, `Planilha_Cotacao_Biomed_${Date.now()}.xlsx`);
}

export function exportToPDF(products: BudgetProduct[], resellers: string[]) {
  const doc = new jsPDF() as any;
  const now = new Date();
  const dateString = now.toLocaleDateString('pt-BR');

  // Title
  doc.setFontSize(18);
  doc.setTextColor(0, 59, 149); // #003B95
  doc.text("Orçamento Laboratório Biomed", 14, 20);
  
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Gerado em: ${dateString}`, 14, 28);

  // Table Headers
  const headers = [["PRODUTO", "QTD", ...resellers.flatMap(r => [`${r} (UNT)`, `${r} (TOT)`])]];
  
  // Table Data
  const body = products.map(p => {
    const row = [p.name, p.quantity];
    resellers.forEach(r => {
      const priceObj = (p.prices || []).find(pr => pr?.resellerName === r);
      const unitPrice = priceObj ? priceObj.price : 0;
      row.push(`R$ ${unitPrice.toFixed(2)}`);
      row.push(`R$ ${(unitPrice * p.quantity).toFixed(2)}`);
    });
    return row;
  });

  autoTable(doc, {
    head: headers,
    body: body,
    startY: 35,
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [0, 59, 149], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    margin: { top: 35 }
  });

  doc.save(`Orcamento_Biomed_${Date.now()}.pdf`);
}

export function exportRequestPDF(products: BudgetProduct[]) {
  const doc = new jsPDF() as any;
  const now = new Date();
  const dateString = now.toLocaleDateString('pt-BR');

  // Title
  doc.setFontSize(18);
  doc.setTextColor(0, 59, 149); // #003B95
  doc.text("Solicitação de Cotação - Laboratório Biomed", 14, 20);
  
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(`Gerado em: ${dateString}`, 14, 28);
  doc.text("Favor preencher os valores unitários para os itens abaixo.", 14, 33);

  // Table Headers
  const headers = [["PRODUTO", "QTD"]];
  
  // Table Data
  const body = products.map(p => [p.name, p.quantity]);

  autoTable(doc, {
    head: headers,
    body: body,
    startY: 40,
    styles: { fontSize: 10, cellPadding: 3 },
    headStyles: { fillColor: [0, 59, 149], textColor: [255, 255, 255] },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    margin: { top: 40 }
  });

  doc.save(`Solicitacao_Cotacao_Biomed_${Date.now()}.pdf`);
}

export function exportToJSON(budget: any) {
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(budget, null, 2));
  const downloadAnchorNode = document.createElement('a');
  downloadAnchorNode.setAttribute("href",     dataStr);
  downloadAnchorNode.setAttribute("download", `orcamento_${Date.now()}.json`);
  document.body.appendChild(downloadAnchorNode);
  downloadAnchorNode.click();
  downloadAnchorNode.remove();
}
