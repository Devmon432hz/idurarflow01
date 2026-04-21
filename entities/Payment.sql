{
  "name": "Payment",
  "type": "object",
  "properties": {
    "payment_number": {
      "type": "string"
    },
    "invoice_id": {
      "type": "string",
      "description": "Related invoice ID"
    },
    "invoice_number": {
      "type": "string"
    },
    "customer_id": {
      "type": "string"
    },
    "customer_name": {
      "type": "string"
    },
    "amount": {
      "type": "number"
    },
    "date": {
      "type": "string",
      "format": "date"
    },
    "method": {
      "type": "string",
      "enum": [
        "cash",
        "bank_transfer",
        "credit_card",
        "check",
        "online",
        "other"
      ],
      "default": "bank_transfer"
    },
    "reference": {
      "type": "string",
      "description": "Payment reference/transaction ID"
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
    "invoice_id",
    "amount",
    "date"
  ]
}