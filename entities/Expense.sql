{
  "name": "Expense",
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Expense name/title"
    },
    "category": {
      "type": "string",
      "enum": [
        "office",
        "travel",
        "utilities",
        "marketing",
        "salary",
        "rent",
        "supplies",
        "software",
        "other"
      ],
      "default": "other"
    },
    "amount": {
      "type": "number"
    },
    "date": {
      "type": "string",
      "format": "date"
    },
    "description": {
      "type": "string"
    },
    "reference": {
      "type": "string"
    },
    "currency": {
      "type": "string",
      "default": "USD"
    },
    "status": {
      "type": "string",
      "enum": [
        "pending",
        "approved",
        "rejected"
      ],
      "default": "pending"
    }
  },
  "required": [
    "name",
    "amount",
    "date"
  ]
}