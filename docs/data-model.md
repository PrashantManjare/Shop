# Data model

```mermaid
erDiagram
  User ||--o| Customer : "customer account"
  User ||--o{ RefreshToken : owns
  User ||--o{ AuditLog : performs
  Category ||--o{ Product : classifies
  Supplier ||--o{ Purchase : supplies
  Purchase ||--|{ PurchaseItem : contains
  Product ||--o{ StockMovement : changes
  Customer ||--o{ Sale : buys
  Sale ||--|{ SaleItem : contains
  Sale ||--o{ Payment : receives
  Customer ||--o{ QuotationRequest : requests
  QuotationRequest ||--o{ QuotationItem : offers
  Customer ||--o{ Estimate : receives
  Estimate ||--|{ EstimateItem : contains
  Estimate ||--o| Sale : converts
  Product ||--o{ EstimateItem : references
  Product ||--o{ QuotationItem : references
```

Sale and purchase line items embed historical product, price, HSN, GST and cost snapshots. Product.currentStock is the fast current value; StockMovement records each change.
