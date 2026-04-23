/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from "@google/genai";
import { Budget, AISummary } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeBudget(budget: Budget): Promise<AISummary | null> {
  if (!process.env.GEMINI_API_KEY) {
    console.warn("GEMINI_API_KEY is not set.");
    return null;
  }

  // Pre-calculate some simple stats to help Gemini
  const summaryData = budget.products.map(p => ({
    name: p.name,
    qty: p.quantity,
    prices: p.prices
  }));

  const prompt = `
    Analyze this budget comparison and provide strategic advice:
    Budget: ${JSON.stringify(summaryData)}
    Resellers: ${budget.resellers.join(", ")}

    Instructions:
    1. Identify the best overall reseller if buying all items from one place.
    2. Identify the potential total savings if buying each item from its cheapest source.
    3. Suggest a purchasing strategy (e.g., 'Stick to Reseller A for bulk items, but get electronics from Reseller B').
    4. Highlight specific items with target price differences.

    Return in JSON format.
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            bestOverall: { type: Type.STRING },
            savingsOpportunity: { type: Type.NUMBER },
            strategy: { type: Type.STRING },
            itemHighlights: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  productName: { type: Type.STRING },
                  bestReseller: { type: Type.STRING },
                  saving: { type: Type.NUMBER }
                },
                required: ["productName", "bestReseller", "saving"]
              }
            }
          },
          required: ["bestOverall", "savingsOpportunity", "strategy", "itemHighlights"]
        }
      }
    });

    if (response.text) {
      return JSON.parse(response.text);
    }
  } catch (error) {
    console.error("Gemini analysis error:", error);
  }
  return null;
}
