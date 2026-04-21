{
  "name": "Product",
  "type": "object",
  "properties": {
    "name": {
      "type": "string",
      "description": "Product name"
    },
    "description": {
      "type": "string",
      "description": "Product description"
    },
    "category": {
      "type": "string",
      "enum": [
        "service",
        "goods",
        "subscription",
        "digital",
        "other"
      ],
      "default": "goods"
    },
    "price": {
      "type": "number",
      "description": "Unit price"
    },
    "currency": {
      "type": "string",
      "default": "USD"
    },
    "tax_rate": {
      "type": "number",
      "default": 0,
      "description": "Tax percentage"
    },
    "status": {
      "type": "string",
      "enum": [
        "active",
        "inactive"
      ],
      "default": "active"
    }
  },
  "required": [
    "name",
    "price"
  ]
}