/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import BudgetManager from "./components/BudgetManager";
import { TooltipProvider } from "@/components/ui/tooltip";

export default function App() {
  return (
    <TooltipProvider>
      <BudgetManager />
    </TooltipProvider>
  );
}
