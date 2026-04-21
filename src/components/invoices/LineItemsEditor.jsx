import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Plus, Trash2 } from "lucide-react";
import { useCurrency } from "@/lib/CurrencyContext";

// Common Indian GST rate presets: CGST+SGST or IGST
const GST_PRESETS = [
  { label: "GST 0%",   cgst: 0,  sgst: 0  },
  { label: "GST 5%",   cgst: 2.5, sgst: 2.5 },
  { label: "GST 12%",  cgst: 6,  sgst: 6  },
  { label: "GST 18%",  cgst: 9,  sgst: 9  },
  { label: "GST 28%",  cgst: 14, sgst: 14 },
  { label: "IGST 5%",  cgst: 5,  sgst: 0  },
  { label: "IGST 12%", cgst: 12, sgst: 0  },
  { label: "IGST 18%", cgst: 18, sgst: 0  },
  { label: "IGST 28%", cgst: 28, sgst: 0  },
  { label: "Custom",   cgst: null, sgst: null },
];

export default function LineItemsEditor({ items, onChange }) {
  const { symbol } = useCurrency();

  const addItem = () => {
    onChange([...items, { 
      particular: "", 
      length: "", 
      width: "", 
      sqft: "", 
      quantity: 1, 
      rate: 0, 
      amount: 0,
      // Keep legacy fields for compatibility
      product_name: "", 
      description: "", 
      unit_price: 0, 
      tax_rate: 0, 
      sub_tax_rate: 0, 
      total: 0 
    }]);
  };

  const removeItem = (index) => {
    onChange(items.filter((_, i) => i !== index));
  };

  // Calculate SqFt from length and width
  const calculateSqFt = (length, width) => {
    const l = parseFloat(length) || 0;
    const w = parseFloat(width) || 0;
    return l * w;
  };

  // Calculate Amount from SqFt, Quantity, and Rate
  const calculateAmount = (sqft, quantity, rate) => {
    const sq = parseFloat(sqft) || 0;
    const qty = parseFloat(quantity) || 0;
    const r = parseFloat(rate) || 0;
    return sq * qty * r;
  };

  // Recalculate item total: qty × price + CGST/IGST + SGST (legacy)
  const recalcTotal = (item) => {
    const qty   = parseFloat(item.quantity)    || 0;
    const price = parseFloat(item.unit_price)  || 0;
    const cgst  = parseFloat(item.tax_rate)    || 0;   // CGST or IGST
    const sgst  = parseFloat(item.sub_tax_rate) || 0;  // SGST (0 for IGST)
    const base  = qty * price;
    return base + (base * cgst) / 100 + (base * sgst) / 100;
  };

  const updateItem = (index, field, value) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    
    // Auto-calculate SqFt when length or width changes
    if (field === 'length' || field === 'width') {
      const sqft = calculateSqFt(updated[index].length, updated[index].width);
      updated[index].sqft = sqft.toString();
      
      // Auto-calculate Amount when SqFt changes
      const amount = calculateAmount(sqft, updated[index].quantity, updated[index].rate);
      updated[index].amount = amount;
    }
    
    // Auto-calculate Amount when quantity or rate changes
    if (field === 'quantity' || field === 'rate') {
      const amount = calculateAmount(updated[index].sqft, updated[index].quantity, updated[index].rate);
      updated[index].amount = amount;
    }
    
    // Keep legacy total calculation for compatibility
    updated[index].total = recalcTotal(updated[index]);
    onChange(updated);
  };

  // Apply a GST preset to a line item
  const applyGstPreset = (index, presetLabel) => {
    const preset = GST_PRESETS.find(p => p.label === presetLabel);
    if (!preset || preset.cgst === null) return; // Custom — let user type manually
    const updated = [...items];
    updated[index] = { ...updated[index], tax_rate: preset.cgst, sub_tax_rate: preset.sgst };
    updated[index].total = recalcTotal(updated[index]);
    onChange(updated);
  };

  // Compute per-item tax breakdown for display
  const getItemTaxLabel = (item) => {
    const cgst = parseFloat(item.tax_rate) || 0;
    const sgst = parseFloat(item.sub_tax_rate) || 0;
    if (cgst === 0 && sgst === 0) return "No Tax";
    if (sgst === 0) return `IGST ${cgst}%`;
    return `CGST ${cgst}% + SGST ${sgst}%`;
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Line Items</h3>
        <Button type="button" variant="outline" size="sm" onClick={addItem}>
          <Plus className="w-3.5 h-3.5 mr-1" /> Add Item
        </Button>
      </div>

      {items.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-6 border rounded-lg border-dashed">
          No items added yet. Click "Add Item" to start.
        </p>
      )}

      {items.map((item, i) => {
        const base = (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0);
        const cgstAmt = base * (parseFloat(item.tax_rate) || 0) / 100;
        const sgstAmt = base * (parseFloat(item.sub_tax_rate) || 0) / 100;
        const sqft = parseFloat(item.sqft) || 0;
        const amount = parseFloat(item.amount) || 0;

        return (
          <div key={i} className="bg-muted/30 rounded-lg p-3 space-y-3 border border-border/50">
            {/* Row 1: Particular, Length, Width, SqFt */}
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-12 sm:col-span-3">
                <label className="text-xs text-muted-foreground font-medium">Particular</label>
                <Input value={item.particular || item.product_name} onChange={(e) => updateItem(i, "particular", e.target.value)} placeholder="Item description" className="h-8 text-sm mt-1" />
              </div>
              <div className="col-span-3">
                <label className="text-xs text-muted-foreground font-medium">Length (feet)</label>
                <Input type="number" min="0" step="0.1" value={item.length} onChange={(e) => updateItem(i, "length", e.target.value)} placeholder="0" className="h-8 text-sm mt-1" />
              </div>
              <div className="col-span-3">
                <label className="text-xs text-muted-foreground font-medium">Width (feet)</label>
                <Input type="number" min="0" step="0.1" value={item.width} onChange={(e) => updateItem(i, "width", e.target.value)} placeholder="0" className="h-8 text-sm mt-1" />
              </div>
              <div className="col-span-3">
                <label className="text-xs text-muted-foreground font-medium">SqFt</label>
                <p className="h-8 flex items-center text-sm font-medium bg-background border rounded px-2">{sqft.toFixed(2)}</p>
              </div>
            </div>
            
            {/* Row 2: Quantity, Rate, Amount */}
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-4">
                <label className="text-xs text-muted-foreground font-medium">Quantity</label>
                <Input type="number" min="0" value={item.quantity} onChange={(e) => updateItem(i, "quantity", e.target.value)} className="h-8 text-sm mt-1" />
              </div>
              <div className="col-span-4">
                <label className="text-xs text-muted-foreground font-medium">Rate ({symbol})</label>
                <Input type="number" min="0" step="0.01" value={item.rate} onChange={(e) => updateItem(i, "rate", e.target.value)} className="h-8 text-sm mt-1" />
              </div>
              <div className="col-span-4 flex items-end gap-1">
                <div className="flex-1">
                  <label className="text-xs text-muted-foreground font-medium">Amount ({symbol})</label>
                  <p className="h-8 flex items-center text-sm font-medium bg-background border rounded px-2">{symbol}{amount.toFixed(2)}</p>
                </div>
                <Button type="button" variant="ghost" size="icon" className="h-8 w-8 text-destructive shrink-0" onClick={() => removeItem(i)}>
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>

            {/* Row 3: Legacy fields for tax calculation (optional) */}
            <div className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-12 sm:col-span-4">
                <label className="text-xs text-muted-foreground font-medium">GST Rate (Optional)</label>
                <Select onValueChange={(v) => applyGstPreset(i, v)}>
                  <SelectTrigger className="h-8 text-xs mt-1">
                    <SelectValue placeholder={getItemTaxLabel(item)} />
                  </SelectTrigger>
                  <SelectContent>
                    {GST_PRESETS.map(p => (
                      <SelectItem key={p.label} value={p.label} className="text-xs">{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="col-span-5 sm:col-span-2">
                <label className="text-xs text-muted-foreground font-medium">CGST / IGST %</label>
                <Input type="number" min="0" step="0.5" value={item.tax_rate} onChange={(e) => updateItem(i, "tax_rate", e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              <div className="col-span-5 sm:col-span-2">
                <label className="text-xs text-muted-foreground font-medium">SGST %</label>
                <Input type="number" min="0" step="0.5" value={item.sub_tax_rate || 0} onChange={(e) => updateItem(i, "sub_tax_rate", e.target.value)} className="h-8 text-xs mt-1" />
              </div>
              <div className="col-span-12 sm:col-span-4 text-right">
                {(cgstAmt > 0 || sgstAmt > 0) && (
                  <div className="text-xs text-muted-foreground space-y-0.5">
                    {cgstAmt > 0 && <div>{parseFloat(item.sub_tax_rate) > 0 ? 'CGST' : 'IGST'}: {symbol}{cgstAmt.toFixed(2)}</div>}
                    {sgstAmt > 0 && <div>SGST: {symbol}{sgstAmt.toFixed(2)}</div>}
                    <div className="font-semibold text-foreground">Legacy Total: {symbol}{(item.total || 0).toFixed(2)}</div>
                  </div>
                )}
                {cgstAmt === 0 && sgstAmt === 0 && (
                  <div className="text-sm font-semibold text-muted-foreground">Legacy Total: {symbol}{(item.total || 0).toFixed(2)}</div>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}