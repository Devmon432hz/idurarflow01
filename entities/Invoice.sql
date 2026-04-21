{
  "name": "Invoice",
  "type": "object",
  "properties": {
    "invoice_number": {
      "type": "string",
      "description": "Invoice number"
    },
    "customer_id": {
      "type": "string",
      "description": "Customer ID"
    },
    "customer_name": {
      "type": "string",
      "description": "Customer name (denormalized)"
    },
    "date": {
      "type": "string",
      "format": "date",
      "description": "Invoice date"
    },
    "due_date": {
      "type": "string",
      "format": "date",
      "description": "Due date"
    },
    "items": {
      "type": "array",
      "description": "Line items",
      "items": {
        "type": "object",
        "properties": {
          "particular": {
            "type": "string",
            "description": "Item description for marble industry"
          },
          "length": {
            "type": "number",
            "description": "Length in feet"
          },
          "width": {
            "type": "number",
            "description": "Width in feet"
          },
          "sqft": {
            "type": "number",
            "description": "Square feet (length × width)"
          },
          "quantity": {
            "type": "number"
          },
          "rate": {
            "type": "number",
            "description": "Rate per square foot"
          },
          "amount": {
            "type": "number",
            "description": "Amount (sqft × quantity × rate)"
          },
          "product_name": {
            "type": "string"
          },
          "description": {
            "type": "string"
          },
          "unit_price": {
            "type": "number"
          },
          "tax_rate": {
            "type": "number",
            "default": 0
          },
          "sub_tax_rate": {
            "type": "number",
            "default": 0
          },
          "total": {
            "type": "number"
          },
          "cost_price": {
            "type": "number",
            "description": "Cost price for profit calculation"
          }
        }
      }
    },
    "subtotal": {
      "type": "number",
      "default": 0
    },
    "tax_total": {
      "type": "number",
      "default": 0
    },
    "total": {
      "type": "number",
      "default": 0
    },
    "paid_amount": {
      "type": "number",
      "default": 0
    },
    "status": {
      "type": "string",
      "enum": [
        "draft",
        "pending",
        "paid",
        "partially_paid",
        "overdue",
        "cancelled"
      ],
      "default": "draft"
    },
    "notes": {
      "type": "string"
    },
    "currency": {
      "type": "string",
      "default": "USD"
    }
  },
  "required": [
    "customer_id",
    "date"
  ]
}