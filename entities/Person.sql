{
  "name": "Person",
  "type": "object",
  "properties": {
    "first_name": {
      "type": "string"
    },
    "last_name": {
      "type": "string"
    },
    "email": {
      "type": "string"
    },
    "phone": {
      "type": "string"
    },
    "company": {
      "type": "string",
      "description": "Company/customer name"
    },
    "customer_id": {
      "type": "string",
      "description": "Linked customer ID"
    },
    "position": {
      "type": "string",
      "description": "Job title/position"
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
    "first_name",
    "last_name"
  ]
}