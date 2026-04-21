{
  "name": "Customer",
  "type": "object",
  "properties": {
    "type": {
      "type": "string",
      "enum": [
        "company",
        "individual"
      ],
      "default": "company",
      "description": "Customer type"
    },
    "name": {
      "type": "string",
      "description": "Customer/company name"
    },
    "email": {
      "type": "string",
      "description": "Email address"
    },
    "phone": {
      "type": "string",
      "description": "Phone number"
    },
    "country": {
      "type": "string",
      "description": "Country"
    },
    "city": {
      "type": "string",
      "description": "City"
    },
    "address": {
      "type": "string",
      "description": "Full address"
    },
    "website": {
      "type": "string",
      "description": "Website URL"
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
    "name"
  ]
}