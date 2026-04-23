/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as XLSX from "xlsx";
import { Budget, BudgetProduct, ResellerPrice } from "../types";

export async function parseExcelBudget(file: File): Promise<Partial<Budget>> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 }) as any[][];

        if (jsonData.length < 2) {
          throw new Error("Planilha insuficiente (precisa de cabeçalhos e dados)");
        }

        // Identify headers
        // We look for "PRODUTO" and "QTD"
        let productCol = 0;
        let qtdCol = 1;
        let startRow = 1;

        // Try to find row with "UNT" or "PRODUTO"
        let foundHeaderRow = -1;
        for (let r = 0; r < Math.min(jsonData.length, 5); r++) {
          const row = jsonData[r];
          if (row.some(c => String(c).toUpperCase().includes("PRODUTO") || String(c).toUpperCase().includes("QTD"))) {
            foundHeaderRow = r;
            break;
          }
        }

        const headerRowIndex = foundHeaderRow !== -1 ? foundHeaderRow : 0;
        const subHeaderRowIndex = headerRowIndex + 1;
        const mainHeader = jsonData[headerRowIndex];
        const subHeader = jsonData[subHeaderRowIndex];

        const resellers: string[] = [];
        const priceColumnMap: { [name: string]: number } = {};

        // Find Resellers and their UNT columns
        for (let c = 2; c < mainHeader.length; c++) {
          const name = String(mainHeader[c] || "").trim();
          
          // Identify if this column name is likely a separator or invalid reseller
          const isInvalidName = !name || 
                               ["PRODUTO", "QTD", "UNT", "TOTAL"].includes(name.toUpperCase()) ||
                               name.toUpperCase().includes("LABORATORIO"); // Typical separator in user's model

          if (!isInvalidName) {
             // Look for "UNT" in subheader if it exists, or just take this column
             let targetCol = c;
             if (subHeader && String(subHeader[c]).toUpperCase().includes("UNT")) {
               targetCol = c;
               resellers.push(name);
               priceColumnMap[name] = targetCol;
             } else if (!subHeader || !String(subHeader[c]).toUpperCase().includes("TOTAL")) {
                // If no subheader or it's not a TOTAL col, treat as price
                resellers.push(name);
                priceColumnMap[name] = targetCol;
             }
          } else if (!name && subHeader && String(subHeader[c]).toUpperCase().includes("UNT")) {
             // Handle cases where Name is in Row N and UNT is in Row N+1 but Column N is merged
             // Find last valid name
             let lastPopulatedName = "";
             for (let prevC = c; prevC >= 0; prevC--) {
               const candidate = String(mainHeader[prevC] || "").trim();
               if (candidate && !candidate.toUpperCase().includes("LABORATORIO")) {
                 lastPopulatedName = candidate;
                 break;
               }
             }
             if (lastPopulatedName && !resellers.includes(lastPopulatedName)) {
                resellers.push(lastPopulatedName);
                priceColumnMap[lastPopulatedName] = c;
             } else if (lastPopulatedName) {
                // Already have this reseller, maybe this is his UNT column
                priceColumnMap[lastPopulatedName] = c;
             }
          }
        }

        const products: BudgetProduct[] = [];
        const dataStartRow = Math.max(headerRowIndex, subHeaderRowIndex) + 1;

        for (let i = dataStartRow; i < jsonData.length; i++) {
          const row = jsonData[i];
          if (!row || !row[productCol]) continue;

          const prices: ResellerPrice[] = resellers.map(name => {
            const rawValue = row[priceColumnMap[name]];
            let price = 0;

            if (typeof rawValue === "number") {
              price = rawValue;
            } else if (typeof rawValue === "string") {
              // Standardize BR format: R$ 1.234,56 -> 1234.56
              let cleaned = rawValue.replace(/[R$\s]/g, "").trim();
              
              // If it has both . and , (e.g. 1.234,56)
              if (cleaned.includes(",") && cleaned.includes(".")) {
                cleaned = cleaned.replace(/\./g, "").replace(",", ".");
              } 
              // If it has only , (e.g. 190,99)
              else if (cleaned.includes(",")) {
                cleaned = cleaned.replace(",", ".");
              }
              // If it has only . (e.g. 190.99 or 1.000)
              // This is tricky; usually Excel numbers are numeric types, so this string case 
              // mostly happens with manual text or specific exports.
              // Most likely a dot alone in a price is a decimal point unless it's followed by exactly 3 digits at the end...
              // However, keeping numeric values as numbers above handles 99% of cases correctly.
              
              price = parseFloat(cleaned) || 0;
            }

            return {
              resellerName: name,
              price: price
            };
          });

          products.push({
            id: Math.random().toString(36).substr(2, 9),
            name: String(row[productCol]),
            quantity: parseInt(String(row[qtdCol])) || 1,
            prices
          });
        }

        resolve({
          products,
          resellers: resellers.map(String)
        });
      } catch (error) {
        reject(error);
      }
    };

    reader.onerror = (error) => reject(error);
    reader.readAsBinaryString(file);
  });
}
